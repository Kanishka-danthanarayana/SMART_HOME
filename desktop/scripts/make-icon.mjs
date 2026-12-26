/**
 * Zero-dependency generator for AURA Smart Home Studio icon.png (256x256) & icon.ico.
 * Draws a crisp obsidian rounded-square emblem with a champagne-gold geometric "A" roof/house mark.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.resolve(__dirname, '../assets');
const SIZE = 256;

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function createRgbaPixels() {
  const buf = Buffer.alloc(SIZE * SIZE * 4);
  const setPixel = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    const idx = (y * SIZE + x) * 4;
    const alpha = a / 255;
    const inv = 1 - alpha;
    buf[idx] = Math.round(r * alpha + buf[idx] * inv);
    buf[idx + 1] = Math.round(g * alpha + buf[idx + 1] * inv);
    buf[idx + 2] = Math.round(b * alpha + buf[idx + 2] * inv);
    buf[idx + 3] = Math.min(255, Math.round(a + buf[idx + 3] * inv));
  };

  // Rounded-square obsidian background with subtle warm radial highlight + gold border
  const pad = 10;
  const radius = 52;
  const cx = SIZE / 2;
  const cy = SIZE / 2;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const ix = Math.max(pad + radius, Math.min(SIZE - pad - radius - 1, x));
      const iy = Math.max(pad + radius, Math.min(SIZE - pad - radius - 1, y));
      const dist = Math.hypot(x - ix, y - iy);
      if (dist > radius + 1) continue;

      const edgeAlpha = dist <= radius ? 255 : Math.max(0, Math.round((radius + 1 - dist) * 255));
      const radial = Math.max(0, 1 - Math.hypot(x - cx, y - cy * 0.85) / (SIZE * 0.72));

      // Obsidian gradient
      let r = 8 + radial * 24;
      let g = 10 + radial * 20;
      let b = 15 + radial * 14;

      // Subtle champagne-gold inner glow ring
      if (dist > radius - 5 && dist <= radius) {
        r = 232;
        g = 195;
        b = 115;
      }

      setPixel(x, y, Math.min(255, r), Math.min(255, g), Math.min(255, b), edgeAlpha);
    }
  }

  // Helper to draw thick anti-aliased line segment
  const drawSegment = (x1, y1, x2, y2, thickness, r, g, b) => {
    const minX = Math.max(0, Math.floor(Math.min(x1, x2) - thickness - 2));
    const maxX = Math.min(SIZE - 1, Math.ceil(Math.max(x1, x2) + thickness + 2));
    const minY = Math.max(0, Math.floor(Math.min(y1, y2) - thickness - 2));
    const maxY = Math.min(SIZE - 1, Math.ceil(Math.max(y1, y2) + thickness + 2));
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy || 1;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lenSq));
        const px = x1 + t * dx;
        const py = y1 + t * dy;
        const d = Math.hypot(x - px, y - py);
        if (d <= thickness + 1) {
          const cov = d <= thickness ? 1 : thickness + 1 - d;
          setPixel(x, y, r, g, b, Math.round(cov * 255));
        }
      }
    }
  };

  // Gold roof / stylized "A" chevron
  drawSegment(128, 54, 62, 186, 11, 240, 203, 120);
  drawSegment(128, 54, 194, 186, 11, 240, 203, 120);
  // Inner crossbar / luminous home window
  drawSegment(88, 148, 168, 148, 9, 245, 217, 148);
  // Subtle accent dot (smart light glow)
  for (let y = 104; y <= 132; y++) {
    for (let x = 114; x <= 142; x++) {
      const d = Math.hypot(x - 128, y - 118);
      if (d <= 12) {
        const cov = d <= 10 ? 1 : Math.max(0, (12 - d) / 2);
        setPixel(x, y, 255, 236, 179, Math.round(cov * 255));
      }
    }
  }

  return buf;
}

function encodePng(rgba, size) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0; // filter: None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function wrapPngAsIco(pngBuf) {
  // ICONDIR (6 bytes) + ICONDIRENTRY (16 bytes) + PNG payload
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(1, 4); // count = 1

  const entry = Buffer.alloc(16);
  entry[0] = 0; // 256px
  entry[1] = 0; // 256px
  entry[2] = 0; // palette count
  entry[3] = 0; // reserved
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(pngBuf.length, 8);
  entry.writeUInt32LE(22, 12); // offset

  return Buffer.concat([header, entry, pngBuf]);
}

if (!fs.existsSync(ASSETS_DIR)) fs.mkdirSync(ASSETS_DIR, { recursive: true });
const rgba = createRgbaPixels();
const pngBuf = encodePng(rgba, SIZE);
const icoBuf = wrapPngAsIco(pngBuf);
fs.writeFileSync(path.join(ASSETS_DIR, 'icon.png'), pngBuf);
fs.writeFileSync(path.join(ASSETS_DIR, 'icon.ico'), icoBuf);
console.log(`[ICON] Generated icon.png (${pngBuf.length}B) & icon.ico (${icoBuf.length}B) in ${ASSETS_DIR}`);
