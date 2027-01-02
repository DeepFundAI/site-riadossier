/**
 * RIADossier Local v1.0.2 -- Core Dossier Model, Strict Brand Validation (zero .slice() truncation),
 * Strict Batch Snapshot Validation (rejects bare {}, empty pages, or invalid URLs),
 * Scalar-Whitelisted Normalization with Full-Chain PII Scrubbing, Tier Slicing, and Web Crypto SHA-256.
 * Pure ES Module (zero DOM dependencies, zero network calls, 100% ASCII).
 */
import {
  DICTIONARY_UPDATED_AT,
  FIRM_PROFILES,
  PRODUCT_NAME,
  PRODUCT_VERSION,
  REGULATORY_REFERENCE_PROFILES,
  RIA_RULE_DB,
  STATUTORY_NOTICE,
  normalizeHostname,
} from './ria-rule-db.js';
import {
  RIA_ANALYZER_META,
  analyzeRiaBatch,
  redactSensitiveSnippets,
  redactUrlSensitiveQuery,
} from './ria-analyzer.js';
import { FREE_FINDING_CAP, FREE_PAGE_CAP } from './license-guard.js';

export const FIELD_LIMITS = Object.freeze({
  agencyName: 80,
  clientName: 80,
  projectTitle: 120,
  auditorName: 60,
  contactEmail: 100,
  reportNotes: 500,
  logoMaxBytes: 250 * 1024,
  logoAllowedMimes: Object.freeze(['image/png', 'image/jpeg']),
});

export const DEFAULT_BRAND_CONFIG = Object.freeze({
  agencyName: 'RIADossier Local Compliance QA Desk',
  clientName: 'Registered Investment Adviser Audit Client',
  projectTitle: 'SEC Marketing Rule (17 CFR 275.206(4)-1) & Form CRS Pre-Flight QA',
  auditorName: 'RIA Marketing Compliance QA Reviewer',
  contactEmail: 'compliance-qa@example.com',
  primaryColor: '#0F2942',
  accentColor: '#0D9488',
  logoDataUrl: '',
  reportNotes: '',
});

export const STRICT_SINGLE_EMAIL_RE = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export function isStrictSafeContactEmail(email) {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (!trimmed || trimmed !== email) return false;
  if (!STRICT_SINGLE_EMAIL_RE.test(trimmed)) return false;
  const atIdx = trimmed.indexOf('@');
  const localPart = atIdx > 0 ? trimmed.slice(0, atIdx) : '';
  const domainPart = atIdx > 0 ? trimmed.slice(atIdx + 1) : '';
  if (!localPart || !domainPart) return false;
  if (redactSensitiveSnippets(localPart) !== localPart) return false;
  if (redactSensitiveSnippets(domainPart) !== domainPart) return false;
  return true;
}
const LOGO_DATA_URL_RE = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=\r\n]+)$/;
const HTTP_URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const EXTRA_WINANSI_CODES = new Set([
  0x0009, 0x000a, 0x000d,
  0x2013, 0x2014, 0x2018, 0x2019, 0x201a, 0x201c, 0x201d, 0x201e,
  0x2022, 0x2026, 0x20ac, 0x2122,
]);

export function isStrictWinAnsi(text) {
  if (typeof text !== 'string') return false;
  for (const ch of text) {
    const code = ch.codePointAt(0);
    const inAscii = code >= 0x20 && code <= 0x7e;
    const inLatin1 = code >= 0xa0 && code <= 0xff;
    if (!inAscii && !inLatin1 && !EXTRA_WINANSI_CODES.has(code)) {
      return false;
    }
  }
  return true;
}

