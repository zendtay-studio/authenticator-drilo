import { base32Decode, type Algo, type OtpAccount } from './totp';

/**
 * Formato de migración de Google Authenticator (`otpauth-migration://offline?data=…`):
 * un protobuf en base64 con varias cuentas. Permite importar el QR que exporta
 * Google Authenticator y generar el nuestro para que su app lo acepte.
 */

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Bytes → base32 sin relleno (el formato en que Drilo guarda los secretos). */
const base32Encode = (bytes: ArrayLike<number>): string => {
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
};

const utf8Encode = (text: string): Uint8Array => {
  const out: number[] = [];
  for (const ch of text) {
    const code = ch.codePointAt(0) || 0;
    if (code < 0x80) out.push(code);
    else if (code < 0x800) out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0x10000) out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    else out.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
  }
  return Uint8Array.from(out);
};

const utf8Decode = (bytes: ArrayLike<number>): string => {
  let out = '';
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i++];
    let code: number;
    if (b < 0x80) code = b;
    else if ((b & 0xe0) === 0xc0) code = ((b & 0x1f) << 6) | (bytes[i++] & 0x3f);
    else if ((b & 0xf0) === 0xe0) code = ((b & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
    else code = ((b & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
    out += String.fromCodePoint(code);
  }
  return out;
};

const toBase64 = (bytes: Uint8Array): string => {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    parts.push(
      B64[b0 >> 2],
      B64[((b0 & 0x03) << 4) | (b1 >> 4)],
      i + 1 < bytes.length ? B64[((b1 & 0x0f) << 2) | (b2 >> 6)] : '=',
      i + 2 < bytes.length ? B64[b2 & 0x3f] : '=',
    );
  }
  return parts.join('');
};

const fromBase64 = (text: string): Uint8Array => {
  const clean = text.replace(/[^A-Za-z0-9+/]/g, '');
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const n = (B64.indexOf(clean[i]) << 18)
      | (B64.indexOf(clean[i + 1]) << 12)
      | ((B64.indexOf(clean[i + 2]) & 63) << 6)
      | (B64.indexOf(clean[i + 3]) & 63);
    out.push((n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff);
  }
  const pad = text.trim().endsWith('==') ? 2 : text.trim().endsWith('=') ? 1 : 0;
  return Uint8Array.from(out.slice(0, out.length - pad));
};

// --- protobuf mínimo: varints y campos length-delimited ---

const readVarint = (b: Uint8Array, pos: number): [number, number] => {
  let r = 0;
  let s = 0;
  for (;;) {
    const x = b[pos++];
    r += (x & 0x7f) * 2 ** s;
    s += 7;
    if (!(x & 0x80)) return [r, pos];
  }
};

const parseFields = (b: Uint8Array): Array<[number, number | Uint8Array]> => {
  const out: Array<[number, number | Uint8Array]> = [];
  let pos = 0;
  while (pos < b.length) {
    let tag: number;
    [tag, pos] = readVarint(b, pos);
    const field = tag >> 3;
    const wire = tag & 7;
    if (wire === 0) { let v: number; [v, pos] = readVarint(b, pos); out.push([field, v]); }
    else if (wire === 2) { let len: number; [len, pos] = readVarint(b, pos); out.push([field, b.subarray(pos, pos + len)]); pos += len; }
    else if (wire === 5) pos += 4;
    else if (wire === 1) pos += 8;
    else break;
  }
  return out;
};

const pushVarint = (out: number[], n: number) => {
  let v = n;
  while (v > 0x7f) { out.push((v & 0x7f) | 0x80); v >>>= 7; }
  out.push(v);
};

const pushField = (out: number[], tag: number, value: number | ArrayLike<number>) => {
  pushVarint(out, tag);
  if (typeof value === 'number') { pushVarint(out, value); return; }
  pushVarint(out, value.length);
  for (let i = 0; i < value.length; i += 1) out.push(value[i]);
};

const ALGO_FROM: Record<number, Algo> = { 1: 'SHA1', 2: 'SHA256', 3: 'SHA512' };
const ALGO_TO: Record<Algo, number> = { SHA1: 1, SHA256: 2, SHA512: 3 };

export interface MigrationResult {
  accounts: OtpAccount[];
  /** Cuentas del QR que se omitieron (HOTP, MD5 o sin secreto). */
  skipped: number;
}

export const isMigrationUri = (text: string): boolean => /^otpauth-migration:\/\//i.test(text.trim());

/** Lee un QR `otpauth-migration://` (export de Google Authenticator). */
export function parseMigrationUri(uri: string): MigrationResult {
  const m = uri.trim().match(/[?&]data=([^&]+)/i);
  if (!m) return { accounts: [], skipped: 0 };
  const bytes = fromBase64(decodeURIComponent(m[1]));
  const accounts: OtpAccount[] = [];
  let skipped = 0;
  for (const [fieldNo, value] of parseFields(bytes)) {
    if (fieldNo !== 1 || !(value instanceof Uint8Array)) continue;
    const p: { secret: Uint8Array<ArrayBufferLike>; name: string; issuer: string; algo: number; digits: number; type: number } = { secret: new Uint8Array(0), name: '', issuer: '', algo: 1, digits: 1, type: 2 };
    for (const [k, v] of parseFields(value)) {
      if (k === 1 && v instanceof Uint8Array) p.secret = v;
      else if (k === 2 && v instanceof Uint8Array) p.name = utf8Decode(v);
      else if (k === 3 && v instanceof Uint8Array) p.issuer = utf8Decode(v);
      else if (k === 4 && typeof v === 'number') p.algo = v;
      else if (k === 5 && typeof v === 'number') p.digits = v;
      else if (k === 6 && typeof v === 'number') p.type = v;
    }
    const algo = ALGO_FROM[p.algo];
    // Solo TOTP con algoritmo soportado y secreto.
    if (!p.secret.length || p.type === 1 || !algo) { skipped += 1; continue; }
    accounts.push({
      issuer: p.issuer,
      account: p.name,
      secret: base32Encode(p.secret),
      algo,
      digits: p.digits === 2 ? 8 : 6,
      period: 30,
    });
  }
  return { accounts, skipped };
}

/** Genera el QR de migración que Google Authenticator acepta al importar. */
export function buildMigrationUri(accounts: OtpAccount[]): string {
  const out: number[] = [];
  for (const a of accounts) {
    const inner: number[] = [];
    pushField(inner, 0x0a, base32Decode(a.secret)); // 1: secreto (bytes)
    const name = a.account || a.issuer;
    if (name) pushField(inner, 0x12, utf8Encode(name)); // 2: nombre
    if (a.issuer) pushField(inner, 0x1a, utf8Encode(a.issuer)); // 3: emisor
    pushField(inner, 0x20, ALGO_TO[a.algo] || 1); // 4: algoritmo
    pushField(inner, 0x28, a.digits === 8 ? 2 : 1); // 5: dígitos (6 u 8)
    pushField(inner, 0x30, 2); // 6: TOTP
    pushField(out, 0x0a, Uint8Array.from(inner));
  }
  pushField(out, 0x10, 2); // versión 2 (la que exporta Google)
  pushField(out, 0x18, 1); // batch_size
  pushField(out, 0x20, 0); // batch_index
  return `otpauth-migration://offline?data=${encodeURIComponent(toBase64(Uint8Array.from(out)))}`;
}
