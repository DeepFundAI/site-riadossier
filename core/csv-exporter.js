/**
 * RFC-4180 compliant RIA Page Compliance Matrix & Remediation Register CSV exporters
 * for RIADossier Local v1.0.2.
 * Enforces leading UTF-8 BOM (\uFEFF), leading-whitespace formula neutralization
 * (/^\s*[=+\-@\t\r]/ prefixed with '), and automatic PII snippet redaction.
 * Pure ES Module (zero DOM, zero network, 100% ASCII).
 */
import { redactSensitiveSnippets } from './ria-analyzer.js';

const UTF8_BOM = '\uFEFF';
const FORMULA_TRIGGER_RE = /^\s*[=+\-@\t\r]/;

export function neutralizeCsvFormula(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const scrubbed = redactSensitiveSnippets(raw);
  if (scrubbed.length > 0 && FORMULA_TRIGGER_RE.test(scrubbed)) {
    return `'${scrubbed}`;
  }
  return scrubbed;
}

export function escapeCsvCell(value) {
  const safe = neutralizeCsvFormula(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsvRow(cells) {
  return cells.map(escapeCsvCell).join(',');
}

export function exportRiaPageMatrixCsv(dossier) {
  const headers = [
    'Page Index',
    'Page ID',
    'Page Title',
    'Page Type',
    'Page URL',
    'Fetch Status',
    'Form CRS Link',
    'Form ADV / IAPD',
    'Performance Present',
    'Gross/Net Prominence',
    'Hidden/Low-Contrast Risk',
    'Broken Regulatory Links',
    'Detected WealthTech / Rating Stack',
    'Critical Count',
    'High Count',
    'Medium Count',
    'Page Score',
    'Page Status',
    'Firm Profile',
    'Rule Snapshot Date',
  ];

  const rows = [toCsvRow(headers)];
  const pages = Array.isArray(dossier?.pages) ? dossier.pages : [];
  const firmProfile = dossier?.firmProfile || 'SEC_REGISTERED_RIA';
  const snapshotDate = dossier?.dictionaryUpdatedAt || '2026-12-27';

  for (const p of pages) {
    const fetchLabel = p.fetchFailed
      ? `FAILED (${p.fetchStatus ?? 'ERR'})`
      : p.fetchStatus !== null && p.fetchStatus !== undefined
        ? String(p.fetchStatus)
        : 'LIVE_DOM';
    const crsLabel = p.fetchFailed
      ? 'Skipped'
      : p.pageType === 'general'
        ? 'N/A (General)'
        : p.hasFormCrs
          ? 'PRESENT'
          : 'MISSING';
    const advLabel = p.fetchFailed
      ? 'Skipped'
      : p.pageType === 'general'
        ? 'N/A (General)'
        : p.hasAdvOrIapd
          ? 'PRESENT'
          : 'MISSING';
    const promLabel = p.fetchFailed
      ? 'Skipped'
      : p.pageType === 'general'
        ? 'N/A (General)'
        : !p.hasPerformance
          ? 'No Performance'
          : p.netLessProminent
            ? 'NET_LESS_PROMINENT'
            : 'EQUAL_PROMINENCE_OK';

    rows.push(
      toCsvRow([
        p.pageNumber ?? '',
        p.pageId || '',
        p.title || '',
        p.pageType || 'retail_home',
        p.url || '',
        fetchLabel,
        crsLabel,
        advLabel,
        p.hasPerformance ? 'YES' : 'NO',
        promLabel,
        p.hasHiddenOrLowContrastDisclosure ? 'RISK' : 'OK',
        p.brokenLinkCount ?? 0,
        Array.isArray(p.detectedPlatforms) && p.detectedPlatforms.length > 0 ? p.detectedPlatforms.join('; ') : 'None',
        p.criticalCount ?? 0,
        p.highCount ?? 0,
        p.mediumCount ?? 0,
        p.pageScore ?? 0,
        String(p.status || 'fail').toUpperCase(),
        firmProfile,
        snapshotDate,
      ])
    );
  }
  return `${UTF8_BOM}${rows.join('\r\n')}\r\n`;
}

export function exportRemediationRegisterCsv(dossier) {
  const headers = [
    'Finding ID',
    'Rule Code',
    'Rule ID',
    'Severity',
    'Category',
    'Page ID',
    'Page Title',
    'Page URL',
    'Title',
    'Statutory Anchor (17 CFR 275.206(4)-1 / 275.204-5)',
    'Observed Evidence (PII-Scrubbed)',
    'Recommended Technical Remediation',
  ];

  const rows = [toCsvRow(headers)];
  const findings = Array.isArray(dossier?.findings) ? dossier.findings : [];
  for (const f of findings) {
    rows.push(
      toCsvRow([
        f.id || '',
        f.code || '',
        f.ruleId || '',
        String(f.severity || 'medium').toUpperCase(),
        f.category || '',
        f.pageId || '',
        f.pageTitle || '',
        f.pageUrl || '',
        f.title || '',
        f.statutoryAnchor || '',
        f.evidence || '',
        f.remediation || '',
      ])
    );
  }
  return `${UTF8_BOM}${rows.join('\r\n')}\r\n`;
}
