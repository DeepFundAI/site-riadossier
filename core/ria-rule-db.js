/**
 * Pure offline SEC Investment Adviser Marketing Rule (17 CFR 275.206(4)-1) &
 * Form CRS (17 CFR 275.204-5) Rule Catalog & RIA/WealthTech Signature Database
 * for RIADossier Local v1.0.2.
 * Zero DOM dependencies, zero network calls, 100% ASCII.
 */

export const PRODUCT_NAME = 'RIADossier Local';
export const PRODUCT_VERSION = '1.0.2';
export const DICTIONARY_UPDATED_AT = '2027-01-02';
export const COPYRIGHT_NOTICE =
  '\u00a9 2027 DeepFundAI \u00b7 Original Work. All Rights Reserved. Unauthorized mirroring, scraping, or redistribution is prohibited.';
export const PDF_COPYRIGHT_FOOTER =
  '\u00a9 2027 DeepFundAI - Original Work. All Rights Reserved. Unauthorized mirroring, scraping, or redistribution prohibited.';

export const NON_LEGAL_ADVICE_DISCLAIMER =
  'Technical DOM and disclosure-prominence pre-flight QA diagnostic for US SEC Marketing Rule (17 CFR 275.206(4)-1) and Form CRS (17 CFR 275.204-5) only -- NOT legal or CCO sign-off advice. Does not replace written compliance policies, supervisory review, or qualified securities counsel.';

export const STATUTORY_NOTICE = Object.freeze({
  secMarketingRule:
    '17 CFR 275.206(4)-1 (Investment Adviser Marketing Rule, effective 2021-05-04 / May 4, 2021; mandatory compliance date 2022-11-04 / Nov 4, 2022).',
  formCrsRule:
    '17 CFR 275.204-5(b)(3) (Delivery of Form CRS: post current Relationship Summary prominently on public website in an easily accessible location and format for retail investors).',
  formAdvRule:
    '17 CFR 275.204-3 (Form ADV Part 2A Brochure delivery and SEC IAPD adviserinfo.sec.gov verification practice).',
  scopeWarning: NON_LEGAL_ADVICE_DISCLAIMER,
});

export const FIRM_PROFILES = Object.freeze({
  SEC_REGISTERED_RIA: Object.freeze({
    id: 'SEC_REGISTERED_RIA',
    label: 'SEC-Registered Investment Adviser (RIA)',
    description: 'Federal SEC-registered RIA retail marketing pages, testimonials, third-party ratings, and performance disclosures.',
  }),
  DUAL_REGISTERED_BD_RIA: Object.freeze({
    id: 'DUAL_REGISTERED_BD_RIA',
    label: 'Dual-Registered RIA & Broker-Dealer',
    description: 'Hybrid advisory and brokerage web properties subject to SEC Marketing Rule, Form CRS, and FINRA BrokerCheck linkage.',
  }),
  STATE_REGISTERED_RIA: Object.freeze({
    id: 'STATE_REGISTERED_RIA',
    label: 'State-Registered RIA / Wealth Firm',
    description: 'State-registered advisory websites aligning to SEC Marketing Rule and Form ADV Part 2A disclosure hygiene.',
  }),
  HYBRID_WEALTH_PLATFORM: Object.freeze({
    id: 'HYBRID_WEALTH_PLATFORM',
    label: 'WealthTech / Multi-Advisor RIA Platform',
    description: 'Multi-advisor web templates, staging pages, and model-portfolio landing funnels.',
  }),
});

