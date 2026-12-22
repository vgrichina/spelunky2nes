#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
OUT=build/engine/mixed
if [ "$#" -gt 0 ] && [ "$1" = --work ]; then OUT=build/engine/mixed-work; fi
mkdir -p "$OUT" "$OUT/src"
F=forth/forth
SRC=$OUT/src
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node forth/tools/test-art.js "$OUT" --stress
node compiler/sound-bank.js build/sound/effects.bin "$OUT" build/sound
cp "$OUT/stress-data.bin" "$OUT/test-data.bin"
node reference/hero-tables.js "$OUT/hero-tables.fth" "$OUT/test-data.bin"
# Keep the normal benchmark on the committed hero and creature dispatchers.
if [ "$#" -gt 0 ] && [ "$1" = --work ]; then
  cp "$F/hero.fth" "$SRC/hero.fth"
  cp "$F/mobs.fth" "$SRC/mobs.fth"
  cp "$F/mobs-call.fth" "$SRC/mobs-call.fth"
  cp compiler/mobs-tables.js "$SRC/mobs-tables.js"
else
  git show HEAD:forth/forth/hero.fth > "$SRC/hero.fth"
  git show HEAD:forth/forth/mobs.fth > "$SRC/mobs.fth"
  git show HEAD:forth/forth/mobs-call.fth > "$SRC/mobs-call.fth"
  git show HEAD:compiler/mobs-tables.js > "$SRC/mobs-tables.js"
fi
# Rebuild the committed small-creature bank in our private output directory.
node - "$SRC/mobs-tables.js" "$OUT/mobs-tables.fth" <<'NODE'
const fs=require('fs'),path=require('path'),Module=require('module'),file=path.resolve('compiler/mobs-tables.js');
const source=fs.readFileSync(process.argv[2],'utf8'),out=process.argv[3],m=new Module(file);
m.filename=file;m.paths=Module._nodeModulePaths(path.dirname(file));
process.argv=[process.execPath,file,out];m._compile(source,file);
NODE
{ echo HEX; grep -E '^[0-9A-F]+ CONSTANT H_' "$SRC/hero.fth"; } > "$OUT/hero-names.fth"
echo ": MAIN HOME MOBS_INIT MOBS_STEP ;" > "$OUT/mobs-main.fth"
node forth/tools/cross.js --release --bank "$OUT/mobs-tables.fth" --bank "$SRC/mobs.fth" forth/vm/6502.hex "$OUT/vm.bin" "$OUT/mobs.img" \
  "$F/core.fth" "$F/lang.fth" "$F/engine.fth" "$F/collide.fth" "$F/objects.fth" "$OUT/hero-names.fth" "$OUT/mobs-tables.fth" "$SRC/mobs.fth" "$OUT/mobs-main.fth"
