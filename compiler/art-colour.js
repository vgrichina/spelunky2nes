const NES_RGB = [0x666666, 0x002A88, 0x1412A7, 0x3B00A4, 0x5C007E, 0x6E0040, 0x6C0600, 0x561D00, 0x333500, 0x0B4800, 0x005200, 0x004F08, 0x00404D, 0x000000, 0x000000, 0x000000,
  0xADADAD, 0x155FD9, 0x4240FF, 0x7527FE, 0xA01ACC, 0xB71E7B, 0xB53120, 0x994E00, 0x6B6D00, 0x388700, 0x0C9300, 0x008F32, 0x007C8D, 0x000000, 0x000000, 0x000000,
  0xFFFEFF, 0x64B0FF, 0x9290FF, 0xC676FF, 0xF36AFF, 0xFE6ECC, 0xFE8170, 0xEA9E22, 0xBCBE00, 0x88D800, 0x5CE430, 0x45E082, 0x48CDDE, 0x4F4F4F, 0x000000, 0x000000,
  0xFFFEFF, 0xC0DFFF, 0xD3D2FF, 0xE8C8FF, 0xFBC2FF, 0xFEC4EA, 0xFECCC5, 0xF7D8A5, 0xE4E594, 0xCFEF96, 0xBDF4AB, 0xB3F3CC, 0xB5EBF2, 0xB8B8B8, 0x000000, 0x000000];
// usable entries: one black ($0F), no $0D ("blacker than black"), no duplicate whites/blacks
const USABLE = [];
for (let i = 0; i < 64; i++) {
  const lo = i & 15;
  if (lo >= 0x0D && i !== 0x0F && !(i === 0x2D || i === 0x3D)) continue;
  if (i === 0x30) continue;   // same as $20
  USABLE.push(i);
}
const rgbOf = i => [NES_RGB[i] >> 16 & 255, NES_RGB[i] >> 8 & 255, NES_RGB[i] & 255];

function srgbToOklab(r, g, b) {   // r, g, b in 0..1 (sRGB)
  const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
const NES_LAB = USABLE.map(i => { const [r, g, b] = rgbOf(i); return srgbToOklab(r / 255, g / 255, b / 255); });
const NC = USABLE.length;


module.exports = { NES_RGB, USABLE, rgbOf, srgbToOklab };

const lab = rgb => srgbToOklab(...rgb.map(v => v / 255));
const labs = NES_RGB.map((_, i) => lab(rgbOf(i)));
const cache = new Map();
function distances(rgb) {
  const key = rgb.join(',');
  if (!cache.has(key)) {
    const p = lab(rgb);
    cache.set(key, labs.map(q => (p[0] - q[0]) ** 2 + 1.5 * ((p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2)));
  }
  return cache.get(key);
}
function histogram(images, transparent) {
  const hist = new Map();
  for (const im of images) for (let i = 0; i < im.data.length; i += 4) {
    if (transparent && im.data[i + 3] < 128) continue;
    const rgb = im.data[i + 3] < 128 ? [0,0,0] : Array.from(im.data.subarray(i, i + 3));
    const d = distances(rgb);
    hist.set(d, (hist.get(d) || 0) + 1);
  }
  return [...hist];
}
function error(hist, palette, transparent) {
  const colors = transparent ? palette.slice(1) : palette;
  return hist.reduce((n, [dist, count]) => n + count * Math.min(...colors.map(c => dist[c])), 0);
}
function choose(hist, palettes, transparent) {
  const costs = palettes.map(p => error(hist, p, transparent));
  return costs.indexOf(Math.min(...costs));
}
function quantize(im, palette, transparent, map = {}) {
  const p = Buffer.alloc(im.w * im.h), colors = palette.map(rgbOf);
  for (let i = 0; i < p.length; i++) {
    const rgb = Array.from(im.data.subarray(4 * i, 4 * i + 3));
    if (im.data[4 * i + 3] < 128) continue;
    const key = im.data.subarray(4 * i, 4 * i + 3).toString('hex');
    if (map[key] !== undefined) { p[i] = map[key]; continue; }
    const dist = distances(rgb);
    let best = transparent ? 1 : 0;
    for (let c = best + 1; c < colors.length; c++) if (dist[palette[c]] < dist[palette[best]]) best = c;
    p[i] = best;
  }
  return p;
}
function render(p, w, h, palette, transparent = false) {
  const data = Buffer.alloc(w * h * 4);
  const colors = palette.map(rgbOf);
  p.forEach((v, i) => {
    data.set(colors[v], i * 4); data[i * 4 + 3] = !v && transparent ? 0 : 255;
  });
  return {w, h, data};
}
// Keep connected highlight strokes together. Demote the smaller strokes
// until the cell fits its bright-pixel budget; avoid pixel dithering.
function capHighlights(p,w,h,limit){
  const seen=new Set(),strokes=[];
  for(let i=0;i<p.length;i++)if(p[i]===3&&!seen.has(i)){
    const stroke=[i];seen.add(i);
    for(let j=0;j<stroke.length;j++){
      const at=stroke[j],x=at%w,y=Math.floor(at/w);
      const neighbors=[x>0?at-1:-1,x<w-1?at+1:-1,y>0?at-w:-1,y<h-1?at+w:-1];
      for(const n of neighbors)if(p[n]===3&&!seen.has(n)){seen.add(n);stroke.push(n);}
    }
    strokes.push(stroke);
  }
  strokes.sort((a,b)=>b.length-a.length);
  let remaining=limit;
  for(const stroke of strokes){
    if(stroke.length<=remaining){remaining-=stroke.length;continue;}
    for(const i of stroke)p[i]=2;
  }
  return p;
}
// Source rope shades in the same order for the brown/gold background and
// the hero's brown/orange sprite palette. Index zero remains transparent.
const ROPE_RAMP={'120a08':1,'632f1d':1,'8e5925':2,'c87a2c':2,'edaf38':3,'404040':1,'c0c0c0':3,'ffffff':3};
module.exports = {...module.exports, histogram, error, choose, quantize, render, capHighlights, ROPE_RAMP};
