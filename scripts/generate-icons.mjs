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

const NAVY = [11, 16, 38], EMERALD = [16, 185, 129], VIOLET = [139, 92, 246];
function distSeg(u,v,ax,ay,bx,by){ const dx=bx-ax, dy=by-ay; const t=Math.max(0,Math.min(1,((u-ax)*dx+(v-ay)*dy)/(dx*dx+dy*dy||1))); const px=ax+t*dx, py=ay+t*dy; return Math.hypot(u-px,v-py); }
function pixel(u, v) {
  // PesaPockets: two pockets, emerald left/bottom, violet right/top
  const inR=(x1,y1,x2,y2)=>u>=x1&&u<=x2&&v>=y1&&v<=y2;
  if(inR(0.46,0.22,0.82,0.68)) return VIOLET;
  if(inR(0.18,0.34,0.56,0.82)) return EMERALD;
  return NAVY;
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
