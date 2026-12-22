#!/bin/sh
# Standalone headless item gameplay ROM; runtime banks 18 through 20 are exported.
set -eu
cd "$(dirname "$0")/.."
OUT=build/hero/item-game
mkdir -p "$OUT"
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node forth/tools/test-art.js "$OUT"
node reference/hero-tables.js "$OUT/hero-tables.fth" "$OUT/test-data.bin"
node - "$OUT/test-data.bin" <<'NODE'
// Test-only LOOK bytes. The game uses its compiled art table instead.
const fs=require('fs'),{THING}=require('./compiler/things'),p=process.argv[2],data=fs.readFileSync(p);
for(const [i,name] of ['rock','jar','goldNugget','emeraldBig','sapphireBig','rubyBig'].entries())data[0x1700+THING[name]]=17+i;
fs.writeFileSync(p,data);
NODE
node - "$OUT" <<'NODE'
const fs=require('fs'),p=process.argv[2],{THING}=require('./compiler/things'),{KIND}=require('./compiler/kinds');
let types='DECIMAL\n';for(const [name,n] of Object.entries(THING))types+=`${n} CONSTANT IT_${name.toUpperCase()}\n`;for(const [name,n] of Object.entries(KIND))types+=`${n} CONSTANT IK_${name.toUpperCase()}\n`;
types+='HEX\nE0 CONSTANT IT_SPIDER\nE7 CONSTANT IT_GOLDCHUNK\nE8 CONSTANT IT_BOMB\nE9 CONSTANT IT_EXPLOSION\nEA CONSTANT IT_ROPETHROW\nEB CONSTANT IT_ROPEEND\nEC CONSTANT IT_ROPETOP\nED CONSTANT IT_ROPE\nEE CONSTANT IT_ARROW\nDECIMAL\n';fs.writeFileSync(p+'/item-types.fth',types);
// The shared linker currently emits one switchable bank. Create a release-only
// variant with three bank segments and restoring far calls; leave the shared tool intact.
let s=fs.readFileSync('forth/tools/cross.js','utf8');
function change(from,to){if(!s.includes(from))throw Error('item linker: compiler changed: '+from.slice(0,70));s=s.replace(from,to);}
change("require('./asm')","require(process.cwd()+'/forth/tools/asm')");
change('const high = [], top = [], bank = [];','const high = [], top = [], bank = [], bank2 = [], bank3 = [];');
change("else if (a === '--bank') bank.push(args.shift());","else if (a === '--bank') bank.push(args.shift()); else if(a==='--bank2') bank2.push(args.shift()); else if(a==='--bank3') bank3.push(args.shift());");
change('const img = Buffer.alloc(0x8000);','const img = Buffer.alloc(0xE000);');
change("{ at: 0x4000, end: 0x6000, name: '8 KB at C000' }]","{ at: 0x4000, end: 0x6000, name: 'bank 18 at C000' }, {at:0x8000,end:0xA000,name:'bank 19 at C000'}, {at:0xC000,end:0xE000,name:'bank 20 at C000'}]");
change('const org = () => ORG + here;', 'const displacement = () => Math.max(0,now-3)*0x4000;\nconst org = () => ORG + here - displacement();');
change('const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG);', 'const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG + displacement());');
change("const xtOf = w => w.kind === 'op' ? w.value : ((now !== 3 && w.far) || w.xt)", "const partOf=w=>bank3.includes(w.source)?5:bank2.includes(w.source)?4:bank.includes(w.source)?3:0;\nconst farTargets=new Set();for(const w of used)if(w.kind==='colon')for(const s of w.steps){const t=s.w??(s.v?.kind&&s.v);if(t&&partOf(t)>=3&&partOf(t)!==partOf(w))farTargets.add(t);}\nconst xtOf = w => w.kind === 'op' ? w.value : ((now !== partOf(w) && w.far) || w.xt)");
const old=`  const far = bank.includes(w.source);
  if (far && w.kind !== 'const' && !w.hidden) {
    const home = xtOf(dict.get('HOME')) + 2;
    goTo(0); w.far = org(); cell(5); b(0x20); cell(home); b(0x4C); cell(0);   // jsr HOME; jmp word
  }
  goTo(high.includes(w.source) ? 1 : top.includes(w.source) ? 2 : far ? 3 : 0);`;
const neu=`  const placement=partOf(w);
  if(placement>=3&&farTargets.has(w)&&w.kind!=='const'&&!w.hidden){
    goTo(0);w.far=org();cell(5);
    b(0xAD,0xCE,0x06,0x48,0xA9,0x92+placement-3,0x8D,0xCE,0x06,0x8D,0x16,0x51,0x20);cell(0);
    b(0x68,0x8D,0xCE,0x06,0x8D,0x16,0x51,0x60);
  }
  goTo(high.includes(w.source)?1:top.includes(w.source)?2:placement);`;
