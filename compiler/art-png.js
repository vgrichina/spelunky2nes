// Minimal PNG writer (8-bit RGB or RGBA, no interlace). Deterministic output.
const zlib = require('zlib');

const CRC = new Int32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c; }
const crc32 = buf => { let c = -1; for (const v of buf) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'latin1'); data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

// img: { w, h, data } with RGBA data; alpha kept only if asked
function encodePng(img, alpha = false) {
  const { w, h, data } = img, bpp = alpha ? 4 : 3, raw = Buffer.alloc((w * bpp + 1) * h);
  for (let y = 0; y < h; y++) {
    let o = y * (w * bpp + 1); raw[o++] = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      raw[o++] = data[i]; raw[o++] = data[i + 1]; raw[o++] = data[i + 2];
      if (alpha) raw[o++] = data[i + 3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

module.exports = { encodePng };

// Read non-interlaced 8-bit RGB/RGBA PNGs, including all five row filters.
function decodePng(buf) {
  if (!buf.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) throw Error('Invalid PNG signature');
  let w, h, bpp, idat = [];
  for (let i = 8; i < buf.length;) {
    const size = buf.readUInt32BE(i), type = buf.toString('ascii', i + 4, i + 8), data = buf.subarray(i + 8, i + 8 + size);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      bpp = {2: 3, 6: 4}[data[9]];
      if (!bpp || data[8] !== 8 || data[12]) throw Error('Unsupported PNG format');
    }
    if (type === 'IDAT') idat.push(data);
    i += size + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp;
  if (raw.length !== h * (stride + 1)) throw Error('Invalid PNG data size');
  const pixels = Buffer.alloc(w * h * bpp), data = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x, a = x >= bpp ? pixels[i - bpp] : 0, b = y ? pixels[i - stride] : 0;
      const c = y && x >= bpp ? pixels[i - stride - bpp] : 0;
      const p = a + b - c, da = Math.abs(p - a), db = Math.abs(p - b), dc = Math.abs(p - c);
      const paeth = da <= db && da <= dc ? a : db <= dc ? b : c;
      const predict = [0, a, b, (a + b) >> 1, paeth][f];
      if (predict === undefined) throw Error('Unknown PNG filter');
      pixels[i] = raw[y * (stride + 1) + x + 1] + predict;
    }
  }
  for (let i = 0; i < w * h; i++) {
    pixels.copy(data, i * 4, i * bpp, i * bpp + 3);
    data[i * 4 + 3] = bpp === 4 ? pixels[i * bpp + 3] : 255;
  }
  return {w, h, data};
}
module.exports.decodePng = decodePng;