function estimateBase64Bytes(base64Body) {
  const clean = base64Body.replace(/[\r\n]/g, '');
  let padding = 0;
  if (clean.endsWith('==')) padding = 2;
  else if (clean.endsWith('=')) padding = 1;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

export function validateBrandConfig(input) {
  const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const errors = [];
  const strFields = [
    ['agencyName', true],
    ['clientName', false],
    ['projectTitle', false],
    ['auditorName', true],
    ['contactEmail', false],
    ['reportNotes', false],
  ];

  const normalized = {};
  for (const [key, required] of strFields) {
    const raw = src[key] !== undefined && src[key] !== null ? src[key] : DEFAULT_BRAND_CONFIG[key];
    if (typeof raw !== 'string') {
      errors.push(`BLOCKED: ${key} must be a string.`);
      normalized[key] = '';
      continue;
    }
    const trimmed = raw.trim();
    const maxLen = FIELD_LIMITS[key];
    if (required && trimmed.length === 0) {
      errors.push(`BLOCKED: ${key} is required and cannot be empty.`);
    } else if (trimmed.length > maxLen) {
      errors.push(`BLOCKED: ${key} exceeds maximum length of ${maxLen} characters (got ${trimmed.length}).`);
    } else if (!isStrictWinAnsi(trimmed)) {
      errors.push(`BLOCKED: ${key} contains unsupported non-WinAnsi characters (use Latin/ASCII characters only).`);
    }
    normalized[key] = trimmed;
  }

  if (normalized.contactEmail) {
    if (!isStrictSafeContactEmail(normalized.contactEmail)) {
      errors.push(
        'BLOCKED: contactEmail must be a single valid email address without spaces, multiple addresses, or embedded PII.'
      );
    }
  }

  for (const colorKey of ['primaryColor', 'accentColor']) {
    const rawColor =
      src[colorKey] !== undefined && src[colorKey] !== null ? src[colorKey] : DEFAULT_BRAND_CONFIG[colorKey];
    if (typeof rawColor !== 'string') {
      errors.push(`BLOCKED: ${colorKey} must be a 6-digit hex color string (#RRGGBB).`);
      normalized[colorKey] = DEFAULT_BRAND_CONFIG[colorKey];
      continue;
    }
    const trimmedColor = rawColor.trim();
    if (!HEX_COLOR_RE.test(trimmedColor)) {
      errors.push(`BLOCKED: ${colorKey} must be a strict 6-digit hex color (#RRGGBB), got "${trimmedColor}".`);
      normalized[colorKey] = DEFAULT_BRAND_CONFIG[colorKey];
    } else {
      normalized[colorKey] = trimmedColor.toUpperCase();
    }
  }

  const rawLogoInput = src.logoDataUrl !== undefined && src.logoDataUrl !== null ? src.logoDataUrl : '';
  if (typeof rawLogoInput !== 'string') {
    errors.push('BLOCKED: logoDataUrl must be a string.');
    normalized.logoDataUrl = '';
  } else {
    const rawLogo = rawLogoInput.trim();
    if (rawLogo.length > 0) {
      const match = LOGO_DATA_URL_RE.exec(rawLogo);
      if (!match) {
        errors.push('BLOCKED: logoDataUrl must be a base64 PNG or JPEG data URL.');
      } else {
        const byteSize = estimateBase64Bytes(match[2]);
        if (byteSize === 0) {
          errors.push('BLOCKED: logoDataUrl contains empty image payload.');
        } else if (byteSize > FIELD_LIMITS.logoMaxBytes) {
          errors.push(
            `BLOCKED: logoDataUrl exceeds 250 KB limit (${byteSize} bytes > ${FIELD_LIMITS.logoMaxBytes} bytes).`
          );
        }
      }
    }
    normalized.logoDataUrl = rawLogo;
  }

  return {
    ok: errors.length === 0,
    status: errors.length === 0 ? 'VALID' : 'BLOCKED',
    errors,
    normalized,
  };
}

export function safeScalarString(value, fallback = '') {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return fallback;
}

function safeNumberOrNull(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function safeBoolOrNull(value) {
  if (typeof value === 'boolean') return value;
  return null;
}

function isValidHttpUrl(val) {
  const s = safeScalarString(val);
  if (!HTTP_URL_RE.test(s)) return false;
  try {
    const parsed = new URL(s);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeRegulatoryLink(raw, idx) {
  const l = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const statusNum = safeNumberOrNull(l.fetchStatus);
  const hrefRaw = l.href !== undefined ? l.href : l.url;
  const result = {
    kind: safeScalarString(l.kind, 'regulatory'),
    label: redactSensitiveSnippets(safeScalarString(l.label || l.text, `Regulatory Link #${idx + 1}`)),
    href: redactUrlSensitiveQuery(safeScalarString(hrefRaw)),
    location: safeScalarString(l.location, 'body'),
    prominent: typeof l.prominent === 'boolean' ? l.prominent : true,
    isHidden: Boolean(l.isHidden || l.hidden),
    isCollapsed: Boolean(l.isCollapsed || l.collapsed),
    fetchStatus: statusNum,
    failed: Boolean(l.failed) || (statusNum !== null && (statusNum >= 400 || statusNum === 0)),
  };
  if (l.rawHref !== undefined && l.rawHref !== null) {
    result.rawHref = redactUrlSensitiveQuery(safeScalarString(l.rawHref));
  }
  return result;
}

function normalizeTestimonial(raw, idx) {
  const t = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    id: safeScalarString(t.id, `test-${idx + 1}`),
    promoterType: safeScalarString(t.promoterType, 'testimonial'),
    text: redactSensitiveSnippets(safeScalarString(t.text || t.quote)),
    disclosureText: redactSensitiveSnippets(safeScalarString(t.disclosureText || t.disclosure)),
    clientStatusDisclosed: safeBoolOrNull(t.clientStatusDisclosed),
    compensationDisclosed: safeBoolOrNull(t.compensationDisclosed),
    conflictsDisclosed: safeBoolOrNull(t.conflictsDisclosed),
  };
}

function normalizeThirdPartyRating(raw, idx) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    id: safeScalarString(r.id, `rating-${idx + 1}`),
    provider: redactSensitiveSnippets(safeScalarString(r.provider)),
    title: redactSensitiveSnippets(safeScalarString(r.title || r.award, `Third-Party Rating #${idx + 1}`)),
    text: redactSensitiveSnippets(safeScalarString(r.text)),
    disclosureText: redactSensitiveSnippets(safeScalarString(r.disclosureText || r.disclosure)),
    dateAndPeriodDisclosed: safeBoolOrNull(r.dateAndPeriodDisclosed),
    providerIdentityDisclosed: safeBoolOrNull(r.providerIdentityDisclosed),
    compensationDisclosed: safeBoolOrNull(r.compensationDisclosed),
  };
}

function normalizePerformanceRow(raw, idx) {
  const row = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    label: redactSensitiveSnippets(safeScalarString(row.label || row.strategy, `Strategy Row #${idx + 1}`)),
    period: redactSensitiveSnippets(safeScalarString(row.period)),
    grossReturn: redactSensitiveSnippets(safeScalarString(row.grossReturn ?? row.gross)),
    netReturn: redactSensitiveSnippets(safeScalarString(row.netReturn ?? row.net)),
    grossFontPx: safeNumberOrNull(row.grossFontPx),
    grossFontWeight: safeNumberOrNull(row.grossFontWeight),
    grossContrastRatio: safeNumberOrNull(row.grossContrastRatio),
    netFontPx: safeNumberOrNull(row.netFontPx),
    netFontWeight: safeNumberOrNull(row.netFontWeight),
    netContrastRatio: safeNumberOrNull(row.netContrastRatio),
    samePeriod: typeof row.samePeriod === 'boolean' ? row.samePeriod : true,
    isHypothetical: Boolean(row.isHypothetical || row.hypothetical || row.backtested),
    audienceRestricted: Boolean(row.audienceRestricted),
    methodologyDisclosed: Boolean(row.methodologyDisclosed),
    netLessProminent: Boolean(row.netLessProminent),
  };
}