export const REGULATORY_REFERENCE_PROFILES = Object.freeze({
  SEC_MARKETING_RULE_206_4_1: Object.freeze({
    code: 'SEC_MARKETING_RULE_206_4_1',
    label: 'SEC Marketing Rule (17 CFR 275.206(4)-1)',
    effectiveDate: '2022-11-04',
    anchorRef: 'Effective 2021-05-04; Compliance 2022-11-04',
    note: 'Governs general prohibitions (a), testimonials/endorsements (b)(1), third-party ratings (c), and gross/net/hypothetical performance (d).',
  }),
  SEC_FORM_CRS_204_5: Object.freeze({
    code: 'SEC_FORM_CRS_204_5',
    label: 'SEC Form CRS Delivery (17 CFR 275.204-5)',
    effectiveDate: '2020-06-30',
    anchorRef: '17 CFR 275.204-5(b)(3)',
    note: 'Requires retail-facing RIAs to post the current Form CRS prominently on their public website in a format easily accessible to retail investors.',
  }),
  SEC_FORM_ADV_204_3: Object.freeze({
    code: 'SEC_FORM_ADV_204_3',
    label: 'Form ADV Part 2A & SEC IAPD (17 CFR 275.204-3)',
    effectiveDate: '2010-10-12',
    anchorRef: '17 CFR 275.204-3 / adviserinfo.sec.gov',
    note: 'Public Brochure availability and SEC Investment Adviser Public Disclosure (IAPD) reference support retail verification.',
  }),
  SEC_MARKETING_FAQ: Object.freeze({
    code: 'SEC_MARKETING_FAQ',
    label: 'SEC Marketing Rule Staff FAQ',
    effectiveDate: '2023-01-11',
    anchorRef: 'Gross/Net Extraction & Equal Prominence',
    note: 'Clarifies equal-prominence Net performance requirements for extracted, single-investment, and model-fee presentations.',
  }),
  FINRA_RULE_2210_DUAL_HAT: Object.freeze({
    code: 'FINRA_RULE_2210_DUAL_HAT',
    label: 'FINRA Rule 2210 & BrokerCheck (Dual-Hatted)',
    effectiveDate: '2016-06-06',
    anchorRef: 'FINRA Rule 2210 / Rule 2210(d)(8)',
    note: 'Dual-registered broker-dealer / RIA websites must also verify BrokerCheck links and fair-and-balanced retail communications.',
  }),
  STATE_NASAA_RIA_NOTE: Object.freeze({
    code: 'STATE_NASAA_RIA_NOTE',
    label: 'State RIA / NASAA Model Rule Note',
    effectiveDate: '2022-11-04',
    anchorRef: 'Verify State Securities Regulator Rules',
    note: 'State-registered RIAs may face stricter testimonial or solicitation restrictions than federal SEC Marketing Rule; confirm with counsel.',
  }),
});

