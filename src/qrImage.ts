import qrcode from 'qrcode-generator';

/**
 * QR como una sola imagen PNG (`data:image/png;base64,…`).
 *
 * Antes el QR se dibujaba con un `View` por módulo: un código de 37×37 crea
 * más de 1.300 Views nativas y montarlas tarda segundos en móviles lentos.
 * Con esta imagen el coste es un único componente `Image`.
 *
 * El PNG se codifica a mano (1 bit por píxel, escala de grises) y usa bloques
 * deflate «stored»: sin compresión y sin librerías de zlib/canvas.
 */

/** Zona de silencio por defecto alrededor del código, en módulos (el estándar exige 4). */
export const QR_QUIET_MODULES = 4;

export interface QrPng {
  /** `data:image/png;base64,…` listo para `<Image source={{ uri }} />`. */
  uri: string;
  /** Módulos por lado del código (sin contar la zona de silencio). */
  modules: number;
  /** Tamaño en dp para pintar la imagen (incluye la zona de silencio). */
  display: number;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (bytes: Uint8Array, start: number, end: number): number => {
  let c = 0xffffffff;
  for (let i = start; i < end; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const adler32 = (bytes: Uint8Array): number => {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
};

const chunk = (type: string, data: Uint8Array): Uint8Array => {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
};

/** Flujo zlib con bloques deflate «stored» (sin compresión). */
const deflateStored = (raw: Uint8Array): Uint8Array => {
  const blocks = Math.max(1, Math.ceil(raw.length / 65535));
  const out = new Uint8Array(2 + raw.length + blocks * 5 + 4);
  out[0] = 0x78; // CMF: deflate, ventana de 32K
  out[1] = 0x01; // FLG: sin diccionario
  let p = 2;
  for (let i = 0; i < blocks; i += 1) {
    const start = i * 65535;
    const len = Math.min(65535, raw.length - start);
    out[p++] = i === blocks - 1 ? 1 : 0; // BFINAL + BTYPE 00
    out[p++] = len & 0xff;
    out[p++] = (len >>> 8) & 0xff;
    out[p++] = ~len & 0xff;
    out[p++] = (~len >>> 8) & 0xff;
    out.set(raw.subarray(start, start + len), p);
    p += len;
  }
  const sum = adler32(raw);
  out[p++] = (sum >>> 24) & 0xff;
  out[p++] = (sum >>> 16) & 0xff;
  out[p++] = (sum >>> 8) & 0xff;
  out[p++] = sum & 0xff;
  return out;
};

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const base64 = (bytes: Uint8Array): string => {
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

const concat = (parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};

/**
 * Genera el QR de `value` como PNG.
 * `codeSize` es el tamaño lógico que debe ocupar el código en pantalla (sin la
 * zona de silencio) y `scale` la densidad (PixelRatio): así la imagen tiene
 * píxeles reales de sobra y los módulos quedan nítidos. `quiet` permite ajustar
 * el margen cuando quien rodea la imagen ya pinta blanco (p. ej. una tarjeta).
 */
export function qrPng(value: string, codeSize = 230, scale = 1, quiet = QR_QUIET_MODULES): QrPng {
  const qr = qrcode(0, 'H');
  qr.addData(value);
  qr.make();
  const modules = qr.getModuleCount();
  const side = modules + quiet * 2;
  const px = Math.max(2, Math.ceil((codeSize * Math.max(1, scale)) / modules));
  const width = side * px;
  const rowBytes = Math.ceil(width / 8);
  // Escala de grises a 1 bit: 0 = negro, 1 = blanco. Cada fila lleva un byte
  // de filtro (0 = None) delante de los píxeles empaquetados.
  const raw = new Uint8Array((rowBytes + 1) * width);
  raw.fill(0xff);
  for (let y = 0; y < width; y += 1) raw[y * (rowBytes + 1)] = 0;
  for (let row = 0; row < modules; row += 1) {
    for (let col = 0; col < modules; col += 1) {
      if (!qr.isDark(row, col)) continue;
      const x0 = (col + quiet) * px;
      const y0 = (row + quiet) * px;
      for (let dy = 0; dy < px; dy += 1) {
        const line = (y0 + dy) * (rowBytes + 1) + 1;
        for (let dx = 0; dx < px; dx += 1) {
          const x = x0 + dx;
          raw[line + (x >> 3)] &= ~(0x80 >> (x & 7));
        }
      }
    }
  }
  const ihdr = new Uint8Array(13);
  const header = new DataView(ihdr.buffer);
  header.setUint32(0, width);
  header.setUint32(4, width);
  ihdr[8] = 1; // bits por muestra
  ihdr[9] = 0; // escala de grises
  const png = concat([
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateStored(raw)),
    chunk('IEND', new Uint8Array(0)),
  ]);
  return { uri: `data:image/png;base64,${base64(png)}`, modules, display: width / Math.max(1, scale) };
}