function normalizeProminence(raw, pageFallback) {
  const pr = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const pg = pageFallback && typeof pageFallback === 'object' ? pageFallback : {};
  return {
    grossFontPx: safeNumberOrNull(pr.grossFontPx ?? pg.grossFontPx),
    grossFontWeight: safeNumberOrNull(pr.grossFontWeight ?? pg.grossFontWeight),
    grossContrastRatio: safeNumberOrNull(pr.grossContrastRatio ?? pg.grossContrastRatio),
    netFontPx: safeNumberOrNull(pr.netFontPx ?? pg.netFontPx),
    netFontWeight: safeNumberOrNull(pr.netFontWeight ?? pg.netFontWeight),
    netContrastRatio: safeNumberOrNull(pr.netContrastRatio ?? pg.netContrastRatio),
  };
}

function normalizeDisclosureStyle(raw, idx) {
  const st = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    kind: safeScalarString(st.kind, 'compliance_disclosure'),
    label: redactSensitiveSnippets(safeScalarString(st.label || st.text, `Disclosure #${idx + 1}`)),
    text: redactSensitiveSnippets(safeScalarString(st.text || st.label)),
    fontSizePx: safeNumberOrNull(st.fontSizePx),
    contrastRatio: safeNumberOrNull(st.contrastRatio),
    isHidden: Boolean(st.isHidden || st.hidden),
    isCollapsed: Boolean(st.isCollapsed || st.collapsed),
    isTooltipOnly: Boolean(st.isTooltipOnly || st.tooltipOnly),
    isClipped: Boolean(st.isClipped || st.clipped),
    opacity: safeNumberOrNull(st.opacity),
  };
}

