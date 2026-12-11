// Generates PNG install icons (192/512) at build time so Chrome/Brave
// show the native "Install app" prompt (SVG-only manifests don't qualify).
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    const row = y * (size * 3 + 1);
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel(x / size, y / size);
      const i = row + 1 + x * 3;
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const NAVY = [11, 16, 38], EMERALD = [5, 150, 105], VIOLET = [124, 58, 237], WHITE = [255, 255, 255];
function pixel(u, v) {
  // rounded-corner split panels
  const inPanel = u > 0.09 && u < 0.91 && v > 0.09 && v < 0.91;
  if (!inPanel) return NAVY;
  const left = u < 0.495;
  if (u > 0.495 && u < 0.515) return NAVY;
  // briefcase (left)
  if (left) {
    const handle = u > 0.21 && u < 0.31 && v > 0.40 && v < 0.47 && !(u > 0.235 && u < 0.285 && v > 0.43);
    const body = u > 0.13 && u < 0.39 && v > 0.46 && v < 0.63 && !(v > 0.535 && v < 0.555);
    const clasp = u > 0.24 && u < 0.28 && v > 0.53 && v < 0.58;
    if (clasp) return EMERALD;
    if (handle || body) return WHITE;
    return EMERALD;
  }
  // house (right)
  const roof = v > 0.38 && v < 0.52 && Math.abs(u - 0.71) < (v - 0.36) * 1.15;
  const walls = u > 0.62 && u < 0.80 && v >= 0.50 && v < 0.65;
  const door = u > 0.685 && u < 0.735 && v > 0.56 && v < 0.65;
  if (door) return VIOLET;
  if (roof || walls) return WHITE;
  return VIOLET;
}

export function generateIcons(out = 'dist') {
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/icon-192.png`, png(192, pixel));
  writeFileSync(`${out}/icon-512.png`, png(512, pixel));
}
if (import.meta.url === `file://${process.argv[1]}`) {
  generateIcons(process.argv[2] || 'dist');
  console.log('install icons generated');
}
