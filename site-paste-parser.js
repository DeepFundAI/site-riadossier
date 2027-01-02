/**
 * Pure browser-local Paste-HTML & local .html upload DOM parser for RIADossier Local v1.0.2.
 * Zero network calls, zero fetch, 100% in-memory DOMParser, isomorphic to extension/content/ria-scanner.js.
 */
import { redactSensitiveSnippets, redactUrlSensitiveQuery } from './core/ria-analyzer.js';
import { normalizeRiaBatch } from './core/ria-dossier-model.js';

const FORM_CRS_RE = /\b(?:form\s*crs|client\s+relationship\s+summary|relationship\s+summary|crs\s+disclosure)\b|form[-_ ]?crs/i;
const FORM_ADV_RE = /\b(?:form\s*adv(?:\s*part\s*2[ab]?)?|adv\s*part\s*2[ab]?|firm\s+brochure|brochure\s+supplement)\b|form[-_ ]?adv/i;
const IAPD_RE = /(?:adviserinfo\.sec\.gov|\bsec\s+iapd\b|\biapd\b|investment\s+adviser\s+public\s+disclosure|\bbrokercheck\b|brokercheck\.finra\.org)/i;
const REG_LINK_RE = /(?:form[-_ ]?crs|relationship[-_ ]?summary|form[-_ ]?adv|brochure|iapd|brokercheck|disclosure|compliance|regulatory|legal-disclosures)/i;
const COMPLIANCE_DISC_RE = /(?:past\s+performance|no\s+guarantee|not\s+guaranteed|compensation|compensated|material\s+conflict|current\s+client|third-?party\s+rating|form\s*crs|form\s*adv|iapd|hypothetical|backtested|net\s+of\s+fees|gross\s+of\s+fees|advisory\s+fee|risk\s+of\s+loss|sec\s+registration|does\s+not\s+imply|not\s+approved|not\s+endorsed)/i;
const PCT_TOKEN_RE = /[+-]?\d{1,3}(?:\.\d{1,2})?\s*%/g;
const GROSS_RE = /\b(?:gross(?:\s+of\s+fees?)?(?:\s+(?:return|performance|annualized|yield|composite|cagr))?|pre-?fee\s+return)\b/i;
const NET_RE = /\b(?:net(?:\s+of\s+(?:advisory\s+)?fees?)?(?:\s+(?:return|performance|annualized|yield|composite|cagr))?|after-?fee\s+return)\b/i;
const TESTIMONIAL_RE = /\b(?:testimonial|endorsement|client\s+review|client\s+story|what\s+our\s+clients\s+say|influencer|promoter|paid\s+spokesperson)\b/i;
const NEG_TESTIMONIAL_RE = /\b(?:do\s+not\s+(?:use|solicit|display|feature)\s+(?:client\s+)?(?:testimonials?|endorsements?)|no\s+client\s+testimonials?)\b/i;
const RATING_RE = /\b(?:barron'?s|forbes(?:\s+shook)?|five\s+star\s+wealth\s+manager|citywire|investmentnews|fa\s+magazine|financial\s+times\s+300|best-?in-?state\s+wealth|top\s+\d+\s+(?:wealth\s+)?advisor|third-?party\s+rating|award(?:ed)?\s+by|ranked\s+#?\d+)\b/i;
const HYP_RE = /\b(?:hypothetical|back[\s-]?tested|simulated|model\s+portfolio|pro\s+forma)\b/i;
const PERIOD_RE = /\b(?:1[\s-]?yr|1[\s-]?year|5[\s-]?yr|5[\s-]?year|10[\s-]?yr|10[\s-]?year|ytd|since\s+inception|annualized)\b/i;
const PLACEHOLDER_HREF_RE = /^(?:$|#|javascript\s*:|about:blank$|void\s*\()/i;
const NAV_NOISE_SELECTOR = 'script, style, noscript, template, nav, header, footer, [role="navigation"], [role="banner"], [role="contentinfo"]';

function normText(s, maxLen = 14000) {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function parseStyleDecl(rawStyle) {
  const out = {};
  for (const part of String(rawStyle || '').split(';')) {
    const idx = part.indexOf(':');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim().toLowerCase();
    const v = part.slice(idx + 1).replace(/!important/gi, '').trim().toLowerCase();
    if (k && v) out[k] = v;
  }
  return out;
}

function parseEmbeddedStyleMap(doc) {
  const map = new Map();
  const css = Array.from(doc.querySelectorAll('style')).map((s) => s.textContent || '').join('\n');
  const ruleRe = /([.#][A-Za-z0-9_-]+)\s*\{([^}]*)\}/g;
  let m;
  while ((m = ruleRe.exec(css)) !== null) {
    map.set(m[1].trim(), { ...(map.get(m[1].trim()) || {}), ...parseStyleDecl(m[2]) });
  }
  return map;
}

function effectiveStyle(el, styleMap) {
  let out = {};
  if (el.classList) {
    for (const cls of el.classList) {
      if (styleMap.has(`.${cls}`)) out = { ...out, ...styleMap.get(`.${cls}`) };
    }
  }
  if (el.id && styleMap.has(`#${el.id}`)) out = { ...out, ...styleMap.get(`#${el.id}`) };
  return { ...out, ...parseStyleDecl(el.getAttribute('style') || '') };
}

function resolveInheritedProp(el, prop, styleMap) {
  let cur = el;
  while (cur && cur.nodeType === 1) {
    const st = effectiveStyle(cur, styleMap);
    if (st[prop] !== undefined) return st[prop];
    cur = cur.parentElement;
  }
  return '';
}

function parseCssColor(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return null;
  if (s === 'transparent') return [0, 0, 0, 0];
  if (s === 'white') return [255, 255, 255, 1];
  if (s === 'black') return [0, 0, 0, 1];
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split('').map((c) => c + c).join('') : hex[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
  }
  const rgba = /^rgba?\(\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d+(?:\.\d+)?)(%)?)?\s*\)$/.exec(s);
  if (rgba) {
    let a = rgba[4] !== undefined ? parseFloat(rgba[4]) : 1;
    if (rgba[5] === '%') a /= 100;
    return [parseFloat(rgba[1]), parseFloat(rgba[2]), parseFloat(rgba[3]), Number.isFinite(a) ? a : 1];
  }
  return null;
}

function blendOver(fg, bg) {
  const a = fg[3];
  if (a >= 0.99) return [fg[0], fg[1], fg[2], 1];
  return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
}

function computeContrast(fg, bg) {
  const lum = ([r, g, b]) => {
    const lin = [r, g, b].map((v) => {
      const c = Math.max(0, Math.min(255, v)) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const eff = blendOver(fg, bg);
  const l1 = lum(eff), l2 = lum(bg);
  return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
}

function parseFontPx(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return null;
  if (s === '0') return 0;
  const px = /^(\d+(?:\.\d+)?)\s*px$/.exec(s);
  if (px) return Math.round(parseFloat(px[1]) * 10) / 10;
  const pt = /^(\d+(?:\.\d+)?)\s*pt$/.exec(s);
  if (pt) return Math.round(parseFloat(pt[1]) * 1.333 * 10) / 10;
  return null;
}

function readOfflineMetrics(el, styleMap) {
  const st = effectiveStyle(el, styleMap);
  const fontSizePx = parseFontPx(resolveInheritedProp(el, 'font-size', styleMap));
  const fwRaw = resolveInheritedProp(el, 'font-weight', styleMap);
  const fontWeight = fwRaw === 'bold' ? 700 : /^\d+$/.test(fwRaw) ? parseInt(fwRaw, 10) : null;
  const opRaw = st.opacity !== undefined ? parseFloat(st.opacity) : 1;
  const opacity = Number.isFinite(opRaw) ? opRaw : 1;
  const fg = parseCssColor(resolveInheritedProp(el, 'color', styleMap));
  const bg = parseCssColor(resolveInheritedProp(el, 'background-color', styleMap) || resolveInheritedProp(el, 'background', styleMap)) || [255, 255, 255, 1];
  const isTransparent = Boolean(fg && fg[3] <= 0.05);
  const contrastRatio = isTransparent ? 1 : fg ? computeContrast(fg, bg) : null;
  const closedDetails = el.closest ? el.closest('details:not([open])') : null;
  const isCollapsed = Boolean(closedDetails && !(el.tagName && el.tagName.toLowerCase() === 'summary'));
  const isHidden = isTransparent || (fontSizePx !== null && fontSizePx <= 0) || el.hasAttribute('hidden') || st.display === 'none' || st.visibility === 'hidden' || st.visibility === 'collapse' || /\bhidden\b/i.test(String(el.className || ''));
  const isClipped = (st.overflow === 'hidden' || st.overflow === 'clip') && /^(?:0|1|2)px$/.test(st.height || st['max-height'] || '');
  const isTooltipOnly = Boolean((el.getAttribute('data-tooltip') || el.getAttribute('aria-describedby') || el.hasAttribute('title')) && normText(el.textContent, 80).length < 18);
  return { fontSizePx, fontWeight, contrastRatio, isHidden, isCollapsed, isTooltipOnly, isClipped, opacity };
}

function isInlineHidden(el, styleMap) {
  if (!el || el.nodeType !== 1) return false;
  const st = effectiveStyle(el, styleMap);
  return el.hasAttribute('hidden') || st.display === 'none' || st.visibility === 'hidden' || st.visibility === 'collapse' || /\bhidden\b/i.test(String(el.className || ''));
}

function stripHidden(root, styleMap) {
  root.querySelectorAll('details:not([open])').forEach((det) => {
    Array.from(det.children).forEach((ch) => { if (!ch.tagName || ch.tagName.toLowerCase() !== 'summary') ch.remove(); });
  });
  root.querySelectorAll('[hidden], [style], [class]').forEach((el) => {
    if (isInlineHidden(el, styleMap)) el.remove();
  });
}

function extractBodyAndHeaderFooter(doc, styleMap) {
  const hfChunks = [];
  for (const el of Array.from(doc.querySelectorAll('header, footer, [role="banner"], [role="contentinfo"]'))) {
    if (isInlineHidden(el, styleMap) || (el.closest && el.closest('[hidden], details:not([open])'))) continue;
    const c = el.cloneNode(true);
    c.querySelectorAll('script, style, noscript, template').forEach((n) => n.remove());
    stripHidden(c, styleMap);
    const t = normText(c.textContent, 1500);
    if (t) hfChunks.push(t);
  }
  const primary = doc.body ? doc.body.cloneNode(true) : null;
  let bodyText = '';
  if (primary) {
    primary.querySelectorAll(NAV_NOISE_SELECTOR).forEach((n) => n.remove());
    stripHidden(primary, styleMap);
    bodyText = normText(primary.textContent, 14000);
    if (!bodyText) {
      const fb = doc.body.cloneNode(true);
      fb.querySelectorAll('script, style, noscript, template').forEach((n) => n.remove());
      stripHidden(fb, styleMap);
      bodyText = normText(fb.textContent, 14000);
    }
  }
  return {
    bodyText: redactSensitiveSnippets(bodyText),
    headerFooterText: redactSensitiveSnippets(normText(hfChunks.join(' | '), 3000)),
  };
}

function extractPerformance(doc, styleMap) {
  const performanceRows = [];
  const prominence = { grossFontPx: null, grossFontWeight: null, grossContrastRatio: null, netFontPx: null, netFontWeight: null, netContrastRatio: null };
  const upd = (kind, m) => {
    if (kind === 'gross' && m.fontSizePx && (!prominence.grossFontPx || m.fontSizePx > prominence.grossFontPx)) {
      prominence.grossFontPx = m.fontSizePx; prominence.grossFontWeight = m.fontWeight; prominence.grossContrastRatio = m.contrastRatio;
    } else if (kind === 'net' && m.fontSizePx && (!prominence.netFontPx || m.fontSizePx < prominence.netFontPx)) {
      prominence.netFontPx = m.fontSizePx; prominence.netFontWeight = m.fontWeight; prominence.netContrastRatio = m.contrastRatio;
    }
  };
  for (const tbl of Array.from(doc.querySelectorAll('table'))) {
    if (tbl.closest(NAV_NOISE_SELECTOR)) continue;
    const headers = Array.from(tbl.querySelectorAll('thead th, tr:first-child th, tr:first-child td')).map((h) => normText(h.textContent, 80));
    const gIdx = headers.findIndex((h) => GROSS_RE.test(h) && !NET_RE.test(h));
    const nIdx = headers.findIndex((h) => NET_RE.test(h) && !GROSS_RE.test(h));
    if (gIdx < 0 && nIdx < 0) continue;
    const rows = Array.from(tbl.querySelectorAll('tbody tr, tr')).slice(tbl.querySelector('thead') ? 0 : 1);
    for (const tr of rows) {
      const cells = Array.from(tr.querySelectorAll('td, th'));
      const lbl = normText(cells[0]?.textContent || '', 80) || 'Strategy Row';
      const gCell = gIdx >= 0 ? cells[gIdx] : null, nCell = nIdx >= 0 ? cells[nIdx] : null;
      const gPcts = gCell ? (normText(gCell.textContent, 80).match(PCT_TOKEN_RE) || []) : [];
      const nPcts = nCell ? (normText(nCell.textContent, 80).match(PCT_TOKEN_RE) || []) : [];
      if (!gPcts.length && !nPcts.length) continue;
      const gm = gCell ? readOfflineMetrics(gCell.querySelector('strong, b, span') || gCell, styleMap) : {};
      const nm = nCell ? readOfflineMetrics(nCell.querySelector('strong, b, span, small') || nCell, styleMap) : {};
      if (gPcts.length) upd('gross', gm);
      if (nPcts.length) upd('net', nm);
      const pm = PERIOD_RE.exec(`${lbl} ${headers.join(' ')}`);
      performanceRows.push({
        label: redactSensitiveSnippets(lbl), period: pm ? pm[0] : '',
        grossReturn: gPcts[0] ? gPcts[0].replace(/\s+/g, '') : '', netReturn: nPcts[0] ? nPcts[0].replace(/\s+/g, '') : '',
        grossFontPx: gm.fontSizePx ?? null, grossFontWeight: gm.fontWeight ?? null, grossContrastRatio: gm.contrastRatio ?? null,
        netFontPx: nm.fontSizePx ?? null, netFontWeight: nm.fontWeight ?? null, netContrastRatio: nm.contrastRatio ?? null,
        samePeriod: true, isHypothetical: HYP_RE.test(`${lbl} ${headers.join(' ')}`), audienceRestricted: false, methodologyDisclosed: false,
      });
    }
  }
  return { performanceRows, prominence };
}

export function parsePastedRiaHtmlOffline(htmlStr, pageUrlInput = 'https://adviser-draft.example.com/pasted-page') {
  const safeInputUrl = /^https?:\/\//i.test(String(pageUrlInput || '').trim())
    ? String(pageUrlInput).trim()
    : 'https://adviser-draft.example.com/pasted-page';
  const doc = new DOMParser().parseFromString(String(htmlStr || ''), 'text/html');
  const styleMap = parseEmbeddedStyleMap(doc);
  const { bodyText, headerFooterText } = extractBodyAndHeaderFooter(doc, styleMap);
  const { performanceRows, prominence } = extractPerformance(doc, styleMap);

  const testimonials = [], thirdPartyRatings = [], seenT = new Set(), seenR = new Set();
  for (const el of Array.from(doc.querySelectorAll('figure, blockquote, article, .testimonial, .endorsement, .award, .rating, li, div'))) {
    if (el.closest(NAV_NOISE_SELECTOR) || el.querySelector('article, section')) continue;
    const t = normText(el.textContent, 680);
    if (t.length < 20 || t.length > 680) continue;
    const clean = redactSensitiveSnippets(t);
    const sibDisc = el.nextElementSibling && /small|figcaption|p|div/i.test(el.nextElementSibling.tagName) ? redactSensitiveSnippets(normText(el.nextElementSibling.textContent, 350)) : '';
    if ((el.tagName.toLowerCase() === 'blockquote' || el.classList.contains('testimonial') || el.classList.contains('endorsement') || (TESTIMONIAL_RE.test(t) && !NEG_TESTIMONIAL_RE.test(t))) && !seenT.has(clean.slice(0, 90).toLowerCase())) {
      seenT.add(clean.slice(0, 90).toLowerCase());
      testimonials.push({ id: `t-${testimonials.length + 1}`, promoterType: 'testimonial', text: clean, disclosureText: sibDisc });
    }
    if ((el.classList.contains('award') || el.classList.contains('rating') || RATING_RE.test(t)) && !seenR.has(clean.slice(0, 90).toLowerCase())) {
      seenR.add(clean.slice(0, 90).toLowerCase());
      const pm = RATING_RE.exec(t);
      thirdPartyRatings.push({ id: `r-${thirdPartyRatings.length + 1}`, provider: pm ? pm[0] : '', title: clean.slice(0, 72), text: clean, disclosureText: sibDisc });
    }
  }

  const disclosures = [], seenD = new Set();
  for (const el of Array.from(doc.querySelectorAll('p, div, span, small, li, td, dd, aside'))) {
    if (el.closest('script, style, noscript, template, nav, header, [role="navigation"], [role="banner"]')) continue;
    const t = normText(el.textContent, 460);
    if (t.length < 10 || t.length > 460 || !COMPLIANCE_DISC_RE.test(t) || seenD.has(t.slice(0, 140))) continue;
    if (Array.from(el.children).some((ch) => normText(ch.textContent, 460).length >= 10 && COMPLIANCE_DISC_RE.test(normText(ch.textContent, 460)))) continue;
    const m = readOfflineMetrics(el, styleMap);
    if (m.isHidden || m.isCollapsed || m.isTooltipOnly || m.isClipped || m.opacity < 0.25 || (m.fontSizePx !== null && m.fontSizePx < 10) || (m.contrastRatio !== null && m.contrastRatio < 3.0)) {
      seenD.add(t.slice(0, 140));
      disclosures.push({ label: redactSensitiveSnippets(el.id || t.slice(0, 48)), text: redactSensitiveSnippets(t), ...m });
    }
  }

  const regulatoryLinks = [], seenReg = new Set();
  for (const a of Array.from(doc.querySelectorAll('a[href]'))) {
    const rawHref = String(a.getAttribute('href') || '').trim();
    const label = redactSensitiveSnippets(normText(a.textContent, 120));
    const combo = `${label} ${rawHref}`;
    const isCrs = FORM_CRS_RE.test(combo), isAdv = FORM_ADV_RE.test(combo), isIapd = IAPD_RE.test(combo);
    if (!isCrs && !isAdv && !isIapd && !REG_LINK_RE.test(combo)) continue;
    const isPh = PLACEHOLDER_HREF_RE.test(rawHref);
    let resolved = rawHref, urlValid = !isPh;
    if (!isPh) { try { resolved = new URL(rawHref, safeInputUrl).href; } catch { urlValid = false; } }
    const kind = isCrs ? 'form_crs' : isAdv ? 'form_adv' : isIapd ? 'iapd' : 'disclosure';
    const m = readOfflineMetrics(a, styleMap);
    const prominent = !m.isHidden && !m.isCollapsed && m.opacity >= 0.25 && (m.fontSizePx === null || m.fontSizePx >= 10) && (m.contrastRatio === null || m.contrastRatio >= 3.0);
    const loc = a.closest('header, [role="banner"]') ? 'header' : a.closest('footer, [role="contentinfo"]') ? 'footer' : a.closest('nav, [role="navigation"]') ? 'nav' : 'main';
    const key = `${kind}|${label}|${rawHref}`;
    if (!seenReg.has(key)) {
      seenReg.add(key);
      regulatoryLinks.push({ kind, location: loc, label: label || kind.toUpperCase(), rawHref: redactUrlSensitiveQuery(rawHref), href: isPh || !urlValid ? redactUrlSensitiveQuery(rawHref) : redactUrlSensitiveQuery(resolved), prominent, isHidden: m.isHidden, isCollapsed: m.isCollapsed, fetchStatus: null, failed: !isPh && !urlValid });
    }
  }

  const scripts = Array.from(doc.querySelectorAll('script[src]')).map((s) => redactUrlSensitiveQuery(s.getAttribute('src') || '')).filter(Boolean);
  const title = redactSensitiveSnippets(normText(doc.title || '', 160)) || 'Pasted Local RIA HTML Page';
  return normalizeRiaBatch({
    batchName: `Pasted Local HTML Audit -- ${title}`,
    auditedAt: new Date().toISOString(),
    pages: [{ pageId: 'pasted-local-1', url: redactUrlSensitiveQuery(safeInputUrl), title, bodyText, headerFooterText, regulatoryLinks, performanceRows, prominence, testimonials, thirdPartyRatings, disclosures, scripts, fetchStatus: 200, fetchFailed: false }],
  });
}
