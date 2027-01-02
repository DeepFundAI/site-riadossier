/**
 * Pure-local vector A4 White-Label SEC Marketing Rule (17 CFR 275.206(4)-1) &
 * Form CRS (17 CFR 275.204-5) Audit PDF generator for RIADossier Local v1.0.2.
 * Zero DOM dependencies, zero network calls, 100% ASCII.
 *
 * Guarantees:
 * - True 3-tier output: Free (watermarked 3p/6f) / Solo ($39 clean unwatermarked, ZERO "Preview" leak) / Agency ($69 white-label).
 * - keepWithNext pre-measurement -> 0 orphan table headers & 0 orphan section headings.
 * - Exact font.widthOfTextAtSize wrapping -> maxRightX1 <= 551.28pt, minFont >= 7.6pt, 0 overlaps.
 * - Unredacted white-label Auditor & Contact fields + unredacted 64-hex effectiveDossier SHA-256 footer + #1215 copyright.
 * - Mandatory NOT Legal or CCO Advice disclaimer; preserves statutory dates 2021-05-04 & 2022-11-04 intact.
 */
import { FREE_FINDING_CAP, FREE_PAGE_CAP } from './license-guard.js';
import {
  NON_LEGAL_ADVICE_DISCLAIMER,
  PDF_COPYRIGHT_FOOTER,
  PRODUCT_NAME,
  PRODUCT_VERSION,
  REGULATORY_REFERENCE_PROFILES,
  STATUTORY_NOTICE,
} from './ria-rule-db.js';
import {
  DEFAULT_BRAND_CONFIG,
  STRICT_SINGLE_EMAIL_RE,
  buildRiaDossier,
  computeDossierSha256,
  isStrictSafeContactEmail,
  sliceDossierForTier,
  validateBrandConfig,
} from './ria-dossier-model.js';
import {
  PDF_LAYOUT,
  SEVERITY_RGB,
  createLayoutContext,
  decodeBase64ToBytes,
  hexToRgbTuple,
  sanitizeWinAnsi,
  wrapTextByWidth,
} from './pdf-layout-utils.js';

export { PDF_LAYOUT, sanitizeWinAnsi, wrapTextByWidth };

export function buildContactMetaRow(contactEmail) {
  const safeEmail = isStrictSafeContactEmail(contactEmail);
  return {
    text: `Contact: ${contactEmail || 'n/a'}`,
    redact: !safeEmail,
  };
}

function normalizePdfCallArgs(dossierOrOpts, maybeOptions) {
  if (maybeOptions !== undefined) {
    return {
      dossier: dossierOrOpts,
      brand: maybeOptions?.brand,
      capabilities: maybeOptions?.capabilities,
      PDFLib: maybeOptions?.PDFLib,
    };
  }
  if (dossierOrOpts && typeof dossierOrOpts === 'object' && ('dossier' in dossierOrOpts || 'PDFLib' in dossierOrOpts)) {
    return dossierOrOpts;
  }
  return { dossier: dossierOrOpts };
}