function normalizePageRecord(rawPage, idx) {
  const p = rawPage && typeof rawPage === 'object' && !Array.isArray(rawPage) ? rawPage : {};
  const fetchStatus = safeNumberOrNull(p.fetchStatus);
  const rawLinks = Array.isArray(p.regulatoryLinks)
    ? p.regulatoryLinks
    : Array.isArray(p.disclosureLinks)
      ? p.disclosureLinks
      : Array.isArray(p.links)
        ? p.links
        : [];
  const rawDisclosures = Array.isArray(p.disclosures)
    ? p.disclosures
    : Array.isArray(p.complianceDisclosures)
      ? p.complianceDisclosures
      : Array.isArray(p.disclosureStyles)
        ? p.disclosureStyles
        : [];
  const rawPerf = Array.isArray(p.performanceRows)
    ? p.performanceRows
    : Array.isArray(p.performanceBlocks)
      ? p.performanceBlocks
      : Array.isArray(p.performance?.performanceRows)
        ? p.performance.performanceRows
        : Array.isArray(p.performance?.rows)
          ? p.performance.rows
          : [];
  const rawProminence = p.prominence || p.performance?.prominence || null;
  return {
    pageId: redactSensitiveSnippets(safeScalarString(p.pageId || p.id, `page-${idx + 1}`)),
    url: redactUrlSensitiveQuery(safeScalarString(p.url)),
    title: redactSensitiveSnippets(safeScalarString(p.title, `RIA Page #${idx + 1}`)),
    pageType: safeScalarString(p.pageType, ''),
    bodyText: redactSensitiveSnippets(safeScalarString(p.bodyText)),
    headerFooterText: redactSensitiveSnippets(safeScalarString(p.headerFooterText || p.footerText)),
    regulatoryLinks: rawLinks.map(normalizeRegulatoryLink),
    testimonials: Array.isArray(p.testimonials) ? p.testimonials.map(normalizeTestimonial) : [],
    thirdPartyRatings: Array.isArray(p.thirdPartyRatings) ? p.thirdPartyRatings.map(normalizeThirdPartyRating) : [],
    performanceRows: rawPerf.map(normalizePerformanceRow),
    prominence: normalizeProminence(rawProminence, p),
    prescribedPeriodsPresent: safeBoolOrNull(p.prescribedPeriodsPresent),
    pastPerformanceDisclaimerPresent: safeBoolOrNull(p.pastPerformanceDisclaimerPresent),
    audienceRestricted: Boolean(p.audienceRestricted),
    disclosures: rawDisclosures.map(normalizeDisclosureStyle),
    scripts: Array.isArray(p.scripts)
      ? p.scripts.map((s) => redactUrlSensitiveQuery(safeScalarString(s))).filter(Boolean)
      : [],
    fetchStatus,
    fetchFailed: Boolean(p.fetchFailed) || (fetchStatus !== null && (fetchStatus >= 400 || fetchStatus === 0)),
  };
}

