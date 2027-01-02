/**
 * Pure 100% offline ECDSA P-256 (SHA-256) license verification core for RIADossier Local v1.0.2.
 * Token format strictly isomorphic to DeepFundAI Offline License Issuer:
 *   V1.<base64url(canonicalJsonPayload)>.<base64url(64ByteRawEcdsaSig)>
 * Payload: { v: 1, app: "ria", tier: "solo" | "agency", ord, iat, exp, kid }
 * Zero network calls, zero PII storage, zero external dependencies, 100% ASCII.
 */

const enc = new TextEncoder();
const dec = new TextDecoder();
const B64URL_RE = /^[A-Za-z0-9_-]+$/;
const ECDSA_KEY_PARAMS = { name: 'ECDSA', namedCurve: 'P-256' };
const ECDSA_VERIFY_PARAMS = { name: 'ECDSA', hash: 'SHA-256' };

export const OFFLINE_LICENSE_CONFIG = Object.freeze({
  appId: 'ria',
  allowedTiers: Object.freeze(['solo', 'agency']),
  activationPortalUrl: 'https://activate.deepfundai.com/?app=ria',
  storageKey: 'riadossier_offline_license_v1',
  publicKeyJwk: null,
});

export function base64UrlDecode(str) {
  if (typeof str !== 'string' || !str || !B64URL_RE.test(str)) {
    throw new Error('invalid_base64url');
  }
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const binary = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function mapOfflineTierToCapabilityTier(rawTier) {
  const t = String(rawTier || '').trim().toLowerCase();
  if (t === 'agency' || t === 'agency_preview') return 'agency_preview';
  if (t === 'solo') return 'solo';
  return 'free';
}

export function parseOfflineLicenseToken(token) {
  if (typeof token !== 'string') return { ok: false, reason: 'invalid_format' };
  const trimmed = token.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3 || parts[0] !== 'V1') {
    return { ok: false, reason: 'invalid_format' };
  }
  if (!B64URL_RE.test(parts[1]) || !B64URL_RE.test(parts[2])) {
    return { ok: false, reason: 'invalid_encoding' };
  }
  try {
    const payloadBytes = base64UrlDecode(parts[1]);
    const sigBytes = base64UrlDecode(parts[2]);
    if (sigBytes.byteLength !== 64) return { ok: false, reason: 'invalid_signature_length' };
    const payload = JSON.parse(dec.decode(payloadBytes));
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { ok: false, reason: 'invalid_payload' };
    }
    if (payload.v !== 1 || !payload.app || !payload.tier || !payload.ord) {
      return { ok: false, reason: 'invalid_payload_fields' };
    }
    return { ok: true, payload, signingInput: `V1.${parts[1]}`, sigBytes, raw: trimmed };
  } catch {
    return { ok: false, reason: 'malformed_token' };
  }
}

export async function verifyOfflineLicenseToken(token, opts = {}) {
  const parsed = parseOfflineLicenseToken(token);
  if (!parsed.ok) return parsed;
  const expectedApp = opts.expectedApp !== undefined ? opts.expectedApp : OFFLINE_LICENSE_CONFIG.appId;
  const allowedTiers = opts.allowedTiers !== undefined ? opts.allowedTiers : OFFLINE_LICENSE_CONFIG.allowedTiers;
  if (expectedApp && parsed.payload.app !== expectedApp) {
    return { ok: false, reason: 'app_mismatch' };
  }
  if (Array.isArray(allowedTiers) && allowedTiers.length > 0 && !allowedTiers.includes(parsed.payload.tier)) {
    return { ok: false, reason: 'tier_mismatch' };
  }
  const nowSec = Number.isFinite(opts.nowSec) ? opts.nowSec : Math.floor(Date.now() / 1000);
  if (parsed.payload.exp !== null && parsed.payload.exp !== undefined) {
    if (!Number.isFinite(parsed.payload.exp) || parsed.payload.exp <= nowSec) {
      return { ok: false, reason: 'expired' };
    }
  }
  const pub = opts.publicKeyJwk !== undefined ? opts.publicKeyJwk : OFFLINE_LICENSE_CONFIG.publicKeyJwk;
  if (!pub || pub.kty !== 'EC' || pub.crv !== 'P-256' || !pub.x || !pub.y) {
    return { ok: false, reason: 'public_key_not_configured' };
  }
  try {
    const key = await globalThis.crypto.subtle.importKey(
      'jwk',
      { kty: 'EC', crv: 'P-256', x: pub.x, y: pub.y, ext: true },
      ECDSA_KEY_PARAMS,
      false,
      ['verify']
    );
    const valid = await globalThis.crypto.subtle.verify(
      ECDSA_VERIFY_PARAMS,
      key,
      parsed.sigBytes,
      enc.encode(parsed.signingInput)
    );
    if (!valid) return { ok: false, reason: 'invalid_signature' };
    return { ok: true, payload: parsed.payload, token: parsed.raw };
  } catch {
    return { ok: false, reason: 'verify_failed' };
  }
}

