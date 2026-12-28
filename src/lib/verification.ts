import QRCode from 'qrcode';
import { ResolvedOffer } from '../types';

export const PUBLIC_SITE_URL =
  'https://sarlayash.github.io/SarlaYash-Blessings-Internships-2027/';

export interface OfferVerificationPayload {
  v: 1;
  r: string; // offerRef
  n: string; // recipient full name
  e: string; // masked email (privacy-safe in public QR)
  rl: string; // role
  o: string; // company/organization name
  sd: string; // start date formatted
  d: string; // duration
  wm: string; // work mode
  id: string; // issue date formatted
  s: string; // signatory name
  c: string; // deterministic checksum verification code
}

export type VerificationResult =
  | {
      status: 'valid';
      payload: OfferVerificationPayload;
      rawToken: string;
    }
  | {
      status: 'invalid';
      reason: string;
      rawToken: string;
    };

export function maskEmailAddress(email: string): string {
  const clean = (email || '').trim().toLowerCase();
  const atIdx = clean.indexOf('@');
  if (atIdx <= 0) return '—';
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx + 1);
  if (!domain) return '—';
  const visible = local.length <= 2 ? local.charAt(0) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function bytesToHex(bytes: number[]): string {
  return bytes.map((b) => (b & 0xff).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/**
 * Deterministic 64-bit checksum (two independent seeded mixing passes over UTF-8 bytes)
 * formatted as `SYB-XXXXXXXX`. Runs synchronously in both browser and Node so preview,
 * PDF, and verification page always produce the exact same code.
 */
export function computeVerificationCode(
  fields: Omit<OfferVerificationPayload, 'c'>
): string {
  const canonical = [
    fields.v,
    fields.r.trim(),
    fields.n.trim(),
    fields.e.trim(),
    fields.rl.trim(),
    fields.o.trim(),
    fields.sd.trim(),
    fields.d.trim(),
    fields.wm.trim(),
    fields.id.trim(),
    fields.s.trim(),
  ].join('\u001f');

  const bytes = new TextEncoder().encode(`SarlaYash2027::${canonical}`);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    h1 ^= b;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= b + ((i * 31) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
    h2 ^= h2 >>> 13;
  }
  const finalA = (h1 ^ (h2 >>> 16)) >>> 0;
  const finalB = (h2 ^ (h1 >>> 11)) >>> 0;
  const hex = bytesToHex([
    finalA >>> 24,
    finalA >>> 16,
    finalB >>> 8,
    finalB,
  ]);
  return `SYB-${hex}`;
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/');
  const mod = padded.length % 4;
  const base64 = mod === 0 ? padded : padded + '='.repeat(4 - mod);
  let bytes: Uint8Array;
  if (typeof atob === 'function') {
    const binary = atob(base64);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
  } else {
    bytes = new Uint8Array(Buffer.from(base64, 'base64'));
  }
  return new TextDecoder().decode(bytes);
}

export function buildVerificationPayload(offer: ResolvedOffer): OfferVerificationPayload {
  const baseFields: Omit<OfferVerificationPayload, 'c'> = {
    v: 1,
    r: (offer.offerRef || '').trim(),
    n: (offer.name || '').trim(),
    e: maskEmailAddress(offer.email),
    rl: (offer.role || '').trim(),
    o: (offer.companyName || '').trim(),
    sd: (offer.startDateFormatted || '').trim(),
    d: (offer.duration || '').trim(),
    wm: (offer.workMode || '').trim(),
    id: (offer.issueDateFormatted || '').trim(),
    s: (offer.signatoryName || '').trim(),
  };
  return {
    ...baseFields,
    c: computeVerificationCode(baseFields),
  };
}

const DEFAULT_ORG = 'SarlaYash Learning Solutions LLP';

export function encodeVerificationToken(payload: OfferVerificationPayload): string {
  // Compact tuple wire format keeps QR URLs ~2x shorter for fast mobile camera scanning
  const compact = [
    payload.v,
    payload.r,
    payload.n,
    payload.e,
    payload.rl,
    payload.o === DEFAULT_ORG ? '' : payload.o,
    payload.sd,
    payload.d,
    payload.wm,
    payload.id,
    payload.s,
    payload.c,
  ];
  return toBase64Url(JSON.stringify(compact));
}

export function getVerificationBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'sarlayash.github.io') {
      return `${window.location.origin}${window.location.pathname}`;
    }
  }
  return PUBLIC_SITE_URL;
}

