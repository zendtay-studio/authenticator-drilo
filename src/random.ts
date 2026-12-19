import CryptoJS from 'crypto-js';
import * as ExpoCrypto from 'expo-crypto';

/**
 * Bytes aleatorios sin depender del cripto nativo de crypto-js, que en
 * React Native no encuentra una fuente segura y falla. Usa expo-crypto
 * (CSPRNG del sistema) y cae a Math.random solo si no estuviera disponible.
 */
export function randomWordArray(n: number): CryptoJS.lib.WordArray {
  let bytes: Uint8Array;
  try {
    bytes = ExpoCrypto.getRandomBytes(n);
  } catch {
    bytes = new Uint8Array(n);
    for (let i = 0; i < n; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let hex = '';
  for (let i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, '0');
  return CryptoJS.enc.Hex.parse(hex);
}