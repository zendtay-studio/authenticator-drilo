import CryptoJS from 'crypto-js';
import type { OtpAccount } from './totp';
import { randomWordArray } from './random';
import { pbkdf2Sha256 } from './pbkdf2';

/**
 * Copia de seguridad `.drilotp`: las claves se cifran con una contraseña del
 * usuario (PBKDF2 → AES-256-CBC + HMAC). El archivo nunca lleva la clave en
 * claro; sin la contraseña no se puede abrir.
 */

const ITERATIONS = 120000;

interface OtpEnvelope {
  v: 1;
  kdf: { salt: string; iters: number };
  iv: string;
  ct: string;
  mac: string;
}

const b64 = (wa: CryptoJS.lib.WordArray) => wa.toString(CryptoJS.enc.Base64);

async function deriveKey(password: string, salt: CryptoJS.lib.WordArray, iters: number): Promise<CryptoJS.lib.WordArray> {
  return pbkdf2Sha256(password, salt, iters, 256 / 32);
}

/** Cifra las entradas con la contraseña y devuelve el texto del `.drilotp`. */
export async function encryptOtpPayload(password: string, entries: OtpAccount[]): Promise<string> {
  const salt = randomWordArray(16);
  const key = await deriveKey(password, salt, ITERATIONS);
  const macKey = CryptoJS.HmacSHA256(CryptoJS.enc.Hex.parse('6f74706d6163'), key);
  const iv = randomWordArray(16);
  const data = CryptoJS.enc.Utf8.parse(JSON.stringify({ app: 'Autenticador Drilo', v: 1, entries }));
  const enc = CryptoJS.AES.encrypt(data, key, { iv, mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 });
  const ct = b64(enc.ciphertext);
  const mac = CryptoJS.HmacSHA256(CryptoJS.enc.Base64.parse(ct), macKey).toString(CryptoJS.enc.Base64);
  const env: OtpEnvelope = { v: 1, kdf: { salt: b64(salt), iters: ITERATIONS }, iv: b64(iv), ct, mac };
  return JSON.stringify(env);
}

/** Comprueba que el texto tenga la estructura de un respaldo `.drilotp`. */
export function isOtpEnvelope(text: string): boolean {
  try {
    const env = JSON.parse(text);
    return !!env && env.v === 1 && typeof env.ct === 'string' && env.ct.length > 0
      && typeof env.iv === 'string' && typeof env.mac === 'string' && typeof env.kdf?.salt === 'string';
  } catch {
    return false;
  }
}

/** Descifra un `.drilotp` con la contraseña; lanza si la clave o la integridad fallan. */
export async function decryptOtpPayload(password: string, text: string): Promise<OtpAccount[]> {
  const env: OtpEnvelope = JSON.parse(text);
  if (!env || env.v !== 1 || !env.ct || !env.iv || !env.mac) throw new Error('formato inválido');
  const salt = CryptoJS.enc.Base64.parse(env.kdf.salt);
  const key = await deriveKey(password, salt, env.kdf.iters || ITERATIONS);
  const macKey = CryptoJS.HmacSHA256(CryptoJS.enc.Hex.parse('6f74706d6163'), key);
  const mac = CryptoJS.HmacSHA256(CryptoJS.enc.Base64.parse(env.ct), macKey).toString(CryptoJS.enc.Base64);
  if (mac !== env.mac) throw new Error('contraseña incorrecta o archivo corrupto');
  const dec = CryptoJS.AES.decrypt(env.ct, key, { iv: CryptoJS.enc.Base64.parse(env.iv), mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 });
  const json = dec.toString(CryptoJS.enc.Utf8);
  if (!json) throw new Error('contraseña incorrecta');
  const parsed = JSON.parse(json);
  const entries = parsed.entries;
  if (!Array.isArray(entries)) throw new Error('formato inválido');
  return entries as OtpAccount[];
}