import CryptoJS from 'crypto-js';

/**
 * Generador TOTP (RFC 6238) sobre crypto-js: HMAC-SHA1/256/512, truncación
 * dinámica y dígitos/periodo configurables. Sin dependencias nativas.
 */

export type Algo = 'SHA1' | 'SHA256' | 'SHA512';

export interface OtpAccount {
  issuer: string;
  account: string;
  secret: string; // base32
  algo: Algo;
  digits: number;
  period: number;
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Decodifica un secreto base32 a bytes (ignora espacios/iguales/inválidos). */
export function base32Decode(input: string): Uint8Array {
  const clean = input.replace(/=+$/, '').replace(/\s+/g, '').toUpperCase();
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 0xff); bits -= 8; }
  }
  return Uint8Array.from(out);
}

const hexOf = (b: Uint8Array) => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');

/** Código TOTP actual para un secreto base32. */
export function totpCode(secretB32: string, algo: Algo = 'SHA1', digits = 6, period = 30, time = Date.now()): string {
  const keyWA = CryptoJS.enc.Hex.parse(hexOf(base32Decode(secretB32)));
  const counter = Math.floor(time / 1000 / Math.max(1, period));
  const msg = new Uint8Array(8);
  let c = counter;
  for (let i = 7; i >= 0; i--) { msg[i] = c & 0xff; c = Math.floor(c / 256); }
  const msgWA = CryptoJS.enc.Hex.parse(hexOf(msg));
  const digest = algo === 'SHA512' ? CryptoJS.HmacSHA512(msgWA, keyWA)
    : algo === 'SHA256' ? CryptoJS.HmacSHA256(msgWA, keyWA)
      : CryptoJS.HmacSHA1(msgWA, keyWA);
  const dHex = digest.toString(CryptoJS.enc.Hex);
  const offset = parseInt(dHex.slice(-2), 16) & 0x0f;
  const bin = parseInt(dHex.substr(offset * 2, 8), 16) & 0x7fffffff;
  const mod = 10 ** Math.max(1, Math.min(10, digits));
  return String(bin % mod).padStart(digits, '0');
}

/** Segundos restantes del periodo actual (para el anillo de cuenta atrás). */
export function totpRemaining(period = 30, time = Date.now()): number {
  return Math.max(0, period - (Math.floor(time / 1000) % Math.max(1, period)));
}

/** Normaliza un secreto manual (quita espacios, mayúsculas, valida base32). */
export function normalizeSecret(raw: string): string {
  return raw.replace(/\s+/g, '').replace(/=+$/, '').toUpperCase();
}

/** Extrae issuer/cuenta/parámetros de un `otpauth://` URI. */
export function parseOtpauth(uri: string): OtpAccount | null {
  const m = uri.trim().match(/^otpauth:\/\/(totp|hotp)\/([^?#]*)(?:\?([^#]*))?/i);
  if (!m) return null;
  const labelRaw = decodeURIComponent(m[2].replace(/\//g, ' ').trim());
  let labelIssuer = '';
  let labelAccount = labelRaw;
  const at = labelRaw.indexOf(':');
  if (at >= 0) { labelIssuer = labelRaw.slice(0, at).trim(); labelAccount = labelRaw.slice(at + 1).trim(); }
  const params: Record<string, string> = {};
  for (const pair of (m[3] || '').split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const k = (eq >= 0 ? pair.slice(0, eq) : pair).toLowerCase();
    const v = eq >= 0 ? pair.slice(eq + 1) : '';
    try { params[k] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch { params[k] = v; }
  }
  const secret = normalizeSecret(params.secret || '');
  if (!secret || base32Decode(secret).length === 0) return null;
  const algoRaw = (params.algorithm || 'SHA1').toUpperCase();
  const algo: Algo = algoRaw === 'SHA256' || algoRaw === 'SHA2-256' ? 'SHA256'
    : algoRaw === 'SHA512' || algoRaw === 'SHA2-512' ? 'SHA512' : 'SHA1';
  const digits = Math.max(1, Math.min(10, parseInt(params.digits || '6', 10) || 6));
  const period = Math.max(1, Math.min(300, parseInt(params.period || '30', 10) || 30));
  // Algunos QR traen el emisor como etiqueta sin «:», o sin etiqueta/cuenta.
  // No duplicamos el mismo texto en emisor y cuenta y toleramos campos vacíos.
  const issuerParam = (params.issuer || '').trim();
  const issuer = issuerParam || labelIssuer || '';
  const account = labelAccount && labelAccount !== issuer ? labelAccount : '';
  return { issuer, account, secret, algo, digits, period };
}

/** Construye un `otpauth://` a partir de una cuenta (para compartir/exportar en claro). */
export function toOtpauth(a: OtpAccount): string {
  const label = encodeURIComponent(a.issuer ? `${a.issuer}:${a.account}` : a.account);
  const q = new URLSearchParams({ secret: a.secret, algorithm: a.algo, digits: String(a.digits), period: String(a.period) });
  if (a.issuer) q.set('issuer', a.issuer);
  return `otpauth://totp/${label}?${q.toString()}`;
}