export const RULE_CATALOG = Object.freeze([
  Object.freeze({
    code: 'RIA-01',
    id: 'MISSING_FORM_CRS_PROMINENT_LINK',
    severity: 'critical',
    category: 'Form CRS & Retail Disclosure',
    title: 'Missing Prominent Form CRS / Relationship Summary Link',
    statutoryAnchor: '17 CFR 275.204-5(b)(3)',
    remediation:
      'Add a clearly labeled, working Form CRS (Client Relationship Summary) link in the primary header or persistent footer of all retail-facing landing pages.',
  }),
  Object.freeze({
    code: 'RIA-02',
    id: 'MISSING_IAPD_OR_FORM_ADV_DISCLOSURE',
    severity: 'high',
    category: 'Form ADV & IAPD Verification',
    title: 'Missing Form ADV Part 2A Brochure or SEC IAPD Reference',
    statutoryAnchor: '17 CFR 275.204-3 / SEC IAPD',
    remediation:
      'Provide a working link to the current Form ADV Part 2A Brochure and/or SEC IAPD (adviserinfo.sec.gov) / FINRA BrokerCheck in the persistent site footer.',
  }),
  Object.freeze({
    code: 'RIA-03',
    id: 'TESTIMONIAL_OR_ENDORSEMENT_MISSING_DISCLOSURES',
    severity: 'critical',
    category: 'Testimonials & Endorsements',
    title: 'Testimonial or Endorsement Missing Mandatory 3-Part Disclosures',
    statutoryAnchor: '17 CFR 275.206(4)-1(b)(1)',
    remediation:
      'Clearly and prominently disclose alongside each testimonial/endorsement: (i) current client/investor status, (ii) cash/non-cash compensation, and (iii) material conflicts of interest.',
  }),
  Object.freeze({
    code: 'RIA-04',
    id: 'THIRD_PARTY_RATING_MISSING_DISCLOSURES',
    severity: 'critical',
    category: 'Third-Party Ratings',
    title: 'Third-Party Rating or Award Missing Mandatory Disclosures',
    statutoryAnchor: '17 CFR 275.206(4)-1(c)',
    remediation:
      'Disclose clearly and prominently beside each rating/award: (i) date given and evaluation period, (ii) identity of the rating creator/tabulator, and (iii) any compensation paid to obtain or use the rating.',
  }),
  Object.freeze({
    code: 'RIA-05',
    id: 'GROSS_PERFORMANCE_WITHOUT_EQUAL_PROMINENCE_NET',
    severity: 'critical',
    category: 'Performance Presentation',
    title: 'Gross Performance Missing Equal-Prominence Net Performance',
    statutoryAnchor: '17 CFR 275.206(4)-1(d)(1)',
    remediation:
      'Present Net-of-fees performance alongside Gross performance over the identical time period and methodology with at least equal font size, weight, and visual contrast.',
  }),
  Object.freeze({
    code: 'RIA-06',
    id: 'PERFORMANCE_MISSING_PRESCRIBED_PERIODS_OR_DISCLAIMER',
    severity: 'high',
    category: 'Performance Presentation',
    title: 'Performance Missing 1/5/10-Year Periods or Risk Disclaimer',
    statutoryAnchor: '17 CFR 275.206(4)-1(d)(2) / 275.206(4)-1(a)',
    remediation:
      'Include prescribed 1-, 5-, and 10-year annualized performance periods (or since inception if shorter) and a clear past-performance / investment-risk disclaimer.',
  }),
  Object.freeze({
    code: 'RIA-07',
    id: 'HYPOTHETICAL_OR_BACKTESTED_PERFORMANCE_PUBLIC_RISK',
    severity: 'critical',
    category: 'Hypothetical Performance',
    title: 'Public Hypothetical or Backtested Performance Risk',
    statutoryAnchor: '17 CFR 275.206(4)-1(d)(6)',
    remediation:
      'Restrict hypothetical, model, or backtested performance to qualified/intended audiences under written policies and provide full criteria, assumptions, and risk limitations.',
  }),
  Object.freeze({
    code: 'RIA-08',
    id: 'IMPROPER_SEC_APPROVAL_OR_REGISTRATION_IMPLICATION',
    severity: 'critical',
    category: 'General Prohibitions',
    title: 'Improper SEC Approval, Endorsement, or Skill Implication',
    statutoryAnchor: '17 CFR 275.206(4)-1(a)(1) / 275.206(4)-1(d)(3)',
    remediation:
      'Remove any phrasing stating or implying SEC approval, endorsement, certification, or review of returns; clarify that SEC registration does not imply a certain level of skill or training.',
  }),
  Object.freeze({
    code: 'RIA-09',
    id: 'PROMISSORY_OR_UNSUBSTANTIATED_PERFORMANCE_CLAIM',
    severity: 'high',
    category: 'General Prohibitions',
    title: 'Promissory or Unsubstantiated Performance Claim',
    statutoryAnchor: '17 CFR 275.206(4)-1(a)(1)-(2)',
    remediation:
      'Remove promissory phrases such as "guaranteed returns", "risk-free investing", or "outperform every year" and maintain substantiation records for all material factual statements.',
  }),
  Object.freeze({
    code: 'RIA-10',
    id: 'UNBALANCED_BENEFIT_WITHOUT_RISK_DISCLOSURE',
    severity: 'high',
    category: 'Fair & Balanced Standard',
    title: 'Unbalanced Benefit Claim Without Fair-and-Balanced Risk Disclosure',
    statutoryAnchor: '17 CFR 275.206(4)-1(a)(4)',
    remediation:
      'Pair prominent alpha, upside, or tax-savings benefit claims with fair-and-balanced disclosures of investment risk, potential loss of principal, and advisory fee impact.',
  }),
  Object.freeze({
    code: 'RIA-11',
    id: 'HIDDEN_OR_LOW_CONTRAST_COMPLIANCE_DISCLOSURE',
    severity: 'high',
    category: 'Disclosure Prominence',
    title: 'Hidden, Collapsed, Tiny, or Low-Contrast Compliance Disclosure',
    statutoryAnchor: '17 CFR 275.206(4)-1(b)-(c) / WCAG 2.1',
    remediation:
      'Render regulatory disclosures visibly (no display:none, opacity < 0.25, or collapsed <details> hiding required terms) at >= 10px font size and >= 3.0:1 contrast ratio.',
  }),
  Object.freeze({
    code: 'RIA-12',
    id: 'BROKEN_REGULATORY_DISCLOSURE_LINK',
    severity: 'high',
    category: 'Technical Disclosure QA',
    title: 'Broken or Placeholder Regulatory Disclosure Link',
    statutoryAnchor: '17 CFR 275.204-5(b)(3) / Technical QA',
    remediation:
      'Replace placeholder (#, javascript:, empty) or HTTP 4xx/5xx Form CRS, Form ADV, IAPD, and compliance disclosure links with verified live targets.',
  }),
]);