change(old,neu);
change('if (w.far) cellAt(w.far + 6, w.xt + 2);','if(w.far) img.writeUInt16LE(w.xt+2,w.far-ORG+15);');
change("else fs.rmSync(bankFile, { force: true });","else fs.rmSync(bankFile, { force: true });\nfs.writeFileSync(outFile.replace(/\\.img$/, '.bank2'),img.subarray(0x8000,part[4].at));\nfs.writeFileSync(outFile.replace(/\\.img$/, '.bank3'),img.subarray(0xC000,part[5].at));");
change("w.xt < 0xE000 ? 0xC000 - 30 * 0x2000", "w.xt < 0xE000 ? 0xC000 - (18+partOf(w)-3) * 0x2000");
fs.writeFileSync(p+'/cross-items.js',s);
NODE
F=forth/forth
SRC=$OUT/src
mkdir -p "$SRC"
for name in core lang engine collide objects items; do
  if test "${1:-}" = --committed; then git show "HEAD:$F/$name.fth" > "$SRC/$name.fth"; else cp "$F/$name.fth" "$SRC/$name.fth"; fi
done
# The checked E5 engine has no epoch yet. Its item edits still set IG_DIRTY.
if ! grep -Eq '(VARIABLE|CONSTANT) GRID_EPOCH([[:space:]]|$)' "$SRC/engine.fth"; then
  printf '\nVARIABLE GRID_EPOCH\n' >> "$OUT/item-types.fth"
fi
if ! grep -Eq '(VARIABLE|CONSTANT) ITEM_EPOCH([[:space:]]|$)' "$SRC/objects.fth"; then
  printf '\nVARIABLE ITEM_EPOCH\n' >> "$OUT/item-types.fth"
fi
node - "$SRC" <<'SPLIT'
const fs=require('fs'),p=process.argv[2],s=fs.readFileSync(p+'/items.fth','utf8'),i=s.indexOf('\\ Lifecycle primitives');
if(i<0)throw Error('items module split marker missing');
fs.writeFileSync(p+'/item-motion.fth',s.slice(0,i));fs.writeFileSync(p+'/item-lifecycle.fth','HEX\n'+s.slice(i));
SPLIT
node "$OUT/cross-items.js" --release --top "$SRC/item-motion.fth" --high "$SRC/engine.fth" --high "$F/item-test.fth" --high "$F/item-call.fth" \
  --bank "$F/item-rules.fth" --bank "$F/item-dispatch.fth" --bank2 "$F/item-step.fth" --bank3 "$F/item-native.fth" --bank3 "$F/item-mobs-test.fth" --bank3 "$F/item-actions.fth" --bank3 "$F/hero-actions.fth" \
  forth/vm/6502.hex "$OUT/vm.bin" "$OUT/item-game.img" \
  "$SRC/core.fth" "$SRC/lang.fth" "$SRC/engine.fth" "$SRC/collide.fth" "$SRC/objects.fth" "$SRC/item-motion.fth" "$SRC/item-lifecycle.fth" \
  "$OUT/hero-tables.fth" "$F/hero.fth" "$F/item-call.fth" "$OUT/item-types.fth" \
  "$F/item-rules.fth" "$F/item-native.fth" "$F/item-scan.fth" "$F/item-mobs-test.fth" "$F/item-actions.fth" "$F/hero-actions.fth" "$F/item-step.fth" "$F/item-dispatch.fth" "$F/item-test.fth"
node - "$OUT" <<'NODE'
const fs=require('fs'),p=process.argv[2],K8=8192;
const sym=Object.fromEntries(fs.readFileSync(p+'/item-game.sym','utf8').trim().split('\n').map(s=>[s.slice(5),parseInt(s,16)]));
const banks=[];
for(const [suffix,number,vectors] of [['.bank',18,[[0x1ffa,'IG-INIT'],[0x1ffd,'IG-STEP']]],['.bank2',19,[[0x1ff7,'IG-SPECIAL-TICK'],[0x1ffa,'IG-ACTIONS'],[0x1ffd,'IG-POST-STEP']]]]){
  const src=fs.readFileSync(p+'/item-game'+suffix),bank=Buffer.alloc(K8);if(src.length>vectors[0][0])throw Error('Item bank overflow: '+src.length);src.copy(bank);
  for(const [vector,entry] of vectors){const a=sym[entry];if(a<0xc000||a>=0xe000)throw Error(entry);bank.set([0x4c,a&255,a>>8],vector);}
  fs.writeFileSync(p+'/item-game-'+number+'.bin',bank);fs.unlinkSync(p+'/item-game'+suffix);banks.push(bank);
  console.log('Item bank '+number+':',src.length,'of',0x1ffa);
}
const third=fs.readFileSync(p+'/item-game.bank3');if(third.length>K8)throw Error('Item bank 20 overflow');
const bank20=Buffer.alloc(K8);third.copy(bank20);fs.writeFileSync(p+'/item-game-20.bin',bank20);fs.unlinkSync(p+'/item-game.bank3');
console.log('Item bank 20:',third.length,'of',K8);
const data=Buffer.alloc(18*K8);fs.readFileSync(p+'/test-data.bin').copy(data);banks[0].copy(data,15*K8);banks[1].copy(data,16*K8);bank20.copy(data,17*K8);fs.writeFileSync(p+'/item-game-data.bin',data);
NODE
node forth/tools/nes.js "$OUT/item-game.nes" "$OUT/vm.bin" "$OUT/item-game.img" "$OUT/test.chr" "$OUT/item-game-data.bin"
