import { NativeModules } from 'react-native';
import CryptoJS from 'crypto-js';

/**
 * Derivación de claves PBKDF2-HMAC-SHA256. Usa el módulo nativo cuando está
 * disponible (decenas de ms) y cae al cálculo en JS si no (segundos).
 */

const SaveFile = (NativeModules as any).SaveFile as
  { pbkdf2?: (password: string, saltB64: string, iterations: number, keyLenBytes: number) => Promise<string> } | undefined;

export async function pbkdf2Sha256(
  password: string,
  salt: CryptoJS.lib.WordArray,
  iterations: number,
  keySizeWords = 256 / 32,
): Promise<CryptoJS.lib.WordArray> {
  if (SaveFile?.pbkdf2) {
    try {
      const b64 = await SaveFile.pbkdf2(password, salt.toString(CryptoJS.enc.Base64), iterations, keySizeWords * 4);
      if (typeof b64 === 'string' && b64) return CryptoJS.enc.Base64.parse(b64);
    } catch { /* sin soporte nativo: se calcula en JS */ }
  }
  return CryptoJS.PBKDF2(password, salt, { keySize: keySizeWords, iterations });
}