export function validateRiaBatchInput(rawInput) {
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return {
      ok: false,
      errors: ['Invalid JSON payload: expected an object containing an RIA page url or a non-empty pages array.'],
      normalized: null,
    };
  }
  if (Object.keys(rawInput).length === 0) {
    return {
      ok: false,
      errors: ['Invalid JSON payload: empty object {} is rejected. Provide a valid http(s) url or a non-empty pages array.'],
      normalized: null,
    };
  }

  const errors = [];
  const hasPagesProp = Object.prototype.hasOwnProperty.call(rawInput, 'pages');
  let rawPages = [];

  if (hasPagesProp) {
    if (!Array.isArray(rawInput.pages) || rawInput.pages.length === 0) {
      errors.push('Invalid JSON payload: "pages" must be a non-empty array of RIA page snapshots.');
    } else {
      rawPages = rawInput.pages;
    }
  } else if (!isValidHttpUrl(rawInput.url)) {
    errors.push('Invalid JSON payload: missing valid http(s) "url" (or non-empty "pages" array).');
  } else {
    rawPages = [rawInput];
  }

  if (errors.length === 0) {
    rawPages.forEach((pg, idx) => {
      if (!pg || typeof pg !== 'object' || Array.isArray(pg)) {
        errors.push(`Page #${idx + 1} must be an object.`);
      } else if (!isValidHttpUrl(pg.url)) {
        errors.push(`Page #${idx + 1} must contain a valid http(s) "url".`);
      }
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors, normalized: null };
  }
  return { ok: true, errors: [], normalized: normalizeRiaBatch(rawInput) };
}

export function normalizeRiaBatch(rawInput) {
  const src = rawInput && typeof rawInput === 'object' && !Array.isArray(rawInput) ? rawInput : {};
  const rawPages =
    Array.isArray(src.pages) && src.pages.length > 0
      ? src.pages
      : src.url || src.title || src.bodyText
        ? [src]
        : [];
  const pages = rawPages.map((p, idx) => normalizePageRecord(p, idx));
  const rawFirm = safeScalarString(src.firmProfile, 'SEC_REGISTERED_RIA').toUpperCase();
  const firmProfile = FIRM_PROFILES[rawFirm] ? rawFirm : 'SEC_REGISTERED_RIA';
  const rawReg = safeScalarString(src.regulatoryProfile, 'SEC_MARKETING_RULE_206_4_1').toUpperCase();
  const regulatoryProfile = REGULATORY_REFERENCE_PROFILES[rawReg] ? rawReg : 'SEC_MARKETING_RULE_206_4_1';

  return {
    batchName: redactSensitiveSnippets(safeScalarString(src.batchName, pages[0]?.title || 'RIA Marketing Compliance Batch')),
    auditedAt: safeScalarString(src.auditedAt, new Date().toISOString()),
    firmProfile,
    regulatoryProfile,
    pages,
  };
}

