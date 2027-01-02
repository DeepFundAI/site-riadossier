/**
 * Pure offline license guard & 3-tier capability resolver for RIADossier Local v1.0.2.
 * Zero network calls, zero DOM dependencies, 100% ASCII.
 *
 * Production Commercial Mode (checkoutEnabled === true):
 *   - Accepts ONLY cryptographically verified ECDSA P-256 V1.<payload>.<sig> tokens (app === "ria").
 *   - Automatically rejects legacy plaintext-salt FNV-1a keys and disables preview toggles.
 * Pre-Launch Evaluation Mode (checkoutEnabled === false):
 *   - Accepts ECDSA P-256 tokens (highest priority), plus legacy FNV-1a eval keys and preview toggles.
 */
import { mapOfflineTierToCapabilityTier } from './offline-license.js';

export const TIERS = Object.freeze({
  FREE: 'free',
  SOLO: 'solo',
  AGENCY_PREVIEW: 'agency_preview',
});

export const FREE_PAGE_CAP = 3;
export const FREE_FINDING_CAP = 6;

export const COMMERCIAL_FLAGS = Object.freeze({
  salesEnabled: false,
  checkoutEnabled: false,
  storeSubmitted: false,
});

export const PRICING_TIERS = Object.freeze({
  free: Object.freeze({
    id: 'free',
    priceUsd: 0,
    label: 'Free Preview (first 3 audited RIA pages, watermarked PDF, CSV locked)',
  }),
  solo: Object.freeze({
    id: 'solo',
    priceUsd: 39,
    label: 'Solo Advisor & CCO ($39 one-time, unlimited RIA pages, clean unwatermarked PDF & CSV)',
  }),
  agency: Object.freeze({
    id: 'agency_preview',
    priceUsd: 69,
    label: 'Wealth Agency & CCO White-Label ($69 one-time, custom branding/logo, unlimited batches)',
  }),
});

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const KEY_SALT = 'RIADOSSIER-LOCAL-V1-SEC-17CFR275-206-4-1-2026';
const KEY_PATTERN = /^RIAD-(SOLO|AGCY)-([A-Z0-9]{4})-([A-Z0-9]{4})-([A-Z0-9]{4})$/;

function fnv1a32(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function computeLicenseChecksum(arg1, arg2, arg3) {
  const hasPrefix = arg3 !== undefined;
  const plan = hasPrefix ? String(arg1 || 'AGCY').toUpperCase() : 'AGCY';
  const seg1 = String(hasPrefix ? arg2 : arg1).toUpperCase();
  const seg2 = String(hasPrefix ? arg3 : arg2).toUpperCase();
  const payload = `${KEY_SALT}::RIAD-${plan}-${seg1}-${seg2}`;
  const h1 = fnv1a32(payload);
  const h2 = fnv1a32(`${payload}::${h1.toString(16)}`);
  return [
    ALPHABET[(h1 >>> 0) & 31],
    ALPHABET[(h1 >>> 10) & 31],
    ALPHABET[(h2 >>> 5) & 31],
    ALPHABET[(h2 >>> 15) & 31],
  ].join('');
}

export function generateDemoAgencyKey(seg1 = 'DEMO', seg2 = '2026') {
  const s1 = String(seg1).toUpperCase();
  const s2 = String(seg2).toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(s1) || !/^[A-Z0-9]{4}$/.test(s2)) {
    throw new Error('License key segments must each be 4 uppercase alphanumeric characters.');
  }
  return `RIAD-AGCY-${s1}-${s2}-${computeLicenseChecksum('AGCY', s1, s2)}`;
}

export function generateDemoSoloKey(seg1 = 'DEMO', seg2 = '2027') {
  const s1 = String(seg1).toUpperCase();
  const s2 = String(seg2).toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(s1) || !/^[A-Z0-9]{4}$/.test(s2)) {
    throw new Error('License key segments must each be 4 uppercase alphanumeric characters.');
  }
  return `RIAD-SOLO-${s1}-${s2}-${computeLicenseChecksum('SOLO', s1, s2)}`;
}

export const SAMPLE_OFFLINE_EVAL_KEY = generateDemoAgencyKey('DEMO', '2026');
export const SAMPLE_SOLO_EVAL_KEY = generateDemoSoloKey('DEMO', '2027');

