const fs = require('fs');
const path = require('path');
const {decodePng, encodePng} = require('./art-png');
function image(w, h) { return {w, h, data: Buffer.alloc(w * h * 4)}; }
function blit(dst, src, x, y) {
  for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) {
    if (x+i < 0 || y+j < 0 || x+i >= dst.w || y+j >= dst.h) continue;
    const s = (j * src.w + i) * 4, d = ((y+j) * dst.w + x+i) * 4;
    if (src.data[s+3] >= 128) src.data.copy(dst.data, d, s, s+4);
  }
  return dst;
}
function crop(src, x, y, w, h) { return blit(image(w,h), src, -x,-y); }
function scale(src, n) {
  const out = image(src.w*n, src.h*n);
  for (let y=0;y<out.h;y++) for (let x=0;x<out.w;x++) {
    const i=(Math.floor(y/n)*src.w+Math.floor(x/n))*4;
    src.data.copy(out.data,(y*out.w+x)*4,i,i+4);
  }
  return out;
}
function source(root) {
  const index = JSON.parse(fs.readFileSync(path.join(root,'index.json')));
  const sprites = new Map(index.sprites.map(s => [s.name,s]));
  const read = name => decodePng(fs.readFileSync(path.join(root,name)));
  return {root,index,sprites, sprite: (name,i=0) => read(`sprites/${name}-${i}.png`), background: name => read(`backgrounds/${name}.png`)};
}
function pngData(im) { return 'data:image/png;base64,'+encodePng(im,true).toString('base64'); }
module.exports = {image,blit,crop,scale,source,pngData};
