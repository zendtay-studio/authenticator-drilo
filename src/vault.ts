import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import CryptoJS from 'crypto-js';
import type { OtpAccount } from './totp';
import { randomWordArray } from './random';

/**
 * Cofre de claves: las entradas se cifran (AES-256-CBC + MAC) con una clave
 * maestra aleatoria que vive en SecureStore (cifrada por el SO). Nada sensible
 * se guarda en claro en AsyncStorage.
 */

const VAULT_KEY = 'driloauth.vault';
const MASTER_KEY = 'driloauth.master';

const b64OfWA = (wa: CryptoJS.lib.WordArray) => wa.toString(CryptoJS.enc.Base64);

/** Clave maestra de 256 bits, creada en el primer arranque. */
async function masterKey(): Promise<CryptoJS.lib.WordArray> {
  let hex = await SecureStore.getItemAsync(MASTER_KEY);
  if (!hex) {
    hex = randomWordArray(32).toString(CryptoJS.enc.Hex);
    await SecureStore.setItemAsync(MASTER_KEY, hex);
  }
  return CryptoJS.enc.Hex.parse(hex);
}

const macKey = (master: CryptoJS.lib.WordArray) => CryptoJS.HmacSHA256(CryptoJS.enc.Hex.parse('6472696c6f'), master);

interface Envelope { iv: string; ct: string; mac: string }

export async function saveAccounts(entries: OtpAccount[]): Promise<void> {
  const master = await masterKey();
  const iv = randomWordArray(16);
  const data = CryptoJS.enc.Utf8.parse(JSON.stringify(entries));
  const enc = CryptoJS.AES.encrypt(data, master, { iv, mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 });
  const ct = b64OfWA(enc.ciphertext);
  const mac = CryptoJS.HmacSHA256(CryptoJS.enc.Base64.parse(ct), macKey(master)).toString(CryptoJS.enc.Base64);
  const env: Envelope = { iv: b64OfWA(iv), ct, mac };
  await AsyncStorage.setItem(VAULT_KEY, JSON.stringify(env));
}

export async function loadAccounts(): Promise<OtpAccount[]> {
  const raw = await AsyncStorage.getItem(VAULT_KEY);
  if (!raw) return [];
  try {
    const env: Envelope = JSON.parse(raw);
    const master = await masterKey();
    const mac = CryptoJS.HmacSHA256(CryptoJS.enc.Base64.parse(env.ct), macKey(master)).toString(CryptoJS.enc.Base64);
    if (mac !== env.mac) throw new Error('vault integrity');
    const decrypted = CryptoJS.AES.decrypt(env.ct, master, { iv: CryptoJS.enc.Base64.parse(env.iv), mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 });
    const json = decrypted.toString(CryptoJS.enc.Utf8);
    if (!json) return [];
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}