function getStorageSafe(kind) {
  try {
    if (typeof window !== 'undefined' && window[kind]) return window[kind];
  } catch { /* restricted storage */ }
  return null;
}

export function readStoredLicenseToken(storageKey = OFFLINE_LICENSE_CONFIG.storageKey, storage = getStorageSafe('localStorage')) {
  try { return storage ? String(storage.getItem(storageKey) || '').trim() : ''; } catch { return ''; }
}

export function saveStoredLicenseToken(storageKey = OFFLINE_LICENSE_CONFIG.storageKey, token = '', storage = getStorageSafe('localStorage')) {
  try { if (storage && token) storage.setItem(storageKey, String(token).trim()); } catch { /* ignore */ }
}

export function clearStoredLicenseToken(storageKey = OFFLINE_LICENSE_CONFIG.storageKey, storage = getStorageSafe('localStorage')) {
  try { if (storage) storage.removeItem(storageKey); } catch { /* ignore */ }
}

export async function loadVerifiedStoredLicense(opts = {}) {
  const storageKey = opts.storageKey || OFFLINE_LICENSE_CONFIG.storageKey;
  const storage = opts.storage !== undefined ? opts.storage : getStorageSafe('localStorage');
  const token = readStoredLicenseToken(storageKey, storage);
  if (!token) return { active: false, ok: false, payload: null, reason: 'none' };
  const res = await verifyOfflineLicenseToken(token, opts);
  if (!res.ok) {
    clearStoredLicenseToken(storageKey, storage);
    return { active: false, ok: false, payload: null, reason: res.reason };
  }
  return { active: true, ok: true, payload: res.payload, token: res.token, reason: 'ok' };
}

export function extractUnlockTokenFromHash(hashStr = '') {
  const clean = String(hashStr || '').replace(/^#/, '');
  if (!clean) return '';
  for (const part of clean.split('&')) {
    const eq = part.indexOf('=');
    if (eq > 0 && part.slice(0, eq) === 'unlock') {
      try { return decodeURIComponent(part.slice(eq + 1)).trim(); } catch { return part.slice(eq + 1).trim(); }
    }
  }
  return '';
}

export async function consumeUnlockHashAndVerify(opts = {}) {
  const loc = opts.location || (typeof window !== 'undefined' ? window.location : null);
  const hist = opts.history || (typeof window !== 'undefined' ? window.history : null);
  const storageKey = opts.storageKey || OFFLINE_LICENSE_CONFIG.storageKey;
  const storage = opts.storage !== undefined ? opts.storage : getStorageSafe('localStorage');
  const token = extractUnlockTokenFromHash(loc ? loc.hash : '');
  if (!token) return { attempted: false, ok: false, payload: null, reason: 'no_hash_token' };
  if (loc && hist && typeof hist.replaceState === 'function') {
    hist.replaceState(null, '', `${loc.pathname || '/'}${loc.search || ''}`);
  }
  const verified = await verifyOfflineLicenseToken(token, opts);
  if (!verified.ok) return { attempted: true, ok: false, payload: null, reason: verified.reason };
  saveStoredLicenseToken(storageKey, verified.token, storage);
  return { attempted: true, ok: true, payload: verified.payload, token: verified.token, reason: 'ok' };
}
