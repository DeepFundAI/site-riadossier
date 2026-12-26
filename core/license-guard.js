/**
 * Pure offline license guard & capability resolver for RIADossier Local v1.0.1.
 * Zero network calls, zero DOM dependencies, 100% ASCII.
 * Format: RIAD-AGCY-XXXX-XXXX-CCCC (deterministic FNV-1a checksum).
 */

export const TIERS = Object.freeze({
  FREE: 'free',
  AGENCY_PREVIEW: 'agency_preview',
});

export const FREE_PAGE_CAP = 3;
export const FREE_FINDING_CAP = 6;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const KEY_SALT = 'RIADOSSIER-LOCAL-V1-SEC-17CFR275-206-4-1-2026';
const KEY_PATTERN = /^RIAD-AGCY-([A-Z0-9]{4})-([A-Z0-9]{4})-([A-Z0-9]{4})$/;

function fnv1a32(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function computeLicenseChecksum(seg1, seg2) {
  const payload = `${KEY_SALT}::RIAD-AGCY-${String(seg1).toUpperCase()}-${String(seg2).toUpperCase()}`;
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
  return `RIAD-AGCY-${s1}-${s2}-${computeLicenseChecksum(s1, s2)}`;
}

export const SAMPLE_OFFLINE_EVAL_KEY = generateDemoAgencyKey('DEMO', '2026');

export function validateLicenseKey(key) {
  const normalizedKey = String(key || '').trim().toUpperCase();
  if (!normalizedKey) {
    return { valid: false, normalizedKey: '', tier: TIERS.FREE, reason: 'Empty license key.' };
  }
  const match = KEY_PATTERN.exec(normalizedKey);
  if (!match) {
    return {
      valid: false,
      normalizedKey,
      tier: TIERS.FREE,
      reason: 'Invalid format. Expected RIAD-AGCY-XXXX-XXXX-CCCC.',
    };
  }
  const [, seg1, seg2, providedChecksum] = match;
  const expectedChecksum = computeLicenseChecksum(seg1, seg2);
  if (providedChecksum !== expectedChecksum) {
    return {
      valid: false,
      normalizedKey,
      tier: TIERS.FREE,
      reason: 'Checksum mismatch. Offline verification failed.',
    };
  }
  return {
    valid: true,
    normalizedKey,
    tier: TIERS.AGENCY_PREVIEW,
    reason: 'Valid offline Wealth Agency & CCO White-Label license key.',
  };
}

export function getTierCapabilities(state = {}) {
  const src = state && typeof state === 'object' ? state : {};
  const keyCheck = src.licenseKey ? validateLicenseKey(src.licenseKey) : { valid: false };
  const checkoutEnabled = Boolean(src.checkoutEnabled);
  const evalToggleActive = Boolean(src.offlineAgencyPreview) && !checkoutEnabled;
  const isAgency = keyCheck.valid || evalToggleActive;

  if (isAgency) {
    return Object.freeze({
      tier: TIERS.AGENCY_PREVIEW,
      watermarkPdf: false,
      maxPdfPages: Number.POSITIVE_INFINITY,
      maxPdfFindings: Number.POSITIVE_INFINITY,
      allowUnlimitedBatch: true,
      allowFullRegister: true,
      allowWhiteLabel: true,
      allowCsvExport: true,
      unlockedBy: keyCheck.valid ? 'offline_license_key' : 'offline_eval_toggle',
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
  });
}

export const validateOfflineLicenseKey = validateLicenseKey;
export const getEffectiveCapabilities = getTierCapabilities;
