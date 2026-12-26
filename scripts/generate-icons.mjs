import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const ICON_DIR = join(ROOT, 'assets', 'icons');

const DESIGN_SIZE = 512;
const STROKE_RADIUS = 22;

const CHEVRON_SEGMENTS = [
  [154, 186, 242, 256],
  [242, 256, 154, 326],
];
const UNDERLINE_SEGMENT = [296, 326, 358, 326];

const MINT = [95, 227, 206];
const WHITE = [247, 255, 254];
const BG_START = [11, 34, 57];
const BG_END = [21, 74, 112];

const clamp = (value, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

const mixColor = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function distanceToSegment(px, py, [ax, ay, bx, by]) {
  const abx = bx - ax;
  const aby = by - ay;
  const t = clamp(
    ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby),
  );
  const dx = px - (ax + abx * t);
  const dy = py - (ay + aby * t);
  return Math.hypot(dx, dy);
}

function gradientT(px, py) {
  const vx = 456 - 56;
  const vy = 488 - 24;
  return clamp(((px - 56) * vx + (py - 24) * vy) / (vx * vx + vy * vy));
}

function renderIcon(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const scale = DESIGN_SIZE / size;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const sx = (x + 0.5) * scale;
      const sy = (y + 0.5) * scale;

      let color = mixColor(BG_START, BG_END, gradientT(sx, sy));

      const glow = clamp(1 - Math.hypot(sx - 152, sy - 116) / 310);
      color = mixColor(color, MINT, 0.24 * glow * glow);

      const chevronDistance = Math.min(
        ...CHEVRON_SEGMENTS.map((segment) =>
          distanceToSegment(sx, sy, segment),
        ),
      );
      const chevronCoverage = clamp(
        (STROKE_RADIUS - chevronDistance) / scale + 0.5,
      );
      color = mixColor(color, MINT, chevronCoverage);

      const underlineDistance = distanceToSegment(sx, sy, UNDERLINE_SEGMENT);
      const underlineCoverage = clamp(
        (STROKE_RADIUS - underlineDistance) / scale + 0.5,
      );
      color = mixColor(color, WHITE, underlineCoverage);

      const offset = (y * size + x) * 4;
      pixels[offset] = Math.round(color[0]);
      pixels[offset + 1] = Math.round(color[1]);
      pixels[offset + 2] = Math.round(color[2]);
      pixels[offset + 3] = 255;
    }
  }

  return pixels;
}

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(entries.length, 4);

  const directory = Buffer.alloc(entries.length * 16);
  let offset = header.length + directory.length;

  entries.forEach(({ size, png }, index) => {
    const entryOffset = index * 16;
    // 256 px is encoded as 0 in the ICO directory.
    directory[entryOffset] = size >= 256 ? 0 : size;
    directory[entryOffset + 1] = size >= 256 ? 0 : size;
    directory[entryOffset + 2] = 0; // palette size
    directory[entryOffset + 3] = 0; // reserved
    directory.writeUInt16LE(1, entryOffset + 4); // colour planes
    directory.writeUInt16LE(32, entryOffset + 6); // bits per pixel
    directory.writeUInt32LE(png.length, entryOffset + 8);
    directory.writeUInt32LE(offset, entryOffset + 12);
    offset += png.length;
  });

  return Buffer.concat([
    header,
    directory,
    ...entries.map((entry) => entry.png),
  ]);
}

mkdirSync(ICON_DIR, { recursive: true });

const icon180 = encodePng(180, 180, renderIcon(180));
const icon192 = encodePng(192, 192, renderIcon(192));
const icon512 = encodePng(512, 512, renderIcon(512));

writeFileSync(join(ICON_DIR, 'icon-180.png'), icon180);
writeFileSync(join(ICON_DIR, 'icon-192.png'), icon192);
writeFileSync(join(ICON_DIR, 'icon-512.png'), icon512);
writeFileSync(join(ICON_DIR, 'icon-maskable-512.png'), icon512);

// Windows desktop shortcut icon. PNG-compressed ICO entries are supported by
// Windows Vista and later and keep the exact same artwork as the PWA icons.
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];
const ico = encodeIco(
  ICO_SIZES.map((size) => ({
    size,
    png: encodePng(size, size, renderIcon(size)),
  })),
);
writeFileSync(join(ICON_DIR, 'trade-command.ico'), ico);

console.log('Generated PWA icons in assets/icons:');
console.log(`  icon-180.png (${icon180.length} bytes)`);
console.log(`  icon-192.png (${icon192.length} bytes)`);
console.log(`  icon-512.png (${icon512.length} bytes)`);
console.log(`  icon-maskable-512.png (${icon512.length} bytes)`);
console.log(`  trade-command.ico (${ico.length} bytes, sizes: ${ICO_SIZES.join(', ')})`);