export function buildVerificationUrl(offer: ResolvedOffer): {
  url: string;
  code: string;
  token: string;
  payload: OfferVerificationPayload;
} {
  const payload = buildVerificationPayload(offer);
  const token = encodeVerificationToken(payload);
  const url = `${getVerificationBaseUrl()}#verify=${token}`;
  return { url, code: payload.c, token, payload };
}

export function extractVerifyTokenFromInput(rawInput: string): string {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return '';
  const hashIdx = trimmed.indexOf('#verify=');
  if (hashIdx !== -1) {
    return trimmed.slice(hashIdx + '#verify='.length).split('&')[0].trim();
  }
  const paramMatch = trimmed.match(/verify=([A-Za-z0-9_-]+)/);
  if (paramMatch) return paramMatch[1];
  return trimmed.replace(/^#?verify=?/, '').trim();
}

export function verifyOfferToken(rawInput: string): VerificationResult {
  const token = extractVerifyTokenFromInput(rawInput);
  if (!token) {
    return {
      status: 'invalid',
      reason: 'No verification code or link was provided.',
      rawToken: '',
    };
  }

  try {
    const decoded = fromBase64Url(token);
    const raw = JSON.parse(decoded) as unknown;

    let parsed: Partial<OfferVerificationPayload>;
    if (Array.isArray(raw) && raw.length === 12) {
      parsed = {
        v: raw[0] === 1 ? 1 : undefined,
        r: typeof raw[1] === 'string' ? raw[1] : undefined,
        n: typeof raw[2] === 'string' ? raw[2] : undefined,
        e: typeof raw[3] === 'string' ? raw[3] : undefined,
        rl: typeof raw[4] === 'string' ? raw[4] : undefined,
        o: typeof raw[5] === 'string' ? raw[5] || DEFAULT_ORG : undefined,
        sd: typeof raw[6] === 'string' ? raw[6] : undefined,
        d: typeof raw[7] === 'string' ? raw[7] : undefined,
        wm: typeof raw[8] === 'string' ? raw[8] : undefined,
        id: typeof raw[9] === 'string' ? raw[9] : undefined,
        s: typeof raw[10] === 'string' ? raw[10] : undefined,
        c: typeof raw[11] === 'string' ? raw[11] : undefined,
      };
    } else if (raw && typeof raw === 'object') {
      parsed = raw as Partial<OfferVerificationPayload>;
    } else {
      return {
        status: 'invalid',
        reason: 'This verification record is in an unrecognized format.',
        rawToken: token,
      };
    }

    if (
      !parsed ||
      parsed.v !== 1 ||
      typeof parsed.r !== 'string' ||
      typeof parsed.n !== 'string' ||
      typeof parsed.e !== 'string' ||
      typeof parsed.rl !== 'string' ||
      typeof parsed.o !== 'string' ||
      typeof parsed.sd !== 'string' ||
      typeof parsed.d !== 'string' ||
      typeof parsed.wm !== 'string' ||
      typeof parsed.id !== 'string' ||
      typeof parsed.s !== 'string' ||
      typeof parsed.c !== 'string'
    ) {
      return {
        status: 'invalid',
        reason: 'This verification record is incomplete or in an unrecognized format.',
        rawToken: token,
      };
    }

    const { c, ...fields } = parsed as OfferVerificationPayload;
    const expected = computeVerificationCode(fields);
    if (c !== expected) {
      return {
        status: 'invalid',
        reason:
          'Integrity check failed — this offer record may have been modified after it was issued.',
        rawToken: token,
      };
    }

    return {
      status: 'valid',
      payload: parsed as OfferVerificationPayload,
      rawToken: token,
    };
  } catch {
    return {
      status: 'invalid',
      reason: 'Could not decode this verification link. Check that the entire QR URL or code was scanned.',
      rawToken: token,
    };
  }
}

export interface QrMatrix {
  size: number;
  isDark: (row: number, col: number) => boolean;
}

export function createQrMatrix(value: string): QrMatrix {
  // Level 'M' (~15% error recovery) keeps printed and photographed offer QRs reliable
  const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  return {
    size,
    isDark: (row: number, col: number) => Boolean(qr.modules.get(row, col)),
  };
}