export const RIA_SIGNATURES = Object.freeze([
  // WealthTech CMS & Advisor Marketing Platforms (14)
  { id: 'cms_fmg_suite', name: 'FMG Suite', category: 'Advisor CMS & Marketing', patterns: ['fmgsuite.com', 'fmgsuitecdn.com', 'fmg suite', 'fmg-widget'] },
  { id: 'cms_twenty_over_ten', name: 'Twenty Over Ten', category: 'Advisor CMS & Marketing', patterns: ['twentyoverten.com', 'twenty over ten', 'leadpilot.io'] },
  { id: 'cms_snappy_kraken', name: 'Snappy Kraken', category: 'Advisor CMS & Marketing', patterns: ['snappykraken.com', 'snappy kraken'] },
  { id: 'cms_advisor_websites', name: 'Advisor Websites', category: 'Advisor CMS & Marketing', patterns: ['advisorwebsites.com', 'advisor websites'] },
  { id: 'cms_broadridge', name: 'Broadridge Advisor Solutions', category: 'Advisor CMS & Marketing', patterns: ['broadridge.com', 'broadridge advisor', 'forefield'] },
  { id: 'cms_hearsay', name: 'Hearsay Systems', category: 'Advisor CMS & Marketing', patterns: ['hearsaysystems.com', 'hearsay social', 'hearsay sites'] },
  { id: 'cms_advisorstream', name: 'AdvisorStream', category: 'Advisor CMS & Marketing', patterns: ['advisorstream.com', 'advisorstream'] },
  { id: 'cms_brightscope', name: 'BrightScope / ISS', category: 'Advisor CMS & Marketing', patterns: ['brightscope.com', 'brightscope'] },
  { id: 'cms_smartasset', name: 'SmartAsset SmartAdvisor', category: 'Advisor CMS & Marketing', patterns: ['smartasset.com', 'smartadvisor'] },
  { id: 'cms_zoefin', name: 'Zoe Financial', category: 'Advisor CMS & Marketing', patterns: ['zoefin.com', 'zoe financial'] },
  { id: 'cms_wiseradvisor', name: 'WiserAdvisor', category: 'Advisor CMS & Marketing', patterns: ['wiseradvisor.com', 'wiseradvisor'] },
  { id: 'cms_indigo_marketing', name: 'Indigo Marketing Agency', category: 'Advisor CMS & Marketing', patterns: ['indigomarketingagency.com', 'indigo marketing'] },
  { id: 'cms_advisor_launchpad', name: 'Advisor Launchpad', category: 'Advisor CMS & Marketing', patterns: ['advisorlaunchpad', 'advisor launchpad'] },
  { id: 'cms_wealthtender', name: 'Wealthtender Reviews', category: 'Advisor CMS & Marketing', patterns: ['wealthtender.com', 'wealthtender'] },

  // Portfolio Reporting, Analytics & Risk Tools (14)
  { id: 'port_nitrogen', name: 'Nitrogen (Riskalyze)', category: 'Portfolio & Risk Analytics', patterns: ['nitrogenwealth.com', 'riskalyze.com', 'riskalyze', 'risk number', 'nitrogen wealth'] },
  { id: 'port_orion', name: 'Orion Advisor Tech', category: 'Portfolio & Risk Analytics', patterns: ['orionadvisor.com', 'orion.com', 'orion advisor', 'orion eclipse'] },
  { id: 'port_envestnet_tamarac', name: 'Envestnet | Tamarac', category: 'Portfolio & Risk Analytics', patterns: ['envestnet.com', 'tamaracinc.com', 'tamarac', 'envestnet'] },
  { id: 'port_black_diamond', name: 'SS&C Black Diamond', category: 'Portfolio & Risk Analytics', patterns: ['blackdiamondwealthplatform', 'advent.com', 'black diamond wealth'] },
  { id: 'port_addepar', name: 'Addepar', category: 'Portfolio & Risk Analytics', patterns: ['addepar.com', 'addepar'] },
  { id: 'port_ycharts', name: 'YCharts', category: 'Portfolio & Risk Analytics', patterns: ['ycharts.com', 'ycharts'] },
  { id: 'port_morningstar', name: 'Morningstar Advisor / Direct', category: 'Portfolio & Risk Analytics', patterns: ['morningstar.com', 'morningstar direct', 'morningstar advisor'] },
  { id: 'port_kwanti', name: 'Kwanti Portfolio Analytics', category: 'Portfolio & Risk Analytics', patterns: ['kwanti.com', 'kwanti'] },
  { id: 'port_factset', name: 'FactSet Wealth', category: 'Portfolio & Risk Analytics', patterns: ['factset.com', 'factset'] },
  { id: 'port_hiddenlevers', name: 'HiddenLevers', category: 'Portfolio & Risk Analytics', patterns: ['hiddenlevers.com', 'hiddenlevers'] },
  { id: 'port_portfoliocenter', name: 'Schwab PortfolioCenter', category: 'Portfolio & Risk Analytics', patterns: ['portfoliocenter', 'portfolio center'] },
  { id: 'port_sei', name: 'SEI Wealth Platform', category: 'Portfolio & Risk Analytics', patterns: ['seic.com', 'sei wealth'] },
  { id: 'port_myvest', name: 'MyVest', category: 'Portfolio & Risk Analytics', patterns: ['myvest.com', 'myvest'] },
  { id: 'port_bloomberg', name: 'Bloomberg Portfolio / Terminal', category: 'Portfolio & Risk Analytics', patterns: ['bloomberg.com', 'bloomberg portfolio'] },

  // Financial Planning, Tax & CRM Stack (10)
  { id: 'plan_emoney', name: 'eMoney Advisor', category: 'Financial Planning & CRM', patterns: ['emoneyadvisor.com', 'emoney advisor', 'emoney'] },
  { id: 'plan_rightcapital', name: 'RightCapital', category: 'Financial Planning & CRM', patterns: ['rightcapital.com', 'rightcapital'] },
  { id: 'plan_moneyguidepro', name: 'MoneyGuidePro', category: 'Financial Planning & CRM', patterns: ['moneyguidepro.com', 'moneyguidepro'] },
  { id: 'plan_holistiplan', name: 'Holistiplan Tax Planning', category: 'Financial Planning & CRM', patterns: ['holistiplan.com', 'holistiplan'] },
  { id: 'plan_fp_alpha', name: 'FP Alpha', category: 'Financial Planning & CRM', patterns: ['fpalpha.com', 'fp alpha'] },
  { id: 'plan_asset_map', name: 'Asset-Map', category: 'Financial Planning & CRM', patterns: ['asset-map.com', 'asset-map'] },
  { id: 'plan_income_lab', name: 'Income Lab', category: 'Financial Planning & CRM', patterns: ['incomelaboratory.com', 'income lab'] },
  { id: 'plan_vanilla', name: 'Vanilla Estate Planning', category: 'Financial Planning & CRM', patterns: ['justvanilla.com', 'vanilla estate'] },
  { id: 'crm_redtail', name: 'Redtail CRM', category: 'Financial Planning & CRM', patterns: ['redtailtechnology.com', 'redtail crm'] },
  { id: 'crm_wealthbox', name: 'Wealthbox CRM', category: 'Financial Planning & CRM', patterns: ['wealthbox.com', 'wealthbox'] },

  // RIA Custodians & Clearing Platforms (8)
  { id: 'cust_altruist', name: 'Altruist Custodian', category: 'RIA Custodian & Clearing', patterns: ['altruist.com', 'altruist'] },
  { id: 'cust_schwab', name: 'Charles Schwab Advisor Services', category: 'RIA Custodian & Clearing', patterns: ['schwaballiance.com', 'schwab.com', 'schwab advisor services', 'charles schwab'] },
  { id: 'cust_fidelity', name: 'Fidelity Institutional', category: 'RIA Custodian & Clearing', patterns: ['fidelity.com', 'institutional.fidelity.com', 'fidelity institutional', 'national financial services'] },
  { id: 'cust_pershing', name: 'BNY Pershing', category: 'RIA Custodian & Clearing', patterns: ['pershing.com', 'netxinvestor', 'bny pershing', 'pershing advisor solutions'] },
  { id: 'cust_apex', name: 'Apex Clearing / Fintech', category: 'RIA Custodian & Clearing', patterns: ['apexclearing.com', 'apex fintech', 'apex clearing'] },
  { id: 'cust_ibkr', name: 'Interactive Brokers RIA', category: 'RIA Custodian & Clearing', patterns: ['interactivebrokers.com', 'ibkr', 'interactive brokers'] },
  { id: 'cust_lpl', name: 'LPL Financial', category: 'RIA Custodian & Clearing', patterns: ['lpl.com', 'lpl financial'] },
  { id: 'cust_raymond_james', name: 'Raymond James RIA Custody', category: 'RIA Custodian & Clearing', patterns: ['raymondjames.com', 'raymond james'] },

  // Compliance Archiving & Supervision Tools (6)
  { id: 'comp_smartria', name: 'SmartRIA', category: 'Compliance & Archiving', patterns: ['smart-ria.com', 'smartria'] },
  { id: 'comp_comply_riab', name: 'COMPLY / RIA in a Box', category: 'Compliance & Archiving', patterns: ['riainabox.com', 'comply.com', 'ria in a box', 'myriacompliance'] },
  { id: 'comp_global_relay', name: 'Global Relay Archive', category: 'Compliance & Archiving', patterns: ['globalrelay.com', 'global relay'] },
  { id: 'comp_smarsh', name: 'Smarsh Compliance Archive', category: 'Compliance & Archiving', patterns: ['smarsh.com', 'smarsh'] },
  { id: 'comp_mycomplianceoffice', name: 'MyComplianceOffice', category: 'Compliance & Archiving', patterns: ['mycomplianceoffice.com', 'mycomplianceoffice'] },
  { id: 'comp_investorcom', name: 'InvestorCOM / RegEd', category: 'Compliance & Archiving', patterns: ['investorcom.com', 'reged.com', 'investorcom'] },

  // Third-Party Advisor Rating & Award Publications (8)
  { id: 'rate_barrons', name: "Barron's Top Advisors", category: 'Third-Party Rating Provider', patterns: ['barrons.com', "barron's", 'barrons top'] },
  { id: 'rate_forbes_shook', name: 'Forbes / SHOOK Research', category: 'Third-Party Rating Provider', patterns: ['shookresearch.com', 'forbes shook', 'forbes best-in-state', 'forbes top wealth', 'shook research'] },
  { id: 'rate_five_star', name: 'Five Star Wealth Manager', category: 'Third-Party Rating Provider', patterns: ['fivestarprofessional.com', 'five star wealth manager', 'five star professional'] },
  { id: 'rate_citywire', name: 'Citywire RIA', category: 'Third-Party Rating Provider', patterns: ['citywire.com', 'citywire ria', 'citywire'] },
  { id: 'rate_investmentnews', name: 'InvestmentNews Awards', category: 'Third-Party Rating Provider', patterns: ['investmentnews.com', 'investmentnews'] },
  { id: 'rate_fa_magazine', name: 'Financial Advisor (FA) Magazine', category: 'Third-Party Rating Provider', patterns: ['fa-mag.com', 'fa magazine', 'financial advisor magazine'] },
  { id: 'rate_ft300', name: 'Financial Times FT 300', category: 'Third-Party Rating Provider', patterns: ['ft 300', 'financial times top 300', 'ft300'] },
  { id: 'rate_usatoday_ria', name: 'USA Today Best Financial Advisory Firms', category: 'Third-Party Rating Provider', patterns: ['best financial advisory firms', 'statista financial advisory'] },
]);

