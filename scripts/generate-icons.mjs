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
  // S curve as polyline, top half emerald, bottom half violet
  const pts=[[0.68,0.30],[0.60,0.22],[0.48,0.19],[0.36,0.22],[0.29,0.32],[0.32,0.43],[0.42,0.50],[0.58,0.55],[0.66,0.63],[0.63,0.74],[0.52,0.80],[0.38,0.79],[0.28,0.72]];
  let d=1e9;
  for(let i=0;i<pts.length-1;i++) d=Math.min(d, distSeg(u,v,pts[i][0],pts[i][1],pts[i+1][0],pts[i+1][1]));
  if(d<0.062) return v<0.5?EMERALD:VIOLET;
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