export function buildRiaDossier(snapshotOrDossier, brandInput, options = {}) {
  const brandCheck = validateBrandConfig(brandInput || snapshotOrDossier?.brand || DEFAULT_BRAND_CONFIG);
  const brand = brandCheck.ok ? brandCheck.normalized : { ...DEFAULT_BRAND_CONFIG };

  const alreadyAnalyzed =
    snapshotOrDossier &&
    typeof snapshotOrDossier === 'object' &&
    snapshotOrDossier.summary &&
    Array.isArray(snapshotOrDossier.pages) &&
    Array.isArray(snapshotOrDossier.findings) &&
    snapshotOrDossier.pages.every((p) => typeof p.pageScore === 'number') &&
    (!options.firmProfile || options.firmProfile === snapshotOrDossier.firmProfile) &&
    (!options.regulatoryProfile || options.regulatoryProfile === snapshotOrDossier.regulatoryProfile);

  const analysis = alreadyAnalyzed
    ? snapshotOrDossier
    : analyzeRiaBatch(normalizeRiaBatch(snapshotOrDossier), {
        firmProfile: options.firmProfile || snapshotOrDossier?.firmProfile,
        regulatoryProfile: options.regulatoryProfile || snapshotOrDossier?.regulatoryProfile,
        auditedAt: options.auditedAt || snapshotOrDossier?.auditedAt,
      });

  const primaryUrl = analysis.pages[0]?.url || '';
  const primaryHost = normalizeHostname(primaryUrl);
  const generatedAt = safeScalarString(options.generatedAt || snapshotOrDossier?.generatedAt, new Date().toISOString());

  return {
    schemaVersion: '1.0.0',
    product: PRODUCT_NAME,
    version: PRODUCT_VERSION,
    generatedAt,
    dictionaryUpdatedAt: DICTIONARY_UPDATED_AT,
    batchName: analysis.batchName,
    firmProfile: analysis.firmProfile,
    firmProfileInfo: analysis.firmProfileInfo,
    regulatoryProfile: analysis.regulatoryProfile,
    regulatoryProfileInfo: analysis.regulatoryProfileInfo,
    targetUrl: primaryUrl,
    targetHost: primaryHost,
    brand,
    summary: analysis.summary,
    totals: analysis.summary,
    score: analysis.score,
    grade: analysis.grade,
    pages: analysis.pages,
    findings: analysis.findings,
    signals: analysis.signals,
    ruleDbMeta: RIA_RULE_DB.meta,
    statutoryNotice: STATUTORY_NOTICE,
    analyzerMeta: RIA_ANALYZER_META,
  };
}

function canonicalizeValue(val) {
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(canonicalizeValue);
  const out = {};
  for (const k of Object.keys(val).sort()) {
    if (k === 'fingerprintSha256' || k === 'effectiveSha256') continue;
    if (val[k] !== undefined) out[k] = canonicalizeValue(val[k]);
  }
  return out;
}

export async function computeDossierSha256(dossier) {
  const canonicalJson = JSON.stringify(canonicalizeValue(dossier));
  const bytes = new TextEncoder().encode(canonicalJson);
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto subtle.digest is required for SHA-256 fingerprinting.');
  }
  const digest = await subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function sliceDossierForTier(dossier, capabilities = {}) {
  const pages = Array.isArray(dossier?.pages) ? dossier.pages : [];
  const findings = Array.isArray(dossier?.findings) ? dossier.findings : [];
  const allowUnlimited = Boolean(capabilities.allowUnlimitedBatch);
  const allowFullRegister = Boolean(capabilities.allowFullRegister);
  const maxPages = allowUnlimited ? pages.length : Math.max(1, Number(capabilities.maxPdfPages) || FREE_PAGE_CAP);
  const includedPages = allowUnlimited ? pages : pages.slice(0, maxPages);
  const includedPageIds = new Set(includedPages.map((p) => p.pageId));
  const eligibleFindings = allowUnlimited ? findings : findings.filter((f) => includedPageIds.has(f.pageId));
  const maxFindings = allowFullRegister
    ? eligibleFindings.length
    : Math.max(1, Number(capabilities.maxPdfFindings) || FREE_FINDING_CAP);
  const includedFindings = allowFullRegister ? eligibleFindings : eligibleFindings.slice(0, maxFindings);
  return { includedPages, includedFindings };
}

export const validateBatchSnapshotInput = validateRiaBatchInput;
export const normalizeBatchSnapshot = normalizeRiaBatch;