export const RIA_RULE_DB = Object.freeze({
  meta: Object.freeze({
    product: PRODUCT_NAME,
    version: PRODUCT_VERSION,
    dictionaryUpdatedAt: DICTIONARY_UPDATED_AT,
    ruleCount: RULE_CATALOG.length,
    signatureCount: RIA_SIGNATURES.length,
  }),
  rules: RULE_CATALOG,
  signatures: RIA_SIGNATURES,
  firmProfiles: FIRM_PROFILES,
  regulatoryReferenceProfiles: REGULATORY_REFERENCE_PROFILES,
  statutoryNotice: STATUTORY_NOTICE,
});

export function normalizeHostname(urlStr) {
  try {
    return new URL(String(urlStr || '')).hostname.toLowerCase();
  } catch {
    return '';
  }
}

export function matchRiaSignatures(page) {
  if (!page || typeof page !== 'object') return [];
  const haystackParts = [
    String(page.url || ''),
    String(page.title || ''),
    String(page.bodyText || ''),
    ...(Array.isArray(page.scripts) ? page.scripts.map((s) => String(s || '')) : []),
    ...(Array.isArray(page.regulatoryLinks)
      ? page.regulatoryLinks.map((l) => `${l?.label || ''} ${l?.href || ''}`)
      : []),
    ...(Array.isArray(page.thirdPartyRatings)
      ? page.thirdPartyRatings.map((r) => `${r?.provider || ''} ${r?.title || ''} ${r?.text || ''}`)
      : []),
  ];
  const haystack = haystackParts.join(' ').toLowerCase();
  const matched = [];
  for (const sig of RIA_SIGNATURES) {
    if (sig.patterns.some((pat) => haystack.includes(pat))) {
      matched.push({ id: sig.id, name: sig.name, category: sig.category });
    }
  }
  return matched;
}