node - "$OUT" <<'NODE'
const fs=require('fs'),p=process.argv[2],source=fs.readFileSync(p+'/mobs.bank'),bank=Buffer.alloc(8192);
const sym=Object.fromEntries(fs.readFileSync(p+'/mobs.sym','utf8').trim().split('\n').map(s=>[s.slice(5),parseInt(s,16)]));
if(source.length>0x1ff7)throw Error('creature bank overflow');
source.copy(bank);
for(const [name,at,offset=0] of [['MOBS_INIT',0x1ffa],['MOBS_STEP',0x1ffd],['MOBS_STEP',0x1ff7,3]]){const a=sym[name]+offset;bank.set([0x4c,a&255,a>>8],at);}
fs.writeFileSync(p+'/mobs-15.bin',bank);
NODE
node - "$OUT" <<'NODE'
const fs=require('fs'),p=process.argv[2],K=8192;
const {things}=require('./compiler/things');
const stress=fs.readFileSync(p+'/stress-data.bin'),test=fs.readFileSync(p+'/test-data.bin'),sound=fs.readFileSync(p+'/sound-data.bin');
const data=Buffer.alloc(13*K);
test.copy(data,0,0,K);
for(const t of things)if(t.object){data[0x1400+t.id]=t.dx;data[0x1500+t.id]=t.dy;data[0x1600+t.id]=t.category==='creature'?2:0;}
sound.copy(data,K,K,2*K);stress.copy(data,2*K,2*K,3*K);
sound.copy(data,9*K,3*K,4*K);fs.readFileSync(p+'/mobs-15.bin').copy(data,12*K);
fs.writeFileSync(p+'/base-data.bin',data);
const engine=fs.readFileSync('forth/forth/engine.fth','utf8');
const helper=engine.match(/CODE CELL_PTR[^]*?END-CODE/)[0];
const flags=Array.from(require('./compiler/kinds').kindFlags);
let f='HEX\nCODE MIX_KIND_FLAGS\n';
for(let i=0;i<flags.length;i+=16)f+='  .byte '+flags.slice(i,i+16).join(' ')+'\n';
f+='END-CODE\n'+helper+'\nDECIMAL\n';
fs.writeFileSync(p+'/bank-helpers.fth',f);
for(const name of ['collide','items'])fs.writeFileSync(p+'/src/'+name+'.fth',fs.readFileSync('forth/forth/'+name+'.fth','utf8').replace(/\$C540/g,'MIX_KIND_FLAGS'));
fs.writeFileSync(p+'/bank-main.fth',`HEX
CODE MIX_EIGHT
  stx XS
  tax
loop: lda OVXL,x
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  bne move
  lda #2
  sta OVXH,x
  lda #$FB
  sta OVYH,x
move: jsr ITEM_MOTION
  ldx ITEM_SLOT
  inx
  cpx #64
  bcc loop
  ldx XS
  rts
END-CODE
DECIMAL
: MAIN HOME MIX_EIGHT ;
`);
NODE
# Bank 24 isolates item motion with its own KIND flag table. The profile RAM
# comes from the same engine/objects/items allocation order as the fixed ROM.
node forth/tools/cross.js --release --bank "$OUT/bank-helpers.fth" --bank "$SRC/collide.fth" --bank "$SRC/items.fth" --bank "$OUT/bank-main.fth" \
  forth/vm/6502.hex "$OUT/vm.bin" "$OUT/motion.img" "$F/core.fth" "$F/lang.fth" "$F/engine.fth" "$OUT/bank-helpers.fth" "$SRC/collide.fth" "$F/objects.fth" "$SRC/items.fth" "$OUT/bank-main.fth"
node forth/tools/cross.js --release --high "$F/sound.fth" --high "$F/music.fth" --top "$F/objects.fth" --high "$F/mixed-demo.fth" \
  forth/vm/6502.hex "$OUT/vm.bin" "$OUT/mixed.img" "$F/core.fth" "$F/lang.fth" "$F/engine.fth" "$F/collide.fth" "$F/objects.fth" "$F/items.fth" "$F/draw.fth" \
  "$OUT/hero-tables.fth" "$SRC/hero.fth" "$F/sound.fth" "$F/music.fth" "$SRC/mobs-call.fth" "$F/test-hud.fth" "$F/mixed-demo.fth"
node - "$OUT" <<'NODE'
const fs=require('fs'),p=process.argv[2],K=8192;
function sym(name){return Object.fromEntries(fs.readFileSync(p+'/'+name+'.sym','utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));}
const a=sym('motion'),b=sym('mixed');
for(const name of ['ITEM_TIME','ITEM_GRAVITY','ITEM_MAX_FALL','ITEM_BOUNCE_MIN','ITEM_STOP_SPEED','ITEM_OFFSET','ITEM_SIDE_RATIO','ITEM_TOP_RATIO','ITEM_BOUNCE_RATIO','ITEM_FRICTION_RATIO','ITEM_CACHE_VALID','ITEM_CACHE_EPOCH'])if(a[name]!==b[name])throw Error('profile mismatch '+name);
const code=fs.readFileSync(p+'/motion.bank'),bank=Buffer.alloc(K);
if(code.length>0x1ffd)throw Error('motion bank overflow');
code.copy(bank);bank.set([0x4c,a.MIX_EIGHT&255,a.MIX_EIGHT>>8],0x1ffd);
const data=Buffer.alloc(22*K);fs.readFileSync(p+'/base-data.bin').copy(data);bank.copy(data,21*K);
fs.writeFileSync(p+'/mixed-data.bin',data);
NODE
node forth/tools/nes.js "$OUT/mixed.nes" "$OUT/vm.bin" "$OUT/mixed.img" "$OUT/stress.chr" "$OUT/mixed-data.bin"
