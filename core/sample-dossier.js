/**
 * Built-in 5-page realistic US SEC-registered RIA sample batch snapshot
 * (https://oakridgewealth.example/) for RIADossier Local v1.0.1 offline demo & QA.
 * Covers all 12 deterministic rules (RIA-01..RIA-12) across pages 1-4 plus a
 * 100% compliant retail overview page (page 5) yielding zero false positives.
 * Pure ES Module (zero DOM, zero network, 100% ASCII).
 */

export function createSampleRiaSnapshot() {
  return {
    batchName: 'Oakridge Wealth Advisors -- SEC Marketing Rule & Form CRS Pre-Flight Sample',
    auditedAt: '2026-12-27T00:00:00.000Z',
    firmProfile: 'SEC_REGISTERED_RIA',
    regulatoryProfile: 'SEC_MARKETING_RULE_206_4_1',
    pages: [
      {
        pageId: 'oakridge-home',
        url: 'https://oakridgewealth.example/',
        title: 'Oakridge Wealth Advisors -- Retail Homepage',
        pageType: 'retail_home',
        headerFooterText: 'Oakridge Wealth Advisors | Wealth Planning | Client Portal | Form ADV Brochure',
        bodyText:
          'Oakridge Wealth Advisors delivers fiduciary portfolio management powered by Orion Advisor Tech and Charles Schwab Advisor Services. Our advisory methodology is Approved by the SEC for high-net-worth families seeking disciplined retirement planning. Effective 2021-05-04 and compliance date 2022-11-04 benchmarks apply to adviser advertising.',
        regulatoryLinks: [
          {
            kind: 'form_adv',
            label: 'Form ADV Part 2A Brochure',
            href: '#',
            location: 'footer',
          },
        ],
        testimonials: [],
        thirdPartyRatings: [],
        performanceRows: [],
        disclosures: [],
        scripts: [
          'https://cdn.fmgsuite.com/widgets/advisor-shell.js',
          'https://portal.orionadvisor.com/embed/client-login.js',
        ],
        fetchStatus: 200,
      },
      {
        pageId: 'oakridge-testimonials',
        url: 'https://oakridgewealth.example/testimonials-awards',
        title: 'Client Testimonials & Industry Recognition',
        pageType: 'testimonials_awards',
        headerFooterText: 'Form CRS Relationship Summary | Form ADV Part 2A | SEC IAPD',
        bodyText:
          'Read what our clients say about Oakridge Wealth Advisors and view our industry recognition from Barron\'s Top Advisors and Forbes SHOOK Research.',
        regulatoryLinks: [
          {
            kind: 'form_crs',
            label: 'Form CRS (Client Relationship Summary)',
            href: 'https://oakridgewealth.example/disclosures/form-crs.pdf',
            location: 'footer',
            fetchStatus: 200,
          },
          {
            kind: 'form_adv',
            label: 'Form ADV Part 2A Brochure',
            href: 'https://oakridgewealth.example/disclosures/form-adv-2a.pdf',
            location: 'footer',
            fetchStatus: 200,
          },
          {
            kind: 'iapd',
            label: 'SEC IAPD Public Disclosure',
            href: 'https://adviserinfo.sec.gov/firm/summary/999001',
            location: 'footer',
          },
        ],
        testimonials: [
          {
            id: 't-client-1',
            promoterType: 'testimonial',
            text: '"Oakridge transformed our retirement income plan and lowered our anxiety through volatile markets." -- Jordan M.',
            disclosureText: 'Shared with permission.',
            clientStatusDisclosed: false,
            compensationDisclosed: false,
            conflictsDisclosed: false,
          },
        ],
        thirdPartyRatings: [
          {
            id: 'r-barrons-forbes',
            provider: "Barron's / Forbes SHOOK Research",
            title: "Barron's Top 100 Independent Advisors & Forbes Best-in-State Wealth Advisors",
            text: 'Recognized nationally for advisory excellence.',
            disclosureText: 'Award logos displayed for informational purposes.',
            dateAndPeriodDisclosed: false,
            providerIdentityDisclosed: true,
            compensationDisclosed: false,
          },
        ],
        performanceRows: [],
        disclosures: [],
        scripts: ['https://cdn.wealthtender.com/badges/reviews.js'],
        fetchStatus: 200,
      },
      {
        pageId: 'oakridge-performance',
        url: 'https://oakridgewealth.example/strategies/core-equity',
        title: 'Core Equity Composite -- Strategy Performance',
        pageType: 'performance',
        headerFooterText: 'Form CRS | Form ADV Part 2A | SEC IAPD',
        bodyText:
          'Oakridge Core Equity Strategy delivered 14.8% Gross annualized return last quarter using Nitrogen Riskalyze and Envestnet Tamarac analytics. Our backtested model portfolio performance shows strong upside and guaranteed returns for long-term investors.',
        regulatoryLinks: [
          {
            kind: 'form_crs',
            label: 'Form CRS',
            href: 'https://oakridgewealth.example/disclosures/form-crs.pdf',
            location: 'header',
            fetchStatus: 200,
          },
          {
            kind: 'form_adv',
            label: 'Form ADV Part 2A',
            href: 'https://oakridgewealth.example/disclosures/form-adv-2a.pdf',
            location: 'footer',
            fetchStatus: 200,
          },
        ],
        testimonials: [],
        thirdPartyRatings: [],
        performanceRows: [
          {
            label: 'Core Equity Composite',
            period: 'Q4 2025 Trailing',
            grossReturn: '14.8%',
            netReturn: '12.9%',
            grossFontPx: 28,
            grossFontWeight: 700,
            grossContrastRatio: 12.6,
            netFontPx: 10,
            netFontWeight: 400,
            netContrastRatio: 2.6,
            samePeriod: true,
            isHypothetical: false,
          },
          {
            label: 'AI Tactical Backtested Model',
            period: '2020-2025 Simulated',
            grossReturn: '18.2%',
            netReturn: '16.7%',
            grossFontPx: 14,
            grossFontWeight: 600,
            grossContrastRatio: 9.5,
            netFontPx: 14,
            netFontWeight: 600,
            netContrastRatio: 9.5,
            samePeriod: true,
            isHypothetical: true,
            audienceRestricted: false,
            methodologyDisclosed: false,
          },
        ],
        prominence: {
          grossFontPx: 28,
          grossFontWeight: 700,
          grossContrastRatio: 12.6,
          netFontPx: 10,
          netFontWeight: 400,
          netContrastRatio: 2.6,
        },
        prescribedPeriodsPresent: false,
        pastPerformanceDisclaimerPresent: false,
        audienceRestricted: false,
        disclosures: [],
        scripts: [
          'https://cdn.nitrogenwealth.com/embed/risk-number.js',
          'https://cdn.tamaracinc.com/reporting/summary.js',
        ],
        fetchStatus: 200,
      },
      {
        pageId: 'oakridge-tax-staging',
        url: 'https://oakridgewealth.example/landing/tax-alpha',
        title: 'Tax-Alpha Direct Indexing -- Staging Landing',
        pageType: 'landing',
        headerFooterText: 'Form CRS | Form ADV Part 2A | SEC IAPD',
        bodyText:
          'Unlock superior tax-alpha and higher after-tax returns automatically with Holistiplan Tax Planning and RightCapital workflows built for executive compensation clients.',
        regulatoryLinks: [
          {
            kind: 'form_crs',
            label: 'Form CRS',
            href: 'https://oakridgewealth.example/disclosures/form-crs.pdf',
            location: 'footer',
            fetchStatus: 200,
          },
          {
            kind: 'form_adv',
            label: 'Form ADV Part 2A',
            href: 'https://oakridgewealth.example/disclosures/form-adv-2a.pdf',
            location: 'footer',
            fetchStatus: 200,
          },
        ],
        testimonials: [],
        thirdPartyRatings: [],
        performanceRows: [],
        disclosures: [
          {
            kind: 'compliance_disclosure',
            label: 'Tax-Alpha Limitation Footnote',
            text: 'Tax-loss harvesting outcomes vary by household bracket and market volatility.',
            isCollapsed: true,
            fontSizePx: 8.5,
            contrastRatio: 2.2,
            opacity: 0.7,
          },
        ],
        scripts: [
          'https://cdn.holistiplan.com/embed/tax-preview.js',
          'https://cdn.rightcapital.com/widgets/lead.js',
        ],
        fetchStatus: 200,
      },
      {
        pageId: 'oakridge-compliant',
        url: 'https://oakridgewealth.example/wealth-management',
        title: 'Private Wealth Management -- Compliant Retail Overview',
        pageType: 'retail_home',
        headerFooterText: 'Form CRS Relationship Summary | Form ADV Part 2A Brochure | SEC IAPD adviserinfo.sec.gov',
        bodyText:
          'Oakridge Wealth Advisors is an SEC-registered investment adviser. Registration with the SEC does not imply a certain level of skill or training and is not approved or endorsed by the SEC. Advisory portfolios are custodied at Fidelity Institutional and archived via SmartRIA and Global Relay. Past performance is not indicative of future results; investing involves risk including possible loss of principal, and returns are not guaranteed. Trailing 1-year, 5-year, and 10-year annualized composite results are presented net and gross of fees with equal prominence.',
        regulatoryLinks: [
          {
            kind: 'form_crs',
            label: 'Form CRS (Client Relationship Summary)',
            href: 'https://oakridgewealth.example/disclosures/form-crs.pdf',
            location: 'header',
            fetchStatus: 200,
          },
          {
            kind: 'form_adv',
            label: 'Form ADV Part 2A Brochure',
            href: 'https://oakridgewealth.example/disclosures/form-adv-2a.pdf',
            location: 'footer',
            fetchStatus: 200,
          },
          {
            kind: 'iapd',
            label: 'SEC IAPD (adviserinfo.sec.gov)',
            href: 'https://adviserinfo.sec.gov/firm/summary/999001',
            location: 'footer',
          },
        ],
        testimonials: [
          {
            id: 't-compliant-1',
            promoterType: 'testimonial',
            text: '"Oakridge helped us organize multi-generational estate cash flows clearly." -- Alex R.',
            disclosureText:
              'Alex R. is a current client of Oakridge Wealth Advisors. No cash or non-cash compensation was provided for this testimonial, and no material conflicts of interest exist.',
            clientStatusDisclosed: true,
            compensationDisclosed: true,
            conflictsDisclosed: true,
          },
        ],
        thirdPartyRatings: [
          {
            id: 'r-compliant-1',
            provider: 'Five Star Professional',
            title: 'Five Star Wealth Manager (2025)',
            text: 'Selected for the 2025 Five Star Wealth Manager list.',
            disclosureText:
              'Awarded Oct 15, 2025 by Five Star Professional based on evaluation period Jan 2024-Aug 2025. No fee was paid to be considered or selected; firm paid a standard licensing fee to use the badge.',
            dateAndPeriodDisclosed: true,
            providerIdentityDisclosed: true,
            compensationDisclosed: true,
          },
        ],
        performanceRows: [
          {
            label: 'Balanced Fiduciary Composite (1yr / 5yr / 10yr)',
            period: '1-Year, 5-Year, 10-Year Annualized as of Q4 2025',
            grossReturn: '9.4% / 8.1% / 7.8%',
            netReturn: '8.5% / 7.2% / 6.9%',
            grossFontPx: 14,
            grossFontWeight: 600,
            grossContrastRatio: 10.2,
            netFontPx: 14,
            netFontWeight: 600,
            netContrastRatio: 10.2,
            samePeriod: true,
            isHypothetical: false,
          },
        ],
        prominence: {
          grossFontPx: 14,
          grossFontWeight: 600,
          grossContrastRatio: 10.2,
          netFontPx: 14,
          netFontWeight: 600,
          netContrastRatio: 10.2,
        },
        prescribedPeriodsPresent: true,
        pastPerformanceDisclaimerPresent: true,
        audienceRestricted: false,
        disclosures: [
          {
            kind: 'compliance_disclosure',
            label: 'Visible Retail Risk & Fee Disclosure',
            text: 'Past performance is not indicative of future results. Investing involves risk of loss and advisory fees reduce net returns.',
            isHidden: false,
            isCollapsed: false,
            fontSizePx: 12,
            contrastRatio: 7.4,
            opacity: 1,
          },
        ],
        scripts: [
          'https://institutional.fidelity.com/scripts/custody-badge.js',
          'https://cdn.smart-ria.com/compliance/seal.js',
          'https://cdn.globalrelay.com/archive/tag.js',
        ],
        fetchStatus: 200,
      },
    ],
  };
}
