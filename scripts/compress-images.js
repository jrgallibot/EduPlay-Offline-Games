/**
 * Lossless PNG re-compressor using Node built-in zlib (level 9 + adaptive row filtering).
 * Strips ancillary metadata chunks and picks the smallest PNG filter per scanline.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

// CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function unfilter(raw, width, height, bpp) {
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);
  let pos = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const rowStart = y * stride;
    for (let x = 0; x < stride; x++) {
      const byte = raw[pos++];
      const a = x >= bpp ? out[rowStart + x - bpp] : 0;
      const b = y > 0 ? out[rowStart - stride + x] : 0;
      const c = (x >= bpp && y > 0) ? out[rowStart - stride + x - bpp] : 0;
      let val = byte;
      if (filter === 1) val = (byte + a) & 0xff;
      else if (filter === 2) val = (byte + b) & 0xff;
      else if (filter === 3) val = (byte + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (byte + paethPredictor(a, b, c)) & 0xff;
      out[rowStart + x] = val;
    }
  }
  return out;
}

function filterOptimal(pixels, width, height, bpp) {
  const stride = width * bpp;
  const out = Buffer.alloc(height * (stride + 1));
  const candidates = [
    Buffer.alloc(stride),
    Buffer.alloc(stride),
    Buffer.alloc(stride),
    Buffer.alloc(stride),
    Buffer.alloc(stride),
  ];

  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    let bestFilter = 0;
    let bestScore = Infinity;

    for (let f = 0; f < 5; f++) {
      let score = 0;
      const buf = candidates[f];
      for (let x = 0; x < stride; x++) {
        const cur = pixels[rowStart + x];
        const a = x >= bpp ? pixels[rowStart + x - bpp] : 0;
        const b = y > 0 ? pixels[rowStart - stride + x] : 0;
        const c = (x >= bpp && y > 0) ? pixels[rowStart - stride + x - bpp] : 0;
        let v = cur;
        if (f === 1) v = (cur - a) & 0xff;
        else if (f === 2) v = (cur - b) & 0xff;
        else if (f === 3) v = (cur - ((a + b) >> 1)) & 0xff;
        else if (f === 4) v = (cur - paethPredictor(a, b, c)) & 0xff;
        buf[x] = v;
        score += v < 128 ? v : 256 - v;
      }
      if (score < bestScore) {
        bestScore = score;
        bestFilter = f;
      }
    }

    const outOffset = y * (stride + 1);
    out[outOffset] = bestFilter;
    candidates[bestFilter].copy(out, outOffset + 1);
  }
  return out;
}

function compressPng(filePath) {
  const input = fs.readFileSync(filePath);
  if (input.length < 8 || !input.subarray(0, 8).equals(PNG_SIG)) {
    return { skipped: true, before: input.length, after: input.length };
  }

  let offset = 8;
  let ihdr = null;
  const idatParts = [];
  const keepChunks = [];

  while (offset + 8 <= input.length) {
    const len = input.readUInt32BE(offset);
    const type = input.subarray(offset + 4, offset + 8).toString('ascii');
    const data = input.subarray(offset + 8, offset + 8 + len);
    offset += 12 + len;

    if (type === 'IHDR') ihdr = data;
    else if (type === 'IDAT') idatParts.push(data);
    else if (type === 'PLTE' || type === 'tRNS') keepChunks.push({ type, data });
    else if (type === 'IEND') break;
  }

  if (!ihdr || idatParts.length === 0) {
    return { skipped: true, before: input.length, after: input.length };
  }

  const width = ihdr.readUInt32BE(0);
  const height = ihdr.readUInt32BE(4);
  const bitDepth = ihdr[8];
  const colorType = ihdr[9];
  const interlace = ihdr[12];

  let newIhdr = Buffer.from(ihdr);
  let compressedData;

  if (bitDepth === 8 && interlace === 0 && (colorType === 2 || colorType === 6)) {
    const raw = zlib.inflateSync(Buffer.concat(idatParts));
    const bpp = colorType === 6 ? 4 : 3;
    let pixels = unfilter(raw, width, height, bpp);

    // Strip redundant alpha channel if fully opaque
    let outBpp = bpp;
    if (colorType === 6) {
      let allOpaque = true;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] !== 255) {
          allOpaque = false;
          break;
        }
      }
      if (allOpaque) {
        const rgb = Buffer.alloc((pixels.length / 4) * 3);
        for (let i = 0, j = 0; i < pixels.length; i += 4, j += 3) {
          rgb[j] = pixels[i];
          rgb[j + 1] = pixels[i + 1];
          rgb[j + 2] = pixels[i + 2];
        }
        pixels = rgb;
        outBpp = 3;
        newIhdr[9] = 2; // RGB
      }
    }

    const filtered = filterOptimal(pixels, width, height, outBpp);
    compressedData = zlib.deflateSync(filtered, { level: 9, memLevel: 9 });
  } else {
    const raw = zlib.inflateSync(Buffer.concat(idatParts));
    compressedData = zlib.deflateSync(raw, { level: 9, memLevel: 9 });
  }

  const chunks = [
    PNG_SIG,
    makeChunk('IHDR', newIhdr),
    ...keepChunks.map((c) => makeChunk(c.type, c.data)),
    makeChunk('IDAT', compressedData),
    makeChunk('IEND', Buffer.alloc(0)),
  ];
  const output = Buffer.concat(chunks);

  if (output.length < input.length) {
    fs.writeFileSync(filePath, output);
    return { skipped: false, before: input.length, after: output.length };
  }
  return { skipped: true, before: input.length, after: input.length };
}

const dirs = [
  path.join(__dirname, '..', 'assets'),
  path.join(__dirname, '..', 'public'),
];

let totalBefore = 0;
let totalAfter = 0;

for (const dir of dirs) {
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir)) {
    if (!file.toLowerCase().endsWith('.png')) continue;
    const full = path.join(dir, file);
    const res = compressPng(full);
    totalBefore += res.before;
    totalAfter += res.after;
    const savedPct = res.before > 0 ? (((res.before - res.after) / res.before) * 100).toFixed(1) : '0.0';
    console.log(
      `${path.relative(path.join(__dirname, '..'), full)}: ${(res.before / 1024).toFixed(1)} KB -> ${(res.after / 1024).toFixed(1)} KB (-${savedPct}%)`
    );
  }
}
console.log(
  `Total: ${(totalBefore / 1024).toFixed(1)} KB -> ${(totalAfter / 1024).toFixed(1)} KB (-${(((totalBefore - totalAfter) / Math.max(1, totalBefore)) * 100).toFixed(1)}%)`
);