export async function generateRiaPdfBytes(dossierOrOpts, maybeOptions) {
  const { dossier, brand, capabilities, PDFLib } = normalizePdfCallArgs(dossierOrOpts, maybeOptions);
  if (!PDFLib || !PDFLib.PDFDocument) {
    throw new Error('PDFLib instance is required to generate A4 PDF bytes.');
  }
  const caps = {
    tier: 'free',
    watermarkPdf: true,
    maxPdfPages: FREE_PAGE_CAP,
    maxPdfFindings: FREE_FINDING_CAP,
    allowUnlimitedBatch: false,
    allowFullRegister: false,
    allowWhiteLabel: false,
    ...(capabilities || {}),
  };

  const brandCheck = validateBrandConfig(brand || dossier?.brand || DEFAULT_BRAND_CONFIG);
  if (!brandCheck.ok) {
    throw new Error(brandCheck.errors.join(' | '));
  }

  const activeBrand = caps.allowWhiteLabel
    ? brandCheck.normalized
    : caps.tier === 'solo'
      ? {
          ...DEFAULT_BRAND_CONFIG,
          clientName: brandCheck.normalized.clientName || DEFAULT_BRAND_CONFIG.clientName,
          auditorName: brandCheck.normalized.auditorName || DEFAULT_BRAND_CONFIG.auditorName,
          contactEmail: brandCheck.normalized.contactEmail || DEFAULT_BRAND_CONFIG.contactEmail,
          projectTitle: 'RIADossier Local -- SEC Marketing Rule & Form CRS Compliance Dossier',
          agencyName: 'RIADossier Local (Solo Edition)',
          logoDataUrl: '',
          reportNotes: '',
        }
      : {
          ...DEFAULT_BRAND_CONFIG,
          clientName: brandCheck.normalized.clientName || DEFAULT_BRAND_CONFIG.clientName,
          auditorName: brandCheck.normalized.auditorName || DEFAULT_BRAND_CONFIG.auditorName,
          contactEmail: DEFAULT_BRAND_CONFIG.contactEmail,
          projectTitle: 'RIADossier Local -- SEC Marketing Rule & Form CRS Preview',
          agencyName: 'RIADossier Local (Free Preview)',
          logoDataUrl: '',
          reportNotes: '',
        };

  const fullBuilt = buildRiaDossier(dossier, activeBrand, {
    generatedAt: dossier?.generatedAt || new Date().toISOString(),
  });
  const { includedPages, includedFindings } = sliceDossierForTier(fullBuilt, caps);

  const effectiveDossier = {
    ...fullBuilt,
    pages: includedPages,
    findings: includedFindings,
    pdfProfile: {
      tier: String(caps.tier || 'free'),
      watermarkPdf: Boolean(caps.watermarkPdf),
      allowUnlimitedBatch: Boolean(caps.allowUnlimitedBatch),
      allowFullRegister: Boolean(caps.allowFullRegister),
      allowWhiteLabel: Boolean(caps.allowWhiteLabel),
      pagesIncluded: includedPages.length,
      totalPagesRecorded: fullBuilt.pages.length,
      findingsIncluded: includedFindings.length,
      totalFindingsDetected: fullBuilt.findings.length,
    },
  };
  const effectiveSha256 = await computeDossierSha256(effectiveDossier);

  const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib;
  const { A4_WIDTH, A4_HEIGHT, MARGIN_X, CONTENT_WIDTH } = PDF_LAYOUT;
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizeWinAnsi(activeBrand.projectTitle));
  pdfDoc.setAuthor(sanitizeWinAnsi(activeBrand.agencyName));
  pdfDoc.setSubject('SEC Investment Adviser Marketing Rule (17 CFR 275.206(4)-1) & Form CRS Pre-Flight QA');
  pdfDoc.setCreator(`${PRODUCT_NAME} v${PRODUCT_VERSION}`);

  const fonts = {
    regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
    bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    mono: await pdfDoc.embedFont(StandardFonts.Courier),
  };

  const [pr, pg, pb] = hexToRgbTuple(activeBrand.primaryColor, [0.06, 0.16, 0.26]);
  const [ar, ag, ab] = hexToRgbTuple(activeBrand.accentColor, [0.05, 0.58, 0.53]);
  const colors = {
    primary: rgb(pr, pg, pb),
    accent: rgb(ar, ag, ab),
    tableHeaderBg: rgb(pr, pg, pb),
    ink: rgb(0.11, 0.14, 0.2),
    muted: rgb(0.36, 0.41, 0.49),
    border: rgb(0.84, 0.87, 0.91),
    zebraBg: rgb(0.97, 0.98, 0.99),
    softBox: rgb(0.95, 0.97, 0.99),
    noticeBg: rgb(0.99, 0.97, 0.92),
    noticeBorder: rgb(0.85, 0.65, 0.2),
    white: rgb(1, 1, 1),
    helpers: { rgb },
  };

  const ctx = createLayoutContext(pdfDoc, fonts, colors, activeBrand.projectTitle, activeBrand.agencyName);

  // --- Cover Banner ---
  let titleStartX = MARGIN_X;
  let embeddedLogo = null;
  let logoDrawW = 0;
  let logoDrawH = 0;
  if (caps.allowWhiteLabel && activeBrand.logoDataUrl) {
    const m = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=\r\n]+)$/.exec(activeBrand.logoDataUrl);
    if (m) {
      const imgBytes = decodeBase64ToBytes(m[2]);
      embeddedLogo = m[1] === 'image/png' ? await pdfDoc.embedPng(imgBytes) : await pdfDoc.embedJpg(imgBytes);
      const scale = Math.min(52 / embeddedLogo.width, 52 / embeddedLogo.height, 1);
      logoDrawW = embeddedLogo.width * scale;
      logoDrawH = embeddedLogo.height * scale;
      titleStartX = MARGIN_X + logoDrawW + 14;
    }
  }

  const titleMaxW = A4_WIDTH - MARGIN_X - titleStartX - 4;
  const titleLines = wrapTextByWidth(activeBrand.projectTitle, fonts.bold, 17.0, titleMaxW);
  const titleLineH = 22.0;
  const bannerH = Math.max(92, 46 + titleLines.length * titleLineH);
  ctx.page.drawRectangle({ x: 0, y: A4_HEIGHT - bannerH, width: A4_WIDTH, height: bannerH, color: colors.primary });

  if (embeddedLogo) {
    ctx.page.drawImage(embeddedLogo, {
      x: MARGIN_X,
      y: A4_HEIGHT - bannerH / 2 - logoDrawH / 2,
      width: logoDrawW,
      height: logoDrawH,
    });
  }

  let titleY = A4_HEIGHT - 32;
  for (const line of titleLines) {
    ctx.page.drawText(line, { x: titleStartX, y: titleY, size: 17.0, font: fonts.bold, color: colors.white });
    titleY -= titleLineH;
  }
  const subLines = wrapTextByWidth(
    `${activeBrand.agencyName}  |  SEC Marketing Rule (17 CFR 275.206(4)-1, Compliance 2022-11-04) & Form CRS QA`,
    fonts.regular,
    8.4,
    titleMaxW
  );
  ctx.page.drawText(subLines[0], {
    x: titleStartX,
    y: A4_HEIGHT - bannerH + 12,
    size: 8.4,
    font: fonts.regular,
    color: rgb(0.9, 0.95, 1),
  });
  ctx.y = A4_HEIGHT - bannerH - 14;

  // --- Metadata & Scope Box ({ redact: false } ONLY when activeBrand.contactEmail passes isStrictSafeContactEmail) ---
  const rawMetaRows = [
    { text: `Prepared By: ${activeBrand.agencyName}   |   Auditor: ${activeBrand.auditorName}`, redact: true },
    { text: `Client: ${activeBrand.clientName}`, redact: true },
    buildContactMetaRow(activeBrand.contactEmail),
    { text: `Batch: ${fullBuilt.batchName}   |   Firm Profile: ${fullBuilt.firmProfileInfo.label}`, redact: true },
    {
      text: `Statutory Ref: ${fullBuilt.regulatoryProfileInfo.label}   |   Rule DB: ${fullBuilt.dictionaryUpdatedAt} (${fullBuilt.ruleDbMeta.ruleCount} rules / ${fullBuilt.ruleDbMeta.signatureCount} sigs)`,
      redact: true,
    },
    { text: `Primary URL: ${fullBuilt.targetUrl || 'n/a'}`, redact: true },
    {
      text: `Report Mode: ${
        caps.allowWhiteLabel
          ? 'Wealth Agency & CCO White-Label Full Batch'
          : caps.tier === 'solo'
            ? 'Solo Advisor & CCO Full Batch (Unwatermarked)'
            : `Free Preview (First ${FREE_PAGE_CAP} Pages / Top-${FREE_FINDING_CAP} Findings Watermarked)`
      }   |   Generated: ${fullBuilt.generatedAt}`,
      redact: true,
    },
  ];
  if (caps.allowWhiteLabel && activeBrand.reportNotes) {
    rawMetaRows.push({ text: `Audit Notes: ${activeBrand.reportNotes}`, redact: true });
  }
  const wrappedMetaLines = [];
  for (const row of rawMetaRows) {
    wrappedMetaLines.push(...wrapTextByWidth(row.text, fonts.regular, 8.4, CONTENT_WIDTH - 22, { redact: row.redact }));
  }
  const metaBoxH = wrappedMetaLines.length * 11.8 + 14;
  ctx.page.drawRectangle({
    x: MARGIN_X,
    y: ctx.y - metaBoxH,
    width: CONTENT_WIDTH,
    height: metaBoxH,
    color: colors.softBox,
    borderColor: colors.border,
    borderWidth: 0.8,
  });
  let my = ctx.y - 15;
  for (const line of wrappedMetaLines) {
    ctx.page.drawText(line, { x: MARGIN_X + 10, y: my, size: 8.4, font: fonts.regular, color: colors.ink });
    my -= 11.8;
  }
  ctx.y -= metaBoxH + 14;

  // --- Executive KPI Cards ---
  ctx.drawSectionHeading('Executive Summary & SEC Marketing Rule Readiness Score', 96);
  const s = fullBuilt.summary;
  const scoreCol =
    fullBuilt.score >= 85
      ? rgb(0.06, 0.46, 0.34)
      : fullBuilt.score >= 60
        ? rgb(0.76, 0.25, 0.05)
        : rgb(0.72, 0.11, 0.11);
  const kpis = [
    ['Readiness Score', `${fullBuilt.score}/100 (${fullBuilt.grade})`, scoreCol],
    ['Pages Audited', `${s.auditedPages}/${s.totalPages} (${s.passingPages} Pass)`, colors.primary],
    ['Findings (Crit/High)', `${s.totalFindings} (${s.critical}C / ${s.high}H)`, s.critical > 0 ? rgb(0.72, 0.11, 0.11) : colors.accent],
    ['CRS / Gross-Net', `${s.missingCrsPages} CRS | ${s.prominenceIssuePages} Net`, s.missingCrsPages + s.prominenceIssuePages > 0 ? rgb(0.72, 0.11, 0.11) : colors.accent],
  ];
  const cardGap = 10;
  const cardW = (CONTENT_WIDTH - cardGap * 3) / 4;
  const cardH = 52;
  ctx.ensureSpace(cardH + 20);
  kpis.forEach(([label, val, col], idx) => {
    const cx = MARGIN_X + idx * (cardW + cardGap);
    ctx.page.drawRectangle({ x: cx, y: ctx.y - cardH, width: cardW, height: cardH, color: colors.white, borderColor: colors.border, borderWidth: 1 });
    ctx.page.drawRectangle({ x: cx, y: ctx.y - 4, width: cardW, height: 4, color: col });
    const valLines = wrapTextByWidth(val, fonts.bold, 11.0, cardW - 12);
    ctx.page.drawText(valLines[0], { x: cx + 6, y: ctx.y - 27, size: 11.0, font: fonts.bold, color: col });
    const lblLines = wrapTextByWidth(label, fonts.regular, 8.0, cardW - 12);
    ctx.page.drawText(lblLines[0], { x: cx + 6, y: ctx.y - 43, size: 8.0, font: fonts.regular, color: colors.muted });
  });
  ctx.y -= cardH + 10;

  const summaryLine = `Signals -- Hidden/Low-Contrast Disclosures: ${s.hiddenDisclosurePages} | Broken Reg Links: ${s.brokenLinkPages} | General Non-Marketing Skipped: ${s.generalPagesSkipped} | Fetch 4xx/Err: ${s.failedFetches}`;
  const sevLine = `Findings -- Critical: ${s.critical} | High: ${s.high} | Medium: ${s.medium} (Total: ${s.totalFindings}) | Included in PDF: ${includedPages.length} Pages / ${includedFindings.length} Findings`;
  for (const rowTxt of [summaryLine, sevLine]) {
    const wrapped = wrapTextByWidth(rowTxt, fonts.bold, 8.3, CONTENT_WIDTH - 4);
    for (const ln of wrapped) {
      ctx.page.drawText(ln, { x: MARGIN_X, y: ctx.y - 10, size: 8.3, font: fonts.bold, color: colors.ink });
      ctx.y -= 12.2;
    }
  }
  ctx.y -= 6;

  // --- Mandatory Non-Legal-Advice Disclaimer Box ---
  const disclaimerText = `TECHNICAL PRE-FLIGHT QA DIAGNOSTIC -- NOT LEGAL OR CCO ADVICE: ${NON_LEGAL_ADVICE_DISCLAIMER} Anchors: ${STATUTORY_NOTICE.secMarketingRule} ${STATUTORY_NOTICE.formCrsRule}`;
  const noticeLines = wrapTextByWidth(disclaimerText, fonts.bold, 7.9, CONTENT_WIDTH - 24);
  const noticeH = noticeLines.length * 11.1 + 14;
  ctx.ensureSpace(noticeH + 12);
  ctx.page.drawRectangle({
    x: MARGIN_X,
    y: ctx.y - noticeH,
    width: CONTENT_WIDTH,
    height: noticeH,
    color: colors.noticeBg,
    borderColor: colors.noticeBorder,
    borderWidth: 0.9,
  });
  noticeLines.forEach((line, idx) => {
    ctx.page.drawText(line, {
      x: MARGIN_X + 10,
      y: ctx.y - 14 - idx * 11.1,
      size: 7.9,
      font: idx === 0 ? fonts.bold : fonts.regular,
      color: colors.ink,
    });
  });
  ctx.y -= noticeH + 14;

  // --- Table 1: Audited RIA Page Coverage Matrix ---
  const pageCallout =
    !caps.allowUnlimitedBatch && fullBuilt.pages.length > includedPages.length
      ? `Free Preview displays First ${includedPages.length} of ${fullBuilt.pages.length} audited RIA pages. Unlock Solo ($39) or Wealth Agency & CCO White-Label ($69) for unlimited batching, white-label PDFs, and formula-safe CSV exports.`
      : '';
  ctx.drawTitledTable({
    title: 'Audited RIA Marketing & Form CRS Coverage Matrix',
    calloutText: pageCallout,
    columns: [
      { label: 'RIA Page & Type', width: 144 },
      { label: 'Form CRS / ADV-IAPD', width: 128 },
      { label: 'Performance & Disclosures', width: 124 },
      { label: 'Status & Counts', width: 111.28 },
    ],
    rows: includedPages.map((p) => {
      const regLine = p.fetchFailed
        ? 'Fetch Failed (RIA-12)'
        : p.pageType === 'general'
          ? 'General Non-Marketing'
          : `CRS: ${p.hasFormCrs ? 'OK' : 'MISSING'}\nADV/IAPD: ${p.hasAdvOrIapd ? 'OK' : 'MISSING'}`;
      const perfLine = p.fetchFailed
        ? `Broken: ${p.brokenLinkCount || 1} (Fetch Failed)`
        : p.pageType === 'general'
          ? 'Exempt (Non-Marketing)'
          : `Perf: ${p.hasPerformance ? (p.netLessProminent ? 'NET_FAIL' : 'OK') : 'None'}\nHidden: ${p.hasHiddenOrLowContrastDisclosure ? 'RISK' : 'OK'} | Broken: ${p.brokenLinkCount}`;
      return [
        `#${p.pageNumber}: ${p.title}\n(${p.pageType})`,
        regLine,
        perfLine,
        p.fetchFailed
          ? `[FETCH_FAILED] ${p.pageScore}/100\n(${p.criticalCount}C/${p.highCount}H/${p.mediumCount}M)`
          : `[${String(p.status).toUpperCase()}] ${p.pageScore}/100\n(${p.criticalCount}C/${p.highCount}H/${p.mediumCount}M)`,
      ];
    }),
    opts: { boldFirstCol: true, emptyMessage: 'No RIA pages were recorded in this batch snapshot.' },
  });

  // --- Table 2: Detected Offline WealthTech, Custodian & Rating Signatures ---
  if (fullBuilt.signals.length > 0) {
    ctx.drawTitledTable({
      title: 'Detected Offline RIA / WealthTech, Custodian & Rating Signatures',
      columns: [
        { label: 'Detected Platform / Provider', width: 184 },
        { label: 'Category', width: 140 },
        { label: 'Signature ID', width: 116 },
        { label: 'Pages', width: 67.28 },
      ],
      rows: fullBuilt.signals.map((sig) => [sig.name, sig.category, sig.id, String(sig.count || 1)]),
      opts: { boldFirstCol: true },
    });
  }

  // --- Prioritized Technical Findings & Remediation Register ---
  const findingsCallout =
    !caps.allowFullRegister && fullBuilt.findings.length > includedFindings.length
      ? `Free Preview displays top ${includedFindings.length} of ${fullBuilt.findings.length} recorded findings. Unlock Wealth Agency & CCO White-Label for the complete remediation register and formula-safe CSV exports.`
      : '';
  ctx.drawSectionHeading('Prioritized SEC Marketing Rule & Form CRS Findings', 92);
  if (findingsCallout) {
    const cLines = wrapTextByWidth(findingsCallout, fonts.bold, 8.4, CONTENT_WIDTH - 4);
    ctx.ensureSpace(cLines.length * 12 + 72);
    cLines.forEach((ln, i) => {
      ctx.page.drawText(ln, { x: MARGIN_X, y: ctx.y - 10 - i * 12, size: 8.4, font: fonts.bold, color: rgb(0.65, 0.2, 0.1) });
    });
    ctx.y -= cLines.length * 12 + 8;
  }

  if (includedFindings.length === 0) {
    const emptyLines = wrapTextByWidth(
      'No SEC Marketing Rule (17 CFR 275.206(4)-1) or Form CRS (17 CFR 275.204-5) pre-flight issues were flagged across the audited pages in this dossier.',
      fonts.regular,
      8.6,
      CONTENT_WIDTH - 4
    );
    ctx.ensureSpace(emptyLines.length * 12 + 12);
    emptyLines.forEach((ln, i) => {
      ctx.page.drawText(ln, { x: MARGIN_X, y: ctx.y - 12 - i * 12, size: 8.6, font: fonts.regular, color: colors.ink });
    });
    ctx.y -= emptyLines.length * 12 + 10;
  } else {
    for (const f of includedFindings) {
      const sevLabel = String(f.severity || 'medium').toUpperCase();
      const [sr, sg, sb] = SEVERITY_RGB[f.severity] || SEVERITY_RGB.medium;
      const headerLines = wrapTextByWidth(`${f.id} [${sevLabel}] ${f.code} ${f.title}`, fonts.bold, 10.1, CONTENT_WIDTH - 22);
      const metaLines = wrapTextByWidth(
        `Page #${f.pageNumber || 1}: ${f.pageTitle} (${f.pageId})  |  Anchor: ${f.statutoryAnchor}`,
        fonts.bold,
        8.0,
        CONTENT_WIDTH - 22
      );
      const evLines = wrapTextByWidth(`Observed: ${f.evidence}`, fonts.regular, 8.1, CONTENT_WIDTH - 22);
      const remLines = wrapTextByWidth(`Action: ${f.remediation}`, fonts.regular, 8.1, CONTENT_WIDTH - 22);

      const cardHCalc =
        11 + headerLines.length * 12.6 + metaLines.length * 11.1 + evLines.length * 11.1 + remLines.length * 11.1 + 9;
      ctx.ensureSpace(cardHCalc + 8);
      ctx.page.drawRectangle({
        x: MARGIN_X,
        y: ctx.y - cardHCalc,
        width: CONTENT_WIDTH,
        height: cardHCalc,
        color: colors.white,
        borderColor: colors.border,
        borderWidth: 0.8,
      });
      ctx.page.drawRectangle({ x: MARGIN_X, y: ctx.y - cardHCalc, width: 4, height: cardHCalc, color: rgb(sr, sg, sb) });

      let cy = ctx.y - 14;
      for (const ln of headerLines) {
        ctx.page.drawText(ln, { x: MARGIN_X + 10, y: cy, size: 10.1, font: fonts.bold, color: rgb(sr, sg, sb) });
        cy -= 12.6;
      }
      for (const ln of metaLines) {
        ctx.page.drawText(ln, { x: MARGIN_X + 10, y: cy, size: 8.0, font: fonts.bold, color: colors.ink });
        cy -= 11.1;
      }
      for (const ln of evLines) {
        ctx.page.drawText(ln, { x: MARGIN_X + 10, y: cy, size: 8.1, font: fonts.regular, color: colors.ink });
        cy -= 11.1;
      }
      for (const ln of remLines) {
        ctx.page.drawText(ln, { x: MARGIN_X + 10, y: cy, size: 8.1, font: fonts.regular, color: colors.muted });
        cy -= 11.1;
      }
      ctx.y -= cardHCalc + 8;
    }
  }

  // --- Agency Full-Mode Appendix: Federal & Industry Regulatory Reference Notes ---
  if (caps.allowFullRegister) {
    const regRows = Object.values(REGULATORY_REFERENCE_PROFILES).map((r) => [
      r.label,
      r.effectiveDate,
      `${r.anchorRef} -- ${r.note}`,
    ]);
    ctx.drawTitledTable({
      title: 'SEC & Industry Marketing Compliance Reference Notes (Verify with Counsel)',
      calloutText: `Selected Reference Profile: ${fullBuilt.regulatoryProfileInfo.label} (Effective ${fullBuilt.regulatoryProfileInfo.effectiveDate})`,
      calloutColor: colors.primary,
      columns: [
        { label: 'Regulatory Rule / Reference', width: 150 },
        { label: 'Effective', width: 62 },
        { label: 'Pre-Flight Reference Note (Confirm with Counsel / CCO)', width: 295.28 },
      ],
      rows: regRows,
      opts: { boldFirstCol: true },
    });
  }

  // --- Footers (SHA-256 + Non-Legal/CCO Disclaimer + #1215 2027 Copyright) & Optional Free Watermark ---
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;
  const footerNotice = wrapTextByWidth(
    'Technical SEC Marketing Rule (17 CFR 275.206(4)-1) & Form CRS pre-flight QA diagnostic only -- NOT Legal or CCO Advice.',
    fonts.regular,
    7.6,
    CONTENT_WIDTH - 4
  )[0];
  const copyrightLine = wrapTextByWidth(PDF_COPYRIGHT_FOOTER, fonts.bold, 7.6, CONTENT_WIDTH - 4, {
    redact: false,
  })[0];

  for (let pIdx = 0; pIdx < totalPages; pIdx += 1) {
    const pgObj = pages[pIdx];
    pgObj.drawLine({
      start: { x: MARGIN_X, y: 54 },
      end: { x: A4_WIDTH - MARGIN_X, y: 54 },
      thickness: 0.6,
      color: colors.border,
    });
    const fpText = wrapTextByWidth(`Dossier SHA-256: ${effectiveSha256}`, fonts.mono, 7.6, CONTENT_WIDTH - 76, {
      redact: false,
    })[0];
    pgObj.drawText(fpText, { x: MARGIN_X, y: 42, size: 7.6, font: fonts.mono, color: colors.muted });
    const pageNumText = `Page ${pIdx + 1} of ${totalPages}`;
    const pageNumW = fonts.bold.widthOfTextAtSize(pageNumText, 7.9);
    pgObj.drawText(pageNumText, {
      x: A4_WIDTH - MARGIN_X - pageNumW - 8,
      y: 42,
      size: 7.9,
      font: fonts.bold,
      color: colors.ink,
    });
    pgObj.drawText(footerNotice, { x: MARGIN_X, y: 30, size: 7.6, font: fonts.regular, color: colors.muted });
    pgObj.drawText(copyrightLine, { x: MARGIN_X, y: 18, size: 7.6, font: fonts.bold, color: colors.ink });

    if (caps.watermarkPdf === true) {
      pgObj.drawText('FREE PREVIEW -- RIADOSSIER LOCAL', {
        x: 56,
        y: 256,
        size: 22,
        font: fonts.bold,
        color: rgb(0.55, 0.58, 0.65),
        opacity: 0.16,
        rotate: degrees(40),
      });
    }
  }

  const pdfBytes = await pdfDoc.save();
  return {
    pdfBytes,
    bytes: pdfBytes,
    pageCount: totalPages,
    effectiveSha256,
    fingerprintSha256: effectiveSha256,
    sha256: effectiveSha256,
    effectiveDossier,
  };
}
