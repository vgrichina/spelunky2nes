#!/bin/sh
set -eu
cd "$(dirname "$0")"
OUT=../build/gen/light
mkdir -p "$OUT"
# Until the engine owner adds the hooks, use an integration-only expansion
# of the shared renderer. Keep source ownership and the real strip readers.
node - "$OUT" "${1:-}" <<'NODE'
const fs = require('fs'), out = process.argv[2];
// Bank 11: static rings, row reach tables and normal LOOK tiles.
const art = '../build/art/mines/';
const data = Buffer.alloc(9*8192), ordinary = data.subarray(0,8192);
const looks = fs.readFileSync(art+'looks.bin');
const chr = fs.readFileSync(art+'chr.bin');
for(let bank=0;bank<chr.length;bank+=4096) {
  if(chr.subarray(bank+4080,bank+4096).some(Boolean))throw Error('mines tile FF must be blank');
}
looks.copy(ordinary,0);
for(let i=1024;i<1280;i++)ordinary[i]++;
fs.readFileSync(art+'pal.bin').copy(ordinary,0x500);
const bank=data.subarray(8*8192);
const radii2=[-1,1,4,9,16,20,25,36,42,49];
function disc(r2,r=7) {
  const cells=[];
  for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if(x*x+y*y<=r2)cells.push([x,y]);
  return cells;
}
let offset=0x900;
function begin(index,count){
  bank[index]=(0xc000+offset)&255;bank[0x100+index]=(0xc000+offset)>>8;bank[0x200+index]=count;
}
for(const [shape,r2] of radii2.entries())
  for(let dy=0;dy<16;dy++)bank[0x300+shape*16+dy]=r2<dy*dy?255:Math.floor(Math.sqrt(r2-dy*dy));
for(let r=1;r<=12;r++){
  const points=disc(r*r,12).filter(([x,y])=>r===1||x*x+y*y>(r-1)*(r-1));
  points.sort((a,b)=>a[0]*a[0]+a[1]*a[1]-b[0]*b[0]-b[1]*b[1]||a[1]-b[1]||a[0]-b[0]);
  begin(176+r,points.length);
  for(const [x,y] of points){bank[offset++]=x+16;bank[offset++]=y+16;}
}
for(let dy=0;dy<=12;dy++)bank[0x400+dy]=Math.floor(Math.sqrt(144-dy*dy));
function shapeFor(radius){
  let best=1;
  for(let i=2;i<radii2.length;i++)if(Math.abs(Math.sqrt(radii2[i])-radius/8)<Math.abs(Math.sqrt(radii2[best])-radius/8))best=i;
  return best;
}
for(let distance=0;distance<=160;distance++)bank[0x410+distance]=shapeFor(96-64*Math.min(.9,distance/160));
looks.copy(bank,0x500,0,1024);
if(offset>8192)throw Error('light tables exceed bank 11: '+offset);
fs.writeFileSync(out+'/light-bank.bin',bank);
if (process.argv[3] === '--bank') process.exit(0);
let engine = fs.readFileSync('forth/engine.fth', 'utf8');
function replaceOnce(s, old, next) {
  if (s.split(old).length !== 2) throw Error('engine interface changed: ' + old);
  return s.replace(old, next);
}
const fetch = /CODE FETCH_TILE[\s\S]*?END-CODE/;
engine = engine.replace(fetch, s => replaceOnce(s, 'tile: sta TILE', 'tile: jsr LIGHT_TILE\n  sta TILE'));
for (const name of ['LOAD_COL','LOAD_ROW','LOAD_COL2','LOAD_ROW2']) {
  const pattern = new RegExp('CODE '+name+' \\\\[\\s\\S]*?END-CODE');
  if (!pattern.test(engine)) throw Error('missing strip ' + name);
  engine = engine.replace(pattern, s => {
    const col = name.startsWith('LOAD_COL');
    const loop = col ? 'loop: lda WROW' : 'loop: lda WCOL';
    s = replaceOnce(s, loop, '  jsr LIGHT_' + (col ? 'COL' : 'ROW') + '_MASK\n' + loop);
    s = replaceOnce(s, 'lda (TABLEA),y', 'lda (TABLEA),y\n  ora L_STRIP,x');
    return replaceOnce(s, 'lda (TABLEB),y', 'lda (TABLEB),y\n  ora L_STRIP,x');
  });
}
engine = replaceOnce(engine, 'norow: jsr PUT_DIRTY', 'norow: jsr PUT_DIRTY\n  jsr LIGHT_PUT');
const firstCode=engine.indexOf('CODE MOD30');
fs.writeFileSync(out+'/engine-header.fth', engine.slice(0,firstCode));
fs.writeFileSync(out+'/engine-light.fth', 'HEX\n'+engine.slice(firstCode));
fs.writeFileSync(out+'/light-data.bin', data);
fs.writeFileSync(out+'/light.chr', Buffer.concat([fs.readFileSync('chr/font.chr'), chr]));
NODE
if [ "${1:-}" = --bank ]; then exit 0; fi
node tools/hex.js vm/6502.hex "$OUT/vm.bin" F000
node tools/cross.js --release vm/6502.hex "$OUT/vm.bin" "$OUT/light.img" forth/core.fth forth/lang.fth "$OUT/engine-header.fth" forth/light-hooks.fth "$OUT/engine-light.fth" forth/light.fth forth/light-demo.fth
node tools/nes.js "$OUT/light.nes" "$OUT/vm.bin" "$OUT/light.img" "$OUT/light.chr" "$OUT/light-data.bin"
