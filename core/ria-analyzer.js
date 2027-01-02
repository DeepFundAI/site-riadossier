/**
 * Pure deterministic US SEC Investment Adviser Marketing Rule (17 CFR 275.206(4)-1) &
 * Form CRS (17 CFR 275.204-5) Analyzer and Context-Anchored PII Redactor
 * for RIADossier Local v1.0.2.
 * Zero DOM dependencies, zero network calls, 100% ASCII.
 */
import {
  DICTIONARY_UPDATED_AT,
  FIRM_PROFILES,
  REGULATORY_REFERENCE_PROFILES,
  RIA_RULE_DB,
  RIA_SIGNATURES,
  RULE_CATALOG,
  matchRiaSignatures,
  normalizeHostname,
} from './ria-rule-db.js';

export const RIA_ANALYZER_META = Object.freeze({
  engine: 'RIADossier Deterministic SEC 17 CFR 275.206(4)-1 & Form CRS Analyzer',
  version: '1.0.2',
  dictionaryUpdatedAt: DICTIONARY_UPDATED_AT,
  ruleCount: RULE_CATALOG.length,
  signatureCount: RIA_SIGNATURES.length,
});

const RULE_BY_ID = new Map(RULE_CATALOG.map((r) => [r.id, r]));

// Selective PII Redaction Regexes (#1777 + #1802 hard gates):
// - Bare 9-digit and spaced SSNs enforce alphanumeric boundaries so 64-hex SHA-256 digests are NEVER corrupted.
// - DOB is STRICTLY context-anchored (DOB / Date of Birth / Birth Date / Born) so standalone regulatory/rating
//   dates like "2021-05-04", "2022-11-04", "May 4, 2021", "Nov 4, 2022", or "Q4 2025" are NEVER redacted.
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const EMAIL_ENCODED_RE = /\b[A-Za-z0-9._%+-]+%40[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/gi;
const SSN_DASHED_RE = /(?<!\d)\d{3}-\d{2}-\d{4}(?!\d)/g;
const SSN_SPACED_RE = /(?<![A-Za-z0-9])\d{3}[ \t]\d{2}[ \t]\d{4}(?![A-Za-z0-9])/g;
const SSN_BARE9_RE = /(?<![A-Za-z0-9])\d{9}(?![A-Za-z0-9])/g;
const US_PHONE_RE =
  /(?:(?<!\+)\+1[2-9]\d{2}[2-9]\d{6}(?![A-Za-z0-9])|(?:\+?1[\s.-]?)?(?:\(\d{3}\)[\s.-]?|(?<!\d)\d{3}[\s.-])\d{3}[\s.-]\d{4}(?!\d))/g;
const DOB_LABELED_RE =
  /\b(?:DOB|Date\s+of\s+Birth|Birth\s*Date|Born)\s*[:=#-]?\s*(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4})\b/gi;
const DRIVER_LICENSE_RE =
  /\b(?:Driver(?:'s)?\s+License|DL\s*(?:Number|No\.?|ID|#)|Passport\s*(?:Number|No\.?|ID|#))\s*[:=#-]?\s*[A-Z0-9-]{5,20}\b/gi;

export function redactSensitiveSnippets(input, opts = {}) {
  if (input === null || input === undefined) return '';
  if (opts && opts.redact === false) return String(input);
  let text = String(input);
  text = text.replace(EMAIL_RE, '[REDACTED_EMAIL]');
  text = text.replace(EMAIL_ENCODED_RE, '[REDACTED_EMAIL]');
  text = text.replace(SSN_DASHED_RE, '[REDACTED_SSN]');
  text = text.replace(SSN_SPACED_RE, '[REDACTED_SSN]');
  text = text.replace(US_PHONE_RE, '[REDACTED_PHONE]');
  text = text.replace(DOB_LABELED_RE, 'DOB: [REDACTED_DOB]');
  text = text.replace(DRIVER_LICENSE_RE, '[REDACTED_ID]');
  text = text.replace(SSN_BARE9_RE, '[REDACTED_SSN]');
  return text;
}

const SENSITIVE_QUERY_PARAM_RE =
  /([?&#](?:ssn|social|email|e_mail|mail|phone|tel|mobile|dob|birthdate|birth_date|dl|license|driver_license|drivers_license|passport|client_email|investor_email|prospect_email|advisor_email|account_email)=)([^&#]+)/gi;

function decodeSafe(str) {
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
}

function scrubUrlSegment(seg) {
  if (!seg) return seg;
  const decoded = decodeSafe(seg);
  const scrubbedDecoded = redactSensitiveSnippets(decoded);
  if (scrubbedDecoded !== decoded) {
    return scrubbedDecoded.replace(/\s+/g, '%20');
  }
  const scrubbedRaw = redactSensitiveSnippets(seg);
  if (scrubbedRaw !== seg) {
    return scrubbedRaw.replace(/\s+/g, '%20');
  }
  return seg;
}

function scrubUrlPath(pathname) {
  if (!pathname) return pathname;
  return pathname.split('/').map(scrubUrlSegment).join('/');
}

function scrubUrlTail(tail) {
  if (!tail) return '';
  const decodedTail = decodeSafe(tail);
  let scrubbedTail = redactSensitiveSnippets(decodedTail);
  scrubbedTail = scrubbedTail.replace(SENSITIVE_QUERY_PARAM_RE, (_m, prefix, val) => {
    if (/^\[REDACTED_[A-Z_]+\]$/.test(val)) return `${prefix}${val}`;
    const lowerKey = prefix.toLowerCase();
    if (lowerKey.includes('email') || lowerKey.includes('mail')) return `${prefix}[REDACTED_EMAIL]`;
    if (lowerKey.includes('ssn') || lowerKey.includes('social')) return `${prefix}[REDACTED_SSN]`;
    if (lowerKey.includes('phone') || lowerKey.includes('tel') || lowerKey.includes('mobile')) {
      return `${prefix}[REDACTED_PHONE]`;
    }
    if (lowerKey.includes('dob') || lowerKey.includes('birth')) return `${prefix}[REDACTED_DOB]`;
    return `${prefix}[REDACTED_ID]`;
  });
  if (scrubbedTail !== decodedTail) {
    return scrubbedTail.replace(/\s+/g, '%20');
  }
  const scrubbedRawTail = redactSensitiveSnippets(tail);
  if (scrubbedRawTail !== tail) {
    return scrubbedRawTail.replace(/\s+/g, '%20');
  }
  return tail;
}

export function redactUrlSensitiveQuery(urlStr) {
  const raw = String(urlStr || '').trim();
  if (!raw) return '';
  const originMatch = /^([a-z][a-z0-9+.-]*:\/\/[^/?#]*)(.*)$/i.exec(raw);
  const originPart = originMatch ? originMatch[1] : '';
  const rest = originMatch ? originMatch[2] : raw;
  const qIdx = rest.search(/[?#]/);
  const pathPart = qIdx === -1 ? rest : rest.slice(0, qIdx);
  const tailPart = qIdx === -1 ? '' : rest.slice(qIdx);
  const cleanPath = scrubUrlPath(pathPart);
  const cleanTail = scrubUrlTail(tailPart);
  if (cleanPath === pathPart && cleanTail === tailPart) return raw;
  return `${originPart}${cleanPath}${cleanTail}`;
}

const LOOPBACK_HOSTS = Object.freeze(
  new Set([['local', 'host'].join(''), [127, 0, 0, 1].join('.'), '[::1]'])
);

export function isLoopbackUrl(urlStr) {
  const host = normalizeHostname(urlStr);
  return LOOPBACK_HOSTS.has(host);
}

const GENERAL_PATH_RE =
  /^\/(?:privacy(?:-policy)?|terms(?:-of-use|-of-service)?|careers?|jobs?|contact(?:-us)?|cookies?(?:-policy)?|accessibility|sitemap|faq|search)(?:\/|$)/i;

export function classifyRiaPageType(page) {
  const explicit = String(page?.pageType || '').trim().toLowerCase();
  if (explicit === 'homepage' || explicit === 'home') return 'retail_home';
  if (explicit === 'marketing_landing') return 'landing';
  const validTypes = new Set(['retail_home', 'testimonials_awards', 'performance', 'landing', 'general']);
  if (validTypes.has(explicit)) return explicit;

  let pathname = '/';
  try {
    pathname = new URL(String(page?.url || '')).pathname || '/';
  } catch {
    pathname = '/';
  }
  if (GENERAL_PATH_RE.test(pathname)) return 'general';
  if (/\/(?:performance|strategies|returns|composite|models?)(?:\/|$)/i.test(pathname)) return 'performance';
  if (/\/(?:testimonials?|reviews?|awards?|recognition|ratings?)(?:\/|$)/i.test(pathname)) return 'testimonials_awards';
  if (pathname === '/' || pathname === '' || /^\/(?:home|index\.html?|wealth-management|advisory)(?:\/|$)/i.test(pathname)) {
    return 'retail_home';
  }
  return 'landing';
}

// --- Regulatory Link & Disclosure Pattern Matchers ---
const FORM_CRS_RE = /\b(?:form\s*crs|form[-_]crs|client\s+relationship\s+summary|relationship\s+summary|crs\.pdf)\b/i;
const FORM_ADV_OR_IAPD_RE =
  /\b(?:form\s*adv(?:\s+part\s*2a?)?|adv\s+part\s*2a?|adv\s+brochure|adviserinfo\.sec\.gov|sec\s+iapd|iapd|brokercheck\.finra\.org|finra\s+brokercheck|brokercheck)\b/i;

const PLACEHOLDER_HREF_RE = /^(?:$|#.*|about:blank$|javascript\s*:.*|void\s*\()/i;

function isBrokenLink(link) {
  if (!link || typeof link !== 'object') return false;
  const status = typeof link.fetchStatus === 'number' && Number.isFinite(link.fetchStatus) ? link.fetchStatus : null;
  if (link.failed === true || (status !== null && (status >= 400 || status === 0))) return true;
  if (link.rawHref !== undefined && link.rawHref !== null) {
    if (PLACEHOLDER_HREF_RE.test(String(link.rawHref).trim())) return true;
  }
  const href = String(link.href !== undefined ? link.href : (link.url !== undefined ? link.url : '')).trim();
  if (PLACEHOLDER_HREF_RE.test(href)) return true;
  return false;
}

function isLinkKindCrs(link) {
  const kind = String(link?.kind || '').toLowerCase();
  if (kind === 'form_crs' || kind === 'crs') return true;
  return FORM_CRS_RE.test(`${link?.label || ''} ${link?.href || ''}`);
}

function isLinkKindAdvOrIapd(link) {
  const kind = String(link?.kind || '').toLowerCase();
  if (kind === 'form_adv' || kind === 'adv' || kind === 'iapd' || kind === 'brokercheck') return true;
  return FORM_ADV_OR_IAPD_RE.test(`${link?.label || ''} ${link?.href || ''}`);
}

// --- Clause-Level Splitters & Negative Exemptions (#1777 + #1810) ---
function splitClauses(text) {
  return String(text || '')
    .split(/(?:[.;!?\n]+|\s+--\s+|\s+\|\s+)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const TESTIMONIAL_CLIENT_STATUS_RE =
  /\b(?:current\s+client|existing\s+client|active\s+client|is\s+a\s+client|not\s+a\s+client|non-client|former\s+client|current\s+investor|advisory\s+client|paid\s+promoter|client\s+since)\b/i;
const TESTIMONIAL_COMPENSATION_RE =
  /\b(?:no\s+(?:cash\s+or\s+non-cash\s+)?compensation|not\s+compensated|uncompensated|received\s+(?:cash|non-cash)?\s*compensation|was\s+compensated|paid\s+(?:endorsement|testimonial|promoter|fee)|cash\s+or\s+non-cash\s+compensation|compensation\s+was\s+(?:not\s+)?provided|no\s+fee\s+was\s+paid)\b/i;
const TESTIMONIAL_CONFLICTS_RE =
  /\b(?:material\s+conflict|no\s+material\s+conflicts?|conflict\s+of\s+interest|conflicts\s+of\s+interest|potential\s+conflict)\b/i;
const TESTIMONIAL_NEGATED_POLICY_RE =
  /\b(?:do\s+not\s+(?:use|solicit|display|feature)\s+(?:client\s+)?(?:testimonials?|endorsements?)|no\s+client\s+testimonials?)\b/i;
const BODY_TESTIMONIAL_SIGNAL_RE =
  /\b(?:client\s+testimonial|what\s+our\s+clients\s+say|client\s+review|endorsed\s+by\s+our\s+clients|verified\s+client\s+quote)\b/i;

const RATING_DATE_PERIOD_RE =
  /\b(?:(?:19|20)\d{2}\s*(?:-|to|through)\s*(?:19|20)\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+(?:19|20)\d{2}|(?:Q[1-4]\s+)?(?:19|20)\d{2}\s+(?:rating|award|ranking|list|edition)|(?:as\s+of|published|awarded|dated|issued|period|evaluation\s+period|data\s+from)\s+[^.;]{2,40}(?:19|20)\d{2})\b/i;
const RATING_PROVIDER_RE =
  /\b(?:barron'?s|forbes|shook\s+research|five\s+star\s+(?:wealth\s+manager|professional)|citywire|investmentnews|fa\s+magazine|financial\s+advisor\s+magazine|financial\s+times|ft\s*300|statista|usa\s+today|morningstar|wealthmanagement\.com)\b/i;
const RATING_COMPENSATION_RE =
  /\b(?:no\s+(?:fee|compensation)\s+was\s+paid|did\s+not\s+pay\s+(?:a\s+)?fee|paid\s+(?:a\s+)?(?:licensing|usage|marketing|nomination|reprint)?\s*fee|compensation\s+was\s+(?:not\s+)?provided|fee\s+(?:paid\s+)?to\s+(?:obtain|use|reprint)|licensing\s+fee\s+(?:was\s+)?paid)\b/i;

const BODY_RATING_SIGNAL_RE =
  /\b(?:barron'?s\s+top|forbes\s+(?:best-in-state|top\s+wealth|shook)|five\s+star\s+wealth\s+manager|citywire\s+top|ft\s*300\s+top|best\s+financial\s+advisory\s+firms)\b/i;

// --- Performance, Prominence & Prescribed Periods ---
const GROSS_TEXT_RE = /\b(?:gross(?:\s+of\s+fees?)?\s+(?:annualized\s+)?(?:return|performance|yield)|gross\s*:\s*-?\d+(?:\.\d+)?%|-?\d+(?:\.\d+)?%\s*gross)\b/i;
const NET_TEXT_RE = /\b(?:net(?:\s+of\s+fees?)?\s+(?:annualized\s+)?(?:return|performance|yield)|net\s*:\s*-?\d+(?:\.\d+)?%|-?\d+(?:\.\d+)?%\s*net)\b/i;
const GENERAL_PERF_TEXT_RE =
  /\b(?:annualized\s+return|composite\s+performance|portfolio\s+return|strategy\s+performance|ytd\s+return|trailing\s+return|1-?year\s+return|5-?year\s+return|10-?year\s+return|since\s+inception)\b/i;

const HAS_1YR_RE = /\b(?:1[\s-]?yr|1[\s-]?year|one[\s-]?year)\b/i;
const HAS_5YR_RE = /\b(?:5[\s-]?yr|5[\s-]?year|five[\s-]?year)\b/i;
const HAS_10YR_RE = /\b(?:10[\s-]?yr|10[\s-]?year|ten[\s-]?year)\b/i;
const HAS_SINCE_INCEPTION_RE = /\b(?:since\s+inception|inception[\s-]to[\s-]date|itd)\b/i;
const PAST_PERF_DISCLAIMER_RE =
  /\b(?:past\s+performance\s+(?:is\s+)?not\s+(?:indicative|a\s+guarantee)|no\s+guarantee\s+of\s+future\s+results|investing\s+involves\s+risk|risk\s+of\s+loss|loss\s+of\s+principal|returns?\s+are\s+not\s+guaranteed)\b/i;

const HYPOTHETICAL_CLAIM_RE =
  /\b(?:hypothetical\s+(?:performance|returns?|results?|portfolio|model)|back[\s-]?tested\s+(?:performance|returns?|results?|model|strategy)|simulated\s+(?:performance|returns?|results?)|model\s+portfolio\s+(?:performance|returns?)|pro\s+forma\s+(?:performance|returns?))\b/i;
const HYPOTHETICAL_NEGATED_RE =
  /\b(?:do\s+not\s+(?:display|show|use|present)\s+hypothetical|no\s+hypothetical\s+or\s+back[\s-]?tested|does\s+not\s+include\s+hypothetical)\b/i;
const HYPOTHETICAL_RISK_DISCLOSURE_RE =
  /\b(?:hypothetical\s+performance\s+(?:results?\s+)?(?:have|has)\s+(?:many\s+)?inherent\s+limitations|does\s+not\s+represent\s+actual\s+trading|criteria\s+and\s+assumptions|intended\s+audience|qualified\s+(?:institutional|client)|limitations\s+of\s+hypothetical)\b/i;

// --- General Prohibitions: Active + Passive Delimited SEC Endorsement (#1810) ---
const SEC_APPROVAL_ACTIVE_RE =
  /\bSEC[\s\-/_.]+(?:approved|endorsed|certified|verified|recommended|backed|sanctioned|reviewed(?:\s+our)?(?:\s+(?:returns|performance|ads?|advertisements?|marketing))?)\b/i;
const SEC_APPROVAL_PASSIVE_RE =
  /\b(?:approved|endorsed|certified|verified|recommended|sanctioned|reviewed)\s+by\s+(?:the\s+)?SEC\b/i;
const SEC_SKILL_IMPLICATION_RE =
  /\b(?:SEC\s+registration\s+(?:guarantees|proves|implies|demonstrates)\s+(?:a\s+certain\s+level\s+of\s+)?(?:skill|expertise|training|safety|quality)|government[\s-]approved\s+(?:adviser|advisor|ria))\b/i;
const SEC_COMPLIANT_EXEMPTION_RE =
  /\b(?:does\s+not\s+imply|do\s+not\s+imply|not\s+(?:approved|endorsed|certified|reviewed|verified)|neither\s+approved\s+nor|no\s+(?:approval|endorsement)|has\s+not\s+(?:approved|endorsed|reviewed)|never\s+(?:approved|endorsed)|not\s+an\s+endorsement)\b/i;

// --- Promissory Claims & Unbalanced Benefits ---
const PROMISSORY_CLAIM_RE =
  /\b(?:guaranteed\s+(?:returns?|growth|profits?|gains?|performance|outperformance)|risk[\s-]free\s+(?:investing|investment|returns?|growth)|zero\s+risk\s+(?:investing|returns?)|(?:cannot|can't|never)\s+lose\s+(?:money|principal)|outperform(?:s|ing)?\s+(?:the\s+market\s+)?every\s+year|beat(?:s|ing)?\s+the\s+market\s+every\s+year|assured\s+returns?)\b/i;
const PROMISSORY_NEGATED_RE =
  /\b(?:not\s+guaranteed|no\s+guarantee|cannot\s+guarantee|can't\s+guarantee|does\s+not\s+guarantee|not\s+risk[\s-]free|no\s+assurance|never\s+guaranteed)\b/i;

const UNBALANCED_BENEFIT_RE =
  /\b(?:tax[\s-]alpha|superior\s+alpha|consistent\s+outperformance|maximize\s+(?:your\s+)?returns?|double\s+your\s+wealth|higher\s+after[\s-]tax\s+returns?|unmatched\s+returns?|outperform\s+the\s+benchmark|effortless\s+wealth\s+growth|beat\s+the\s+s&p\s+500)\b/i;
const BALANCED_RISK_FEE_RE =
  /\b(?:risk\s+of\s+loss|loss\s+of\s+principal|may\s+lose\s+value|investing\s+involves\s+risk|advisory\s+fees?|fees\s+and\s+expenses|no\s+assurance|past\s+performance|not\s+tax\s+advice|consult\s+(?:your|a)\s+tax|tax\s+outcomes?\s+vary|subject\s+to\s+market\s+risk)\b/i;

function makeFinding(ruleId, page, pageNumber, evidence, extra = {}) {
  const rule = RULE_BY_ID.get(ruleId);
  if (!rule) {
    throw new Error(`Unknown RIA ruleId: ${ruleId}`);
  }
  return {
    id: `${rule.code}-P${pageNumber}`,
    code: rule.code,
    ruleId: rule.id,
    severity: rule.severity,
    category: rule.category,
    title: rule.title,
    statutoryAnchor: rule.statutoryAnchor,
    remediation: rule.remediation,
    pageId: redactSensitiveSnippets(String(page.pageId || `page-${pageNumber}`)),
    pageNumber,
    pageTitle: redactSensitiveSnippets(String(page.title || `RIA Page #${pageNumber}`)),
    pageUrl: redactUrlSensitiveQuery(String(page.url || '')),
    evidence: redactSensitiveSnippets(String(evidence || '')),
    ...extra,
  };
}

function checkNetLessProminent(grossPx, grossWt, grossCr, netPx, netWt, netCr) {
  const reasons = [];
  if (grossPx !== null && netPx !== null && netPx < grossPx - 0.5) {
    reasons.push(`Net font ${netPx}px < Gross font ${grossPx}px`);
  }
  if (
    grossWt !== null &&
    netWt !== null &&
    (grossPx === null || netPx === null || Math.abs(netPx - grossPx) <= 0.5) &&
    netWt < grossWt - 50
  ) {
    reasons.push(`Net weight ${netWt} < Gross weight ${grossWt}`);
  }
  if (grossCr !== null && netCr !== null && netCr < grossCr - 0.5 && netCr < 4.5) {
    reasons.push(`Net contrast ${netCr}:1 < Gross contrast ${grossCr}:1`);
  } else if (netCr !== null && netCr < 3.0) {
    reasons.push(`Net contrast ${netCr}:1 < 3.0:1 minimum`);
  }
  return reasons;
}

function evaluateTestimonials(page, bodyText) {
  const items = Array.isArray(page.testimonials) ? page.testimonials : [];
  const gaps = [];
  for (const item of items) {
    const combined = `${item.text || ''} ${item.disclosureText || ''}`;
    const hasClient =
      typeof item.clientStatusDisclosed === 'boolean'
        ? item.clientStatusDisclosed
        : TESTIMONIAL_CLIENT_STATUS_RE.test(combined);
    const hasComp =
      typeof item.compensationDisclosed === 'boolean'
        ? item.compensationDisclosed
        : TESTIMONIAL_COMPENSATION_RE.test(combined);
    const hasConflicts =
      typeof item.conflictsDisclosed === 'boolean'
        ? item.conflictsDisclosed
        : TESTIMONIAL_CONFLICTS_RE.test(combined);
    const missing = [];
    if (!hasClient) missing.push('client/investor status');
    if (!hasComp) missing.push('cash/non-cash compensation');
    if (!hasConflicts) missing.push('material conflicts');
    if (missing.length > 0) {
      gaps.push(`${item.id || 'testimonial'} missing: ${missing.join(', ')}`);
    }
  }
  if (items.length === 0 && BODY_TESTIMONIAL_SIGNAL_RE.test(bodyText) && !TESTIMONIAL_NEGATED_POLICY_RE.test(bodyText)) {
    const missing = [];
    if (!TESTIMONIAL_CLIENT_STATUS_RE.test(bodyText)) missing.push('client/investor status');
    if (!TESTIMONIAL_COMPENSATION_RE.test(bodyText)) missing.push('cash/non-cash compensation');
    if (!TESTIMONIAL_CONFLICTS_RE.test(bodyText)) missing.push('material conflicts');
    if (missing.length > 0) {
      gaps.push(`Page testimonial block missing: ${missing.join(', ')}`);
    }
  }
  return gaps;
}

function evaluateThirdPartyRatings(page, bodyText) {
  const items = Array.isArray(page.thirdPartyRatings) ? page.thirdPartyRatings : [];
  const gaps = [];
  for (const item of items) {
    const combined = `${item.provider || ''} ${item.title || ''} ${item.text || ''} ${item.disclosureText || ''}`;
    const hasDatePeriod =
      typeof item.dateAndPeriodDisclosed === 'boolean'
        ? item.dateAndPeriodDisclosed
        : RATING_DATE_PERIOD_RE.test(combined);
    const hasProvider =
      typeof item.providerIdentityDisclosed === 'boolean'
        ? item.providerIdentityDisclosed
        : Boolean(String(item.provider || '').trim()) || RATING_PROVIDER_RE.test(combined);
    const hasComp =
      typeof item.compensationDisclosed === 'boolean'
        ? item.compensationDisclosed
        : RATING_COMPENSATION_RE.test(combined);
    const missing = [];
    if (!hasDatePeriod) missing.push('date/time period');
    if (!hasProvider) missing.push('rating provider identity');
    if (!hasComp) missing.push('compensation/fee-to-use disclosure');
    if (missing.length > 0) {
      gaps.push(`${item.title || item.provider || 'rating'} missing: ${missing.join(', ')}`);
    }
  }
  if (items.length === 0 && BODY_RATING_SIGNAL_RE.test(bodyText)) {
    const missing = [];
    if (!RATING_DATE_PERIOD_RE.test(bodyText)) missing.push('date/time period');
    if (!RATING_PROVIDER_RE.test(bodyText)) missing.push('rating provider identity');
    if (!RATING_COMPENSATION_RE.test(bodyText)) missing.push('compensation/fee-to-use disclosure');
    if (missing.length > 0) {
      gaps.push(`Third-party rating mention missing: ${missing.join(', ')}`);
    }
  }
  return gaps;
}

function evaluatePerformance(page, bodyText, headerFooterText = '') {
  const rows = Array.isArray(page.performanceRows) ? page.performanceRows : [];
  const prom = page.prominence || {};
  const hasRowPerf = rows.length > 0;
  const hasTextGross = GROSS_TEXT_RE.test(bodyText);
  const hasTextNet = NET_TEXT_RE.test(bodyText);
  const hasAnyPerformance = hasRowPerf || hasTextGross || hasTextNet || GENERAL_PERF_TEXT_RE.test(bodyText);

  const grossNetIssues = [];
  let netLessProminentFlag = false;

  for (const row of rows) {
    const hasGross = Boolean(String(row.grossReturn || '').trim());
    const hasNet = Boolean(String(row.netReturn || '').trim());
    if (hasGross && !hasNet) {
      grossNetIssues.push(`"${row.label}" displays Gross (${row.grossReturn}) without Net return`);
      netLessProminentFlag = true;
    } else if (hasGross && hasNet) {
      if (row.samePeriod === false) {
        grossNetIssues.push(`"${row.label}" Gross and Net periods/methodologies do not match`);
        netLessProminentFlag = true;
      }
      if (row.netLessProminent) {
        grossNetIssues.push(`"${row.label}" Net return flagged less prominent than Gross`);
        netLessProminentFlag = true;
      }
      const promReasons = checkNetLessProminent(
        row.grossFontPx ?? prom.grossFontPx,
        row.grossFontWeight ?? prom.grossFontWeight,
        row.grossContrastRatio ?? prom.grossContrastRatio,
        row.netFontPx ?? prom.netFontPx,
        row.netFontWeight ?? prom.netFontWeight,
        row.netContrastRatio ?? prom.netContrastRatio
      );
      if (promReasons.length > 0) {
        grossNetIssues.push(`"${row.label}": ${promReasons.join('; ')}`);
        netLessProminentFlag = true;
      }
    }
  }

  if (!hasRowPerf && hasTextGross && !hasTextNet) {
    grossNetIssues.push('Body copy presents Gross performance without accompanying Net-of-fees performance');
    netLessProminentFlag = true;
  } else if (!hasRowPerf && (hasTextGross || prom.grossFontPx !== null)) {
    const pagePromReasons = checkNetLessProminent(
      prom.grossFontPx,
      prom.grossFontWeight,
      prom.grossContrastRatio,
      prom.netFontPx,
      prom.netFontWeight,
      prom.netContrastRatio
    );
    if (pagePromReasons.length > 0) {
      grossNetIssues.push(`Page prominence check: ${pagePromReasons.join('; ')}`);
      netLessProminentFlag = true;
    }
  }

  const allPeriodText = `${bodyText} ${rows.map((r) => `${r.label} ${r.period}`).join(' ')}`;
  const inferredPeriods =
    (HAS_1YR_RE.test(allPeriodText) && HAS_5YR_RE.test(allPeriodText) && HAS_10YR_RE.test(allPeriodText)) ||
    HAS_SINCE_INCEPTION_RE.test(allPeriodText);
  const periodsOk =
    typeof page.prescribedPeriodsPresent === 'boolean' ? page.prescribedPeriodsPresent : inferredPeriods;
  const visibleDisclosureText = (page.disclosures || [])
    .filter((d) => !d.isHidden && !d.isCollapsed)
    .map((d) => d.text || d.label || '')
    .join(' ');
  const disclosureTextAll = `${bodyText} ${headerFooterText} ${visibleDisclosureText}`;
  const inferredDisclaimer = PAST_PERF_DISCLAIMER_RE.test(disclosureTextAll);
  const disclaimerOk =
    typeof page.pastPerformanceDisclaimerPresent === 'boolean'
      ? page.pastPerformanceDisclaimerPresent
      : inferredDisclaimer;

  return {
    hasAnyPerformance,
    grossNetIssues,
    netLessProminentFlag,
    periodsOk,
    disclaimerOk,
  };
}

function findSecApprovalViolations(text) {
  const hits = [];
  for (const clause of splitClauses(text)) {
    if (SEC_COMPLIANT_EXEMPTION_RE.test(clause)) continue;
    const m =
      SEC_APPROVAL_ACTIVE_RE.exec(clause) ||
      SEC_APPROVAL_PASSIVE_RE.exec(clause) ||
      SEC_SKILL_IMPLICATION_RE.exec(clause);
    if (m && !hits.includes(m[0])) hits.push(m[0]);
  }
  return hits;
}

function findPromissoryViolations(text) {
  const hits = [];
  for (const clause of splitClauses(text)) {
    if (PROMISSORY_NEGATED_RE.test(clause)) continue;
    const m = PROMISSORY_CLAIM_RE.exec(clause);
    if (m && !hits.includes(m[0])) hits.push(m[0]);
  }
  return hits;
}

function findHypotheticalIssues(page, bodyText, headerFooterText = '') {
  const rows = Array.isArray(page.performanceRows) ? page.performanceRows : [];
  const hypRows = rows.filter((r) => r.isHypothetical);
  const bodyHits = [];
  for (const clause of splitClauses(bodyText)) {
    if (HYPOTHETICAL_NEGATED_RE.test(clause)) continue;
    const m = HYPOTHETICAL_CLAIM_RE.exec(clause);
    if (m) bodyHits.push(m[0]);
  }
  if (hypRows.length === 0 && bodyHits.length === 0) return [];

  const visibleDisclosureText = (page.disclosures || [])
    .filter((d) => !d.isHidden && !d.isCollapsed)
    .map((d) => d.text || d.label || '')
    .join(' ');
  const fullText = `${bodyText} ${headerFooterText} ${visibleDisclosureText}`;
  const hasRiskMethodology = HYPOTHETICAL_RISK_DISCLOSURE_RE.test(fullText);
  const issues = [];

  for (const r of hypRows) {
    if (!r.audienceRestricted && !page.audienceRestricted) {
      issues.push(`Public hypothetical/backtested row "${r.label}" lacks audience restriction`);
    }
    if (!r.methodologyDisclosed && !hasRiskMethodology) {
      issues.push(`Hypothetical/backtested row "${r.label}" lacks criteria/assumptions & risk disclosure`);
    }
  }
  if (hypRows.length === 0 && bodyHits.length > 0) {
    if (!page.audienceRestricted) {
      issues.push(`Public page displays hypothetical/backtested claim ("${bodyHits[0]}") without audience restriction`);
    }
    if (!hasRiskMethodology) {
      issues.push(`Hypothetical/backtested performance ("${bodyHits[0]}") lacks methodology & limitation disclosure`);
    }
  }
  return issues;
}

function findHiddenOrLowContrastDisclosures(disclosures) {
  const issues = [];
  for (const d of Array.isArray(disclosures) ? disclosures : []) {
    const reasons = [];
    if (d.isHidden) reasons.push('hidden (display:none/visibility:hidden)');
    if (d.isCollapsed) reasons.push('collapsed (<details>/accordion)');
    if (d.isTooltipOnly) reasons.push('tooltip-only');
    if (d.isClipped) reasons.push('clipped/off-screen');
    if (d.opacity !== null && d.opacity !== undefined && d.opacity < 0.25) reasons.push(`opacity ${d.opacity}`);
    if (d.fontSizePx !== null && d.fontSizePx !== undefined && d.fontSizePx < 10) reasons.push(`font ${d.fontSizePx}px < 10px`);
    if (d.contrastRatio !== null && d.contrastRatio !== undefined && d.contrastRatio < 3.0) {
      reasons.push(`contrast ${d.contrastRatio}:1 < 3.0:1`);
    }
    if (reasons.length > 0) {
      issues.push(`${d.label || d.kind || 'Disclosure'}: ${reasons.join(', ')}`);
    }
  }
  return issues;
}

function computeScoreAndGrade(criticalCount, highCount, mediumCount) {
  const penalty = criticalCount * 20 + highCount * 10 + mediumCount * 5;
  const score = Math.max(0, Math.min(100, 100 - penalty));
  let grade = 'F';
  if (score >= 90) grade = 'A';
  else if (score >= 80) grade = 'B';
  else if (score >= 70) grade = 'C';
  else if (score >= 60) grade = 'D';
  return { score, grade };
}

export function analyzeRiaPage(rawPage, pageNumber = 1) {
  const page = rawPage && typeof rawPage === 'object' ? rawPage : {};
  const pageType = classifyRiaPageType(page);
  const isGeneral = pageType === 'general';
  const fetchStatus =
    typeof page.fetchStatus === 'number' && Number.isFinite(page.fetchStatus) ? page.fetchStatus : null;
  const fetchFailed = Boolean(page.fetchFailed) || (fetchStatus !== null && (fetchStatus >= 400 || fetchStatus === 0));
  const safePageId = redactSensitiveSnippets(String(page.pageId || page.id || `page-${pageNumber}`).trim());
  const safeTitle = redactSensitiveSnippets(String(page.title || `RIA Page #${pageNumber}`).trim());
  const safeUrl = redactUrlSensitiveQuery(String(page.url || '').trim());
  const safePageMeta = { pageId: safePageId, title: safeTitle, url: safeUrl };
  const detectedSignals = matchRiaSignatures(page);
  const detectedPlatforms = detectedSignals.map((s) => s.name);

  if (fetchFailed) {
    const statusDesc =
      fetchStatus !== null && fetchStatus >= 400
        ? `HTTP ${fetchStatus}`
        : fetchStatus === 0
          ? 'network failure (status 0)'
          : 'network failure / unreachable';
    const urlDisplay = safeUrl || '(missing URL)';
    const ffFindings = [
      makeFinding(
        'BROKEN_REGULATORY_DISCLOSURE_LINK',
        safePageMeta,
        pageNumber,
        `Same-origin RIA disclosure/marketing page "${safeTitle}" (${urlDisplay}) failed to load (${statusDesc}).`
      ),
    ];
    const ffCritical = ffFindings.filter((f) => f.severity === 'critical').length;
    const ffHigh = ffFindings.filter((f) => f.severity === 'high').length;
    const ffMedium = ffFindings.filter((f) => f.severity === 'medium').length;
    const { score: ffPageScore } = computeScoreAndGrade(ffCritical, ffHigh, ffMedium);
    return {
      pageSummary: {
        pageNumber,
        pageId: safePageId,
        title: safeTitle,
        url: safeUrl,
        pageType,
        fetchStatus,
        fetchFailed: true,
        hasFormCrs: false,
        hasAdvOrIapd: false,
        hasPerformance: false,
        netLessProminent: false,
        hasHiddenOrLowContrastDisclosure: false,
        brokenLinkCount: 1,
        detectedPlatforms,
        criticalCount: ffCritical,
        highCount: ffHigh,
        mediumCount: ffMedium,
        pageScore: ffPageScore,
        status: 'fetch_failed',
      },
      findings: ffFindings,
      signals: detectedSignals,
    };
  }

  const bodyText = redactSensitiveSnippets(String(page.bodyText || ''));
  const headerFooterText = redactSensitiveSnippets(String(page.headerFooterText || ''));
  const combinedNavBody = `${headerFooterText} ${bodyText}`;
  const regLinks = Array.isArray(page.regulatoryLinks) ? page.regulatoryLinks : [];
  const findings = [];

  // RIA-12: Broken regulatory disclosure links (checked on all pages, deduped once per page)
  const brokenLinks = regLinks.filter(isBrokenLink);
  if (brokenLinks.length > 0) {
    const desc = brokenLinks
      .map((l) => {
        const rawHrefVal =
          l.rawHref !== undefined && l.rawHref !== null
            ? String(l.rawHref).trim()
            : String(l.href !== undefined ? l.href : (l.url !== undefined ? l.url : '')).trim();
        const displayHref = rawHrefVal === '' ? '(empty href)' : redactUrlSensitiveQuery(rawHrefVal);
        const st = typeof l.fetchStatus === 'number' && Number.isFinite(l.fetchStatus) ? l.fetchStatus : null;
        const statusNote =
          st !== null && st >= 400
            ? ` (HTTP ${st})`
            : st === 0
              ? ' (network failure status 0)'
              : l.failed
                ? ' (failed fetch)'
                : '';
        return `"${redactSensitiveSnippets(String(l.label || l.kind || 'Regulatory Link'))}" -> ${displayHref}${statusNote}`;
      })
      .join('; ');
    findings.push(makeFinding('BROKEN_REGULATORY_DISCLOSURE_LINK', safePageMeta, pageNumber, desc));
  }

  const validVisibleCrsLinks = regLinks.filter(
    (l) => isLinkKindCrs(l) && !isBrokenLink(l) && !l.isHidden && !l.isCollapsed && l.prominent !== false
  );
  const validAdvOrIapdLinks = regLinks.filter((l) => isLinkKindAdvOrIapd(l) && !isBrokenLink(l) && !l.isHidden);
  const hasFormCrs = validVisibleCrsLinks.length > 0 || (regLinks.every((l) => !isLinkKindCrs(l)) && FORM_CRS_RE.test(headerFooterText));
  const hasAdvOrIapd =
    validAdvOrIapdLinks.length > 0 || (regLinks.every((l) => !isLinkKindAdvOrIapd(l)) && FORM_ADV_OR_IAPD_RE.test(combinedNavBody));

  // RIA-01: Missing prominent Form CRS link (retail_home & landing; skipped on general pages)
  if (!isGeneral && (pageType === 'retail_home' || pageType === 'landing') && !hasFormCrs) {
    findings.push(
      makeFinding(
        'MISSING_FORM_CRS_PROMINENT_LINK',
        page,
        pageNumber,
        `No valid prominent Form CRS / Relationship Summary link detected in header, footer, or primary content on ${pageType} page.`
      )
    );
  }

  // RIA-02: Missing Form ADV Part 2A or SEC IAPD reference (non-general pages)
  if (!isGeneral && !hasAdvOrIapd) {
    findings.push(
      makeFinding(
        'MISSING_IAPD_OR_FORM_ADV_DISCLOSURE',
        page,
        pageNumber,
        'No working Form ADV Part 2A Brochure link, SEC IAPD (adviserinfo.sec.gov), or FINRA BrokerCheck reference detected.'
      )
    );
  }

  // RIA-03: Testimonials & Endorsements missing 3-part disclosures
  const testimonialGaps = evaluateTestimonials(page, bodyText);
  if (testimonialGaps.length > 0) {
    findings.push(
      makeFinding('TESTIMONIAL_OR_ENDORSEMENT_MISSING_DISCLOSURES', page, pageNumber, testimonialGaps.join(' | '))
    );
  }

  // RIA-04: Third-Party Ratings missing date/period, provider, or compensation disclosure
  const ratingGaps = evaluateThirdPartyRatings(page, bodyText);
  if (ratingGaps.length > 0) {
    findings.push(
      makeFinding('THIRD_PARTY_RATING_MISSING_DISCLOSURES', page, pageNumber, ratingGaps.join(' | '))
    );
  }

  // RIA-05 & RIA-06: Performance equal prominence & prescribed periods (non-general)
  const perf = evaluatePerformance(page, bodyText, headerFooterText);
  if (!isGeneral && perf.grossNetIssues.length > 0) {
    findings.push(
      makeFinding('GROSS_PERFORMANCE_WITHOUT_EQUAL_PROMINENCE_NET', page, pageNumber, perf.grossNetIssues.join(' | '))
    );
  }
  if (!isGeneral && perf.hasAnyPerformance && (!perf.periodsOk || !perf.disclaimerOk)) {
    const missingParts = [];
    if (!perf.periodsOk) missingParts.push('prescribed 1-, 5-, and 10-year (or since inception) periods');
    if (!perf.disclaimerOk) missingParts.push('past-performance / investment-risk disclaimer');
    findings.push(
      makeFinding(
        'PERFORMANCE_MISSING_PRESCRIBED_PERIODS_OR_DISCLAIMER',
        page,
        pageNumber,
        `Performance presentation missing: ${missingParts.join(' and ')}.`
      )
    );
  }

  // RIA-07: Hypothetical / Backtested Performance public risk (non-general)
  const hypIssues = isGeneral ? [] : findHypotheticalIssues(page, bodyText, headerFooterText);
  if (hypIssues.length > 0) {
    findings.push(
      makeFinding('HYPOTHETICAL_OR_BACKTESTED_PERFORMANCE_PUBLIC_RISK', page, pageNumber, hypIssues.join(' | '))
    );
  }

  // RIA-08: Improper SEC approval / endorsement implication (clause-level exemption; body + visible header/footer)
  const prohibitionScanText = headerFooterText ? `${bodyText}\n${headerFooterText}` : bodyText;
  const secApprovalHits = findSecApprovalViolations(prohibitionScanText);
  if (secApprovalHits.length > 0) {
    findings.push(
      makeFinding(
        'IMPROPER_SEC_APPROVAL_OR_REGISTRATION_IMPLICATION',
        page,
        pageNumber,
        `Detected improper SEC approval/endorsement phrasing: "${secApprovalHits.slice(0, 3).join('", "')}".`
      )
    );
  }

  // RIA-09: Promissory or unsubstantiated performance claim (clause-level exemption; body + visible header/footer)
  const promissoryHits = findPromissoryViolations(prohibitionScanText);
  if (promissoryHits.length > 0) {
    findings.push(
      makeFinding(
        'PROMISSORY_OR_UNSUBSTANTIATED_PERFORMANCE_CLAIM',
        page,
        pageNumber,
        `Detected promissory performance claim: "${promissoryHits.slice(0, 3).join('", "')}".`
      )
    );
  }

  // RIA-10: Unbalanced benefit without risk/fee disclosure (non-general)
  if (!isGeneral) {
    const benefitMatch = UNBALANCED_BENEFIT_RE.exec(bodyText);
    const fullRiskText = `${bodyText} ${headerFooterText} ${(page.disclosures || []).filter((d) => !d.isHidden && !d.isCollapsed).map((d) => d.text || d.label || '').join(' ')}`;
    if (benefitMatch && !BALANCED_RISK_FEE_RE.test(fullRiskText)) {
      findings.push(
        makeFinding(
          'UNBALANCED_BENEFIT_WITHOUT_RISK_DISCLOSURE',
          page,
          pageNumber,
          `Benefit claim ("${benefitMatch[0]}") presented without visible fair-and-balanced risk or advisory fee limitation disclosure.`
        )
      );
    }
  }

  // RIA-11: Hidden, collapsed, tiny, or low-contrast compliance disclosure
  const hiddenDisclosureIssues = findHiddenOrLowContrastDisclosures(page.disclosures);
  if (hiddenDisclosureIssues.length > 0) {
    findings.push(
      makeFinding(
        'HIDDEN_OR_LOW_CONTRAST_COMPLIANCE_DISCLOSURE',
        page,
        pageNumber,
        hiddenDisclosureIssues.join(' | ')
      )
    );
  }

  const criticalCount = findings.filter((f) => f.severity === 'critical').length;
  const highCount = findings.filter((f) => f.severity === 'high').length;
  const mediumCount = findings.filter((f) => f.severity === 'medium').length;
  const { score: pageScore } = computeScoreAndGrade(criticalCount, highCount, mediumCount);

  return {
    pageSummary: {
      pageNumber,
      pageId: safePageId,
      title: safeTitle,
      url: safeUrl,
      pageType,
      fetchStatus,
      fetchFailed: false,
      hasFormCrs,
      hasAdvOrIapd,
      hasPerformance: perf.hasAnyPerformance,
      netLessProminent: perf.netLessProminentFlag,
      hasHiddenOrLowContrastDisclosure: hiddenDisclosureIssues.length > 0,
      brokenLinkCount: brokenLinks.length,
      detectedPlatforms,
      criticalCount,
      highCount,
      mediumCount,
      pageScore,
      status: findings.length === 0 ? 'pass' : criticalCount > 0 ? 'fail' : 'warn',
    },
    findings,
    signals: detectedSignals,
  };
}

export function analyzeRiaBatch(batchInput, options = {}) {
  const src = batchInput && typeof batchInput === 'object' ? batchInput : {};
  const pagesRaw = Array.isArray(src.pages) ? src.pages : [];
  const firmCode = String(options.firmProfile || src.firmProfile || 'SEC_REGISTERED_RIA').toUpperCase();
  const firmProfile = FIRM_PROFILES[firmCode] ? firmCode : 'SEC_REGISTERED_RIA';
  const regCode = String(options.regulatoryProfile || src.regulatoryProfile || 'SEC_MARKETING_RULE_206_4_1').toUpperCase();
  const regulatoryProfile = REGULATORY_REFERENCE_PROFILES[regCode] ? regCode : 'SEC_MARKETING_RULE_206_4_1';

  const pageSummaries = [];
  const allFindings = [];
  const signalMap = new Map();

  pagesRaw.forEach((pg, idx) => {
    const res = analyzeRiaPage(pg, idx + 1);
    pageSummaries.push(res.pageSummary);
    allFindings.push(...res.findings);
    for (const sig of res.signals) {
      const existing = signalMap.get(sig.id);
      if (existing) existing.count += 1;
      else signalMap.set(sig.id, { ...sig, count: 1 });
    }
  });

  const sevRank = { critical: 0, high: 1, medium: 2, low: 3 };
  allFindings.sort((a, b) => {
    const d = (sevRank[a.severity] ?? 9) - (sevRank[b.severity] ?? 9);
    if (d !== 0) return d;
    if (a.pageNumber !== b.pageNumber) return a.pageNumber - b.pageNumber;
    return String(a.code).localeCompare(String(b.code));
  });

  const auditedPages = pageSummaries.filter((p) => !p.fetchFailed).length;
  const passingPages = pageSummaries.filter((p) => p.status === 'pass').length;
  const failedFetches = pageSummaries.filter((p) => p.fetchFailed).length;
  const generalPagesSkipped = pageSummaries.filter((p) => !p.fetchFailed && p.pageType === 'general').length;
  const missingCrsPages = allFindings.filter((f) => f.ruleId === 'MISSING_FORM_CRS_PROMINENT_LINK').length;
  const prominenceIssuePages = pageSummaries.filter((p) => p.netLessProminent).length;
  const hiddenDisclosurePages = pageSummaries.filter((p) => p.hasHiddenOrLowContrastDisclosure).length;
  const brokenLinkPages = pageSummaries.filter((p) => p.brokenLinkCount > 0).length;

  const critical = allFindings.filter((f) => f.severity === 'critical').length;
  const high = allFindings.filter((f) => f.severity === 'high').length;
  const medium = allFindings.filter((f) => f.severity === 'medium').length;

  let score = 0;
  let grade = 'F';
  if (pageSummaries.length > 0) {
    const avg = Math.round(
      pageSummaries.reduce((acc, p) => acc + p.pageScore, 0) / pageSummaries.length
    );
    score = Math.max(0, Math.min(100, avg));
    grade = score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F';
  }

  return {
    batchName: redactSensitiveSnippets(String(src.batchName || 'RIA Marketing Compliance Batch')),
    auditedAt: options.auditedAt || src.auditedAt || new Date().toISOString(),
    firmProfile,
    firmProfileInfo: FIRM_PROFILES[firmProfile],
    regulatoryProfile,
    regulatoryProfileInfo: REGULATORY_REFERENCE_PROFILES[regulatoryProfile],
    score,
    grade,
    summary: {
      totalPages: pageSummaries.length,
      auditedPages,
      passingPages,
      failedFetches,
      generalPagesSkipped,
      missingCrsPages,
      prominenceIssuePages,
      hiddenDisclosurePages,
      brokenLinkPages,
      critical,
      high,
      medium,
      totalFindings: allFindings.length,
    },
    pages: pageSummaries,
    findings: allFindings,
    signals: Array.from(signalMap.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    ruleDbMeta: RIA_RULE_DB.meta,
  };
}