export function validateLicenseKey(key, opts = {}) {
  const normalizedKey = String(key || '').trim().toUpperCase();
  if (!normalizedKey) {
    return { valid: false, normalizedKey: '', tier: TIERS.FREE, reason: 'Empty license key.' };
  }
  if (opts && opts.checkoutEnabled === true) {
    return {
      valid: false,
      normalizedKey,
      tier: TIERS.FREE,
      reason: 'Legacy FNV-1a evaluation keys are disabled when checkoutEnabled is true. Use a signed V1 ECDSA P-256 offline license token.',
    };
  }
  const match = KEY_PATTERN.exec(normalizedKey);
  if (!match) {
    return {
      valid: false,
      normalizedKey,
      tier: TIERS.FREE,
      reason: 'Invalid format. Expected V1.<payload>.<sig> or pre-launch RIAD-SOLO/AGCY-XXXX-XXXX-CCCC.',
    };
  }
  const [, planCode, seg1, seg2, providedChecksum] = match;
  const expectedChecksum = computeLicenseChecksum(planCode, seg1, seg2);
  if (providedChecksum !== expectedChecksum) {
    return {
      valid: false,
      normalizedKey,
      tier: TIERS.FREE,
      reason: 'Checksum mismatch. Offline verification failed.',
    };
  }
  const tier = planCode === 'AGCY' ? TIERS.AGENCY_PREVIEW : TIERS.SOLO;
  return {
    valid: true,
    normalizedKey,
    tier,
    reason:
      tier === TIERS.AGENCY_PREVIEW
        ? 'Valid pre-launch Wealth Agency & CCO White-Label evaluation key.'
        : 'Valid pre-launch Solo Advisor & CCO evaluation key.',
  };
}

function buildTierCaps(tier, unlockedBy, ord = '') {
  if (tier === TIERS.AGENCY_PREVIEW) {
    return Object.freeze({
      tier: TIERS.AGENCY_PREVIEW,
      watermarkPdf: false,
      maxPdfPages: Number.POSITIVE_INFINITY,
      maxPdfFindings: Number.POSITIVE_INFINITY,
      allowUnlimitedBatch: true,
      allowFullRegister: true,
      allowWhiteLabel: true,
      allowCsvExport: true,
      unlockedBy,
      licenseOrd: ord,
    });
  }
  if (tier === TIERS.SOLO) {
    return Object.freeze({
      tier: TIERS.SOLO,
      watermarkPdf: false,
      maxPdfPages: Number.POSITIVE_INFINITY,
      maxPdfFindings: Number.POSITIVE_INFINITY,
      allowUnlimitedBatch: true,
      allowFullRegister: true,
      allowWhiteLabel: false,
      allowCsvExport: true,
      unlockedBy,
      licenseOrd: ord,
    });
  }
  return Object.freeze({
    tier: TIERS.FREE,
    watermarkPdf: true,
    maxPdfPages: FREE_PAGE_CAP,
    maxPdfFindings: FREE_FINDING_CAP,
    allowUnlimitedBatch: false,
    allowFullRegister: false,
    allowWhiteLabel: false,
    allowCsvExport: false,
    unlockedBy: 'free_default',
    licenseOrd: '',
  });
}

export function getTierCapabilities(state = {}) {
  const src = state && typeof state === 'object' ? state : {};
  const checkoutEnabled = Boolean(src.checkoutEnabled);

  const vLic = src.verifiedLicense;
  if (vLic && (vLic.ok === true || vLic.active === true) && vLic.payload && vLic.payload.app === 'ria') {
    const mappedTier = mapOfflineTierToCapabilityTier(vLic.payload.tier);
    if (mappedTier === TIERS.AGENCY_PREVIEW || mappedTier === TIERS.SOLO) {
      return buildTierCaps(
        mappedTier,
        mappedTier === TIERS.AGENCY_PREVIEW ? 'ecdsa_p256_agency' : 'ecdsa_p256_solo',
        String(vLic.payload.ord || '')
      );
    }
  }

  if (checkoutEnabled) {
    return buildTierCaps(TIERS.FREE, 'free_default');
  }

  const keyCheck = src.licenseKey ? validateLicenseKey(src.licenseKey, { checkoutEnabled: false }) : { valid: false, tier: TIERS.FREE };
  if (keyCheck.valid && keyCheck.tier === TIERS.AGENCY_PREVIEW) {
    return buildTierCaps(TIERS.AGENCY_PREVIEW, 'offline_agency_key');
  }
  if (keyCheck.valid && keyCheck.tier === TIERS.SOLO) {
    return buildTierCaps(TIERS.SOLO, 'offline_solo_key');
  }
  if (Boolean(src.offlineAgencyPreview)) {
    return buildTierCaps(TIERS.AGENCY_PREVIEW, 'offline_eval_toggle');
  }
  if (Boolean(src.offlineSoloPreview)) {
    return buildTierCaps(TIERS.SOLO, 'offline_solo_eval_toggle');
  }
  return buildTierCaps(TIERS.FREE, 'free_default');
}

export const validateOfflineLicenseKey = validateLicenseKey;
export const getEffectiveCapabilities = getTierCapabilities;
