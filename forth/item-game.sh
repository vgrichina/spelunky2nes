#!/bin/sh
# Standalone headless item gameplay ROM; runtime banks 18 through 20 and 26 through 29 are exported.
set -eu
cd "$(dirname "$0")/.."
OUT=build/hero/item-game
mkdir -p "$OUT"
if test "${1:-}" = --committed; then
  git show HEAD:forth/vm/6502.hex > "$OUT/vm.hex"
else
  cp "${H8_VM:-forth/vm/6502.hex}" "$OUT/vm.hex"
fi
node forth/tools/hex.js "$OUT/vm.hex" "$OUT/vm.bin" F000
node forth/tools/test-art.js "$OUT"
node reference/hero-tables.js "$OUT/hero-tables.fth" "$OUT/test-data.bin"
node - "$OUT/test-data.bin" <<'NODE'
// Test-only LOOK bytes. The game uses its compiled art table instead.
const fs=require('fs'),{THING}=require('./compiler/things').romThings(),p=process.argv[2],data=fs.readFileSync(p);
for(const [i,name] of ['rock','jar','goldNugget','emeraldBig','sapphireBig','rubyBig'].entries())data[0x1700+THING[name]]=17+i;
fs.writeFileSync(p,data);
NODE
node - "$OUT" <<'NODE'
const fs=require('fs'),p=process.argv[2],{THING,things}=require('./compiler/things').romThings(),{KIND}=require('./compiler/kinds');
let types='DECIMAL\n';for(const [name,n] of Object.entries(THING))types+=`${n} CONSTANT IT_${name.toUpperCase()}\n`;for(const [name,n] of Object.entries(KIND))types+=`${n} CONSTANT IK_${name.toUpperCase()}\n`;
types+=`${things.length} CONSTANT IT_THING_COUNT\n`;
types+='248 CONSTANT IT_LOOSEROPE\n249 CONSTANT IT_FROGBOMB\n250 CONSTANT IT_LAMPITEM\n252 CONSTANT IT_FISHBONE\n';   // RUNTIME of compiler/game-link.js
const looks=JSON.parse(fs.readFileSync('build/art/mines/looks.json','utf8'));
types+=`${looks.sBrickGold} CONSTANT IT_BRICK_GOLD_LOOK\n${looks.sBrickGoldBig} CONSTANT IT_BRICK_BIG_LOOK\n`;
types+='HEX\n7AA6 CONSTANT HHERO\nE0 CONSTANT IT_SPIDER\nE7 CONSTANT IT_GOLDCHUNK\nE8 CONSTANT IT_BOMB\nE9 CONSTANT IT_EXPLOSION\nEA CONSTANT IT_ROPETHROW\nEB CONSTANT IT_ROPEEND\nEC CONSTANT IT_ROPETOP\nED CONSTANT IT_ROPE\nEE CONSTANT IT_ARROW\nEF CONSTANT IT_EMERALD\nF0 CONSTANT IT_SAPPHIRE\nF1 CONSTANT IT_RUBY\nF2 CONSTANT IT_DIAMOND\nF3 CONSTANT IT_MATTOCKHEAD\nF4 CONSTANT IT_KAPALA\n5E CONSTANT IT_ANKH\n7203 CONSTANT MKMADE\n7ED8 CONSTANT MKTURN\n7C98 CONSTANT MKFIRE\nDECIMAL\n';
types+=`CODE IG_CANONICAL\n  cmp #${things.length}\n  bcs done\n  tay\n  lda aliases,y\ndone: rts\naliases: .byte ${things.map(t=>things.find(u=>u.object===t.object).id).join(' ')}\nEND-CODE\n`;
fs.writeFileSync(p+'/item-types.fth',types);
// The shared linker currently emits one switchable bank. Create a release-only
// variant with the three item banks and the private hero bank, with restoring calls.
let s=fs.readFileSync('forth/tools/cross.js','utf8');
function change(from,to){if(!s.includes(from))throw Error('item linker: compiler changed: '+from.slice(0,70));s=s.replace(from,to);}
s=s.replaceAll("__dirname, '../stitch'",JSON.stringify(process.cwd()+'/forth/stitch'));   // .fast and FAST:
change("require('./asm')","require(process.cwd()+'/forth/tools/asm')");
change('const high = [], top = [], bank = [];','const high = [], top = [], bank = [], bank2 = [], bank3 = [], bank4 = [], bank5 = [], bank6 = [], bank7 = [], bank8 = [];');
change("else if (a === '--bank') bank.push(args.shift());","else if (a === '--bank') bank.push(args.shift()); else if(a==='--bank2') bank2.push(args.shift()); else if(a==='--bank3') bank3.push(args.shift()); else if(a==='--bank4') bank4.push(args.shift()); else if(a==='--bank5') bank5.push(args.shift()); else if(a==='--bank6') bank6.push(args.shift()); else if(a==='--bank7') bank7.push(args.shift()); else if(a==='--bank8') bank8.push(args.shift());");
change('[main, ...vectors].forEach(w => mark(w));','[main, ...vectors, dict.get("BULLET_FIRST"), dict.get("MT_ANGER_FAR")].forEach(w => mark(w));');
change('const img = Buffer.alloc(0x8000);','const img = Buffer.alloc(0x22000);');
change("{ at: 0x4000, end: 0x6000, name: '8 KB at C000' }]","{ at: 0x4000, end: 0x6000, name: 'bank 18 at C000' }, {at:0x8000,end:0xA000,name:'bank 19 at C000'}, {at:0xC000,end:0xE000,name:'bank 20 at C000'}, {at:0x11000,end:0x12000,name:'bank 25 at D000'}, {at:0x14000,end:0x16000,name:'bank 26 at C000'}, {at:0x18000,end:0x1A000,name:'bank 27 at C000'}, {at:0x1C000,end:0x1E000,name:'bank 28 at C000'}, {at:0x20000,end:0x22000,name:'bank 29 at C000'}]");
change('const moved = () => now === 3 ? 0xC000 - bankAt : 0;', 'const moved = () => Math.max(0,now-3)*0x4000;');
change("const xtOf = w => w.kind === 'op' ? w.value : ((now !== 3 && w.far) || w.xt)", "const partOf=w=>bank8.includes(w.source)?10:bank7.includes(w.source)?9:bank6.includes(w.source)?8:bank5.includes(w.source)?7:bank4.includes(w.source)?6:bank3.includes(w.source)?5:bank2.includes(w.source)?4:bank.includes(w.source)?3:0;\nconst farTargets=new Set();for(const w of used)if(w.kind==='colon')for(const s of w.steps){const t=s.w??(w.name!=='MAIN'&&s.v?.kind&&s.v);if(t&&partOf(t)>=3&&partOf(t)!==partOf(w))farTargets.add(t);}\nconst xtOf = w => w.kind === 'op' ? w.value : ((now !== partOf(w) && w.far) || w.xt)");
const old=`  const far = bank.includes(w.source);
  if (far && w.kind !== 'const' && !w.hidden) {
    const home = xtOf(dict.get('HOME')) + 2;
    goTo(0); w.far = org(); cell(5); b(0x20); cell(home); b(0x4C); cell(0);   // jsr HOME; jmp word
  }
  goTo(overlay ? 3 : high.includes(w.source) ? 1 : top.includes(w.source) ? 2 : far ? 3 : 0);`;
const neu=`  const placement=partOf(w);
  if(placement>=3&&farTargets.has(w)&&w.kind!=='const'&&!w.hidden){
    goTo(0);w.far=org();cell(5);
    b(0xAD,0xCE,0x06,0x48,0xA9,placement===10?0x9D:placement===9?0x9C:placement===8?0x9B:placement===7?0x9A:placement===6?0x99:0x92+placement-3,0x8D,0xCE,0x06,0x8D,0x16,0x51,0x20);cell(0);
    b(0x68,0x8D,0xCE,0x06,0x8D,0x16,0x51,0x60);
  }
  goTo(high.includes(w.source)?1:top.includes(w.source)?2:placement);`;
change(old,neu);
change('if (w.far) cellAt(w.far + 6, w.xt + 2);','if(w.far) img.writeUInt16LE(w.xt+2,w.far-ORG+15);');
change("else fs.rmSync(bankFile, { force: true });","else fs.rmSync(bankFile, { force: true });\nfs.writeFileSync(outFile.replace(/\\.img$/, '.bank2'),img.subarray(0x8000,part[4].at));\nfs.writeFileSync(outFile.replace(/\\.img$/, '.bank3'),img.subarray(0xC000,part[5].at));\nfs.writeFileSync(outFile.replace(/\\.img$/, '.bank4'),img.subarray(0x11000,part[6].at));\nfs.writeFileSync(outFile.replace(/\\.img$/, '.bank5'),img.subarray(0x14000,part[7].at));\nfs.writeFileSync(outFile.replace(/\\.img$/, '.bank6'),img.subarray(0x18000,part[8].at));\nfs.writeFileSync(outFile.replace(/\\.img$/, '.bank7'),img.subarray(0x1C000,part[9].at));\nfs.writeFileSync(outFile.replace(/\\.img$/, '.bank8'),img.subarray(0x20000,part[10].at));");
change("w.xt < 0xE000 ? 0xC000 - 30 * 0x2000", "w.xt < 0xE000 ? 0xC000 - (partOf(w)===10?29:partOf(w)===9?28:partOf(w)===8?27:partOf(w)===7?26:partOf(w)===6?25:18+partOf(w)-3) * 0x2000");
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
const fs=require('fs'),p=process.argv[2],{kindFlags}=require('./compiler/kinds').romKinds();
const looks=JSON.parse(fs.readFileSync('build/art/mines/looks.json','utf8'));
const cave=Array.from({length:16},(_,i)=>looks[`bgCave_${i&3}_${i>>2}`]);
// The engine's arithmetic has grown. The standalone places it in the
// calling item bank, with the same flags table in fixed ROM. The game can
// use the engine worker's separately linked motion bank.
fs.writeFileSync(p+'/item-kind-flags.fth','DECIMAL\nCODE IG_KIND_FLAGS\n  .byte '+Array.from(kindFlags).join(' ')+'\nEND-CODE\nCODE L_CAVE\n  .byte '+cave.join(' ')+'\nEND-CODE\n');
for(const f of ['collide','items'])fs.writeFileSync(p+'/'+f+'.fth',fs.readFileSync(p+'/'+f+'.fth','utf8').replace(/\$C540/g,'IG_KIND_FLAGS'));
const s=fs.readFileSync(p+'/items.fth','utf8'),i=s.indexOf('\\ Lifecycle primitives'),j=s.indexOf('CODE ITEM_BOX'),m=s.indexOf('CODE ITEM_MOTION');
if(i<0||j<0||j>=i)throw Error('items module split marker missing');
const geometry=s.indexOf('CODE ITEM_STOP_SLOT',i);
if(geometry<0)throw Error('item lifecycle split marker missing');
fs.writeFileSync(p+'/item-clock.fth',s.slice(0,j));fs.writeFileSync(p+'/item-motion.fth','HEX\n'+s.slice(j,m));fs.writeFileSync(p+'/item-motion-bank.fth','HEX\n'+s.slice(m,i));
fs.writeFileSync(p+'/item-lifecycle-basic.fth','HEX\n'+s.slice(i,geometry));fs.writeFileSync(p+'/item-lifecycle.fth','HEX\n'+s.slice(geometry));
// As in the game, the cold item initialization has a bank of its own.
// Keep the bank 18 entry (IG-INIT) for its existing door and restore bank 18 on return.
const rules=fs.readFileSync('forth/forth/item-rules.fth','utf8'),initAt=rules.indexOf('CODE IG-QUEUE-INIT'),initEnd=rules.indexOf(': IG-STATIC?',initAt);
if(initAt<0||initEnd<0)throw Error('item init split marker missing');
fs.writeFileSync(p+'/item-rules-base.fth',rules.slice(0,initAt));
fs.writeFileSync(p+'/item-rules-init.fth','DECIMAL\n'+rules.slice(initAt,initEnd).replace(': IG-INIT ',': IG-INIT-COLD '));
fs.writeFileSync(p+'/item-rules-tail.fth','DECIMAL\n: IG-INIT IG-INIT-COLD ;\n'+rules.slice(initEnd));
const call=fs.readFileSync('forth/forth/item-call.fth','utf8');
fs.writeFileSync(p+'/item-call.fth',call.replace(/(CODE IG_MOVE_NATIVE[^]*?)jsr SELECT_DATA/, '$1lda #$92\n  jsr IG_BANK'));
const hero=fs.readFileSync('forth/forth/hero.fth','utf8'),start=hero.indexOf('CODE H_STOP_NATIVE'),end=hero.indexOf('CODE H_CLEAR',start);
if(start<0||end<0)throw Error('hero split marker missing');
fs.writeFileSync(p+'/hero-near.fth',hero.slice(0,start));// the hero's bank is full: the stunned hero and the flip over an edge are in the 16 KB area
const heroStun=hero.indexOf('CODE H_STUN_STATE',start),heroStep=hero.indexOf('CODE H_PRESTEP',heroStun);if(heroStun<0||heroStep<0||heroStep>end)throw Error('hero stun marker missing');
fs.writeFileSync(p+'/hero-motion.fth','DECIMAL\n'+hero.slice(start,heroStun));fs.writeFileSync(p+'/hero-stun.fth','DECIMAL\n'+hero.slice(heroStun,heroStep));fs.writeFileSync(p+'/hero-step.fth','DECIMAL\n'+hero.slice(heroStep,end));fs.writeFileSync(p+'/hero-init.fth','DECIMAL\n'+hero.slice(end));
const actions=fs.readFileSync('forth/forth/item-actions.fth','utf8'),throwAt=actions.indexOf(': HERO-THROW');
if(throwAt<0)throw Error('item actions split marker missing');
fs.writeFileSync(p+'/item-gear.fth',actions.slice(0,throwAt));fs.writeFileSync(p+'/item-actions.fth','DECIMAL\n'+actions.slice(throwAt));
// Bank 27 has room in the fixture for the rope routine carried by the game's shop bank.
const shop=fs.readFileSync('forth/forth/item-shop.fth','utf8'),ropeAt=shop.search(/^(?:LIST:|:) IG-EXTEND-ROPE\b/m);
if(ropeAt<0)throw Error('item game: missing rope routine');
fs.writeFileSync(p+'/item-shop.fth',shop.slice(0,ropeAt));
fs.writeFileSync(p+'/item-rope.fth','DECIMAL\n'+shop.slice(ropeAt));
const test=fs.readFileSync('forth/forth/item-test.fth','utf8'),k=test.indexOf(': IG-TEST-INIT'),main=test.indexOf(': IG-TEST-SPAWN',k);
const altarAt=test.indexOf('CODE IG-TEST-ALTAR?'),step=test.indexOf(': IG-TEST-STEP');if(altarAt<k||step<altarAt)throw Error('item test: the altar');
fs.writeFileSync(p+'/item-test-io.fth',test.slice(0,k));fs.writeFileSync(p+'/item-test-altar.fth','DECIMAL\n'+test.slice(altarAt,step));fs.writeFileSync(p+'/item-test-init.fth','DECIMAL\n'+test.slice(k,altarAt));fs.writeFileSync(p+'/item-test-commands.fth','DECIMAL\n'+test.slice(step,main));fs.writeFileSync(p+'/item-test-main.fth','DECIMAL\n'+test.slice(main));
SPLIT
node "$OUT/cross-items.js" --release --top "$SRC/item-kind-flags.fth" --top "$SRC/item-motion.fth" --top "$F/item-mobs-test.fth" --top "$SRC/hero-init.fth" --top "$SRC/item-test-init.fth" --high "$F/item-scan.fth" --high "$SRC/engine.fth" --high "$SRC/item-call.fth" --high "$SRC/item-test-io.fth" --high "$SRC/item-lifecycle-basic.fth" \
  --bank "$SRC/item-clock.fth" --bank "$SRC/item-motion-bank.fth" --bank "$OUT/item-types.fth" --bank "$SRC/item-rules-base.fth" --bank6 "$SRC/item-rules-init.fth" --bank "$SRC/item-rules-tail.fth" --bank "$F/item-impulse.fth" --bank6 "$F/item-loot.fth" --bank "$F/item-dispatch.fth" --bank2 "$F/item-step.fth" --bank3 "$F/item-native.fth" --bank3 "$F/item-block-test.fth" --bank3 "$SRC/item-actions.fth" --bank3 "$F/item-debris.fth" --bank2 "$F/hero-actions.fth" --bank4 "$SRC/hero-motion.fth" --bank4 "$SRC/hero-step.fth" --bank5 "$F/item-wake.fth" --bank5 "$SRC/item-shop.fth" --bank6 "$SRC/item-rope.fth" --bank6 "$SRC/item-gear.fth" --bank7 "$F/item-arms.fth" --bank8 "$F/item-altar.fth" --bank6 "$SRC/item-test-altar.fth" \
  "$OUT/vm.hex" "$OUT/vm.bin" "$OUT/item-game.img" \
  "$SRC/core.fth" "$SRC/lang.fth" "$SRC/engine.fth" "$SRC/item-kind-flags.fth" "$SRC/collide.fth" "$SRC/objects.fth" "$SRC/item-clock.fth" "$SRC/item-motion.fth" "$SRC/item-motion-bank.fth" "$SRC/item-lifecycle-basic.fth" "$SRC/item-lifecycle.fth" \
  "$OUT/hero-tables.fth" "$SRC/hero-near.fth" "$SRC/hero-motion.fth" "$SRC/hero-stun.fth" "$SRC/hero-step.fth" "$SRC/hero-init.fth" "$SRC/item-call.fth" "$OUT/item-types.fth" "$F/item-profile.fth" \
  "$SRC/item-rules-base.fth" "$SRC/item-rules-init.fth" "$SRC/item-rules-tail.fth" "$F/item-wake.fth" "$F/item-impulse.fth" "$F/item-native.fth" "$F/item-scan.fth" "$F/item-mobs-test.fth" "$F/item-block-test.fth" "$F/item-debris.fth" "$SRC/item-gear.fth" "$SRC/item-actions.fth" "$F/hero-actions.fth" "$F/item-loot.fth" "$SRC/item-shop.fth" "$SRC/item-rope.fth" "$F/item-arms.fth" "$F/item-altar.fth" "$F/item-step.fth" "$F/item-dispatch.fth" "$SRC/item-test-io.fth" "$SRC/item-test-altar.fth" "$SRC/item-test-init.fth" "$SRC/item-test-commands.fth" "$SRC/item-test-main.fth"
node - "$OUT" <<'NODE'
const fs=require('fs'),p=process.argv[2],K8=8192;
const sym=Object.fromEntries(fs.readFileSync(p+'/item-game.sym','utf8').trim().split('\n').map(s=>[s.slice(5),parseInt(s,16)]));
const banks=[];
for(const [suffix,number,vectors] of [['.bank',18,[[0x1ff4,'IG_ACTION_PHASE'],[0x1ff7,'IG_MOTION_PHASE'],[0x1ffa,'IG-INIT'],[0x1ffd,'IG-STEP']]],['.bank2',19,[[0x1ff7,'IG-SPECIAL-TICK'],[0x1ffa,'IG-ACTIONS'],[0x1ffd,'IG-POST-STEP']]]]){
  const src=fs.readFileSync(p+'/item-game'+suffix),bank=Buffer.alloc(K8);if(src.length>vectors[0][0])throw Error('Item bank overflow: '+src.length);src.copy(bank);
  for(const [vector,entry] of vectors){const a=sym[entry];if(a<0xc000||a>=0xe000)throw Error(entry);bank.set([0x4c,a&255,a>>8],vector);}
  fs.writeFileSync(p+'/item-game-'+number+'.bin',bank);fs.unlinkSync(p+'/item-game'+suffix);banks.push(bank);
  console.log('Item bank '+number+':',src.length,'of',0x1ffa);
}
const third=fs.readFileSync(p+'/item-game.bank3');if(third.length>0x1ffa)throw Error('Item bank 20 overflow: '+third.length);
const bank20=Buffer.alloc(K8);third.copy(bank20);
for(const [vector,name] of [[0x1ffa,'IG_ROPE_CELL'],[0x1ffd,'IG-FLUSH-DEBRIS']]){
  const a=sym[name];if(a<0xc000||a>=0xe000)throw Error(name);bank20.set([0x4c,a&255,a>>8],vector);
}
fs.writeFileSync(p+'/item-game-20.bin',bank20);fs.unlinkSync(p+'/item-game.bank3');
console.log('Item bank 20:',third.length,'of',K8);
// bank 26: a door for every word that others jump to
const far=fs.readFileSync(p+'/item-game.bank5'),bank26=Buffer.alloc(K8),doors=['IG_LOOK','IG_SUNK','SHOP_AFTER','SHOP_BEFORE','SHOP_END','SHOP_PAY','SHOP_DIE','SHOP_WALL','SHOP_PICK','BULLET_FIRST',null,'SHOP_COST','SHOP_STEAL','SHOP_SETTLE','SHOP-ANGER'];
if(far.length>0x1ffd-3*(doors.length-1))throw Error('Item bank 26 overflow: '+far.length);
far.copy(bank26);
doors.forEach((name,i)=>{if(!name)return;const a=sym[name];if(!(a>=0xc000&&a<0xe000))throw Error(name);bank26.set([0x4c,a&255,a>>8],0x1ffd-3*i);});
fs.writeFileSync(p+'/item-game-26.bin',bank26);fs.unlinkSync(p+'/item-game.bank5');
console.log('Item bank 26:',far.length,'of',0x1ffd-3*(doors.length-1));
const gear=fs.readFileSync(p+'/item-game.bank6'),bank27=Buffer.alloc(K8);if(gear.length>0x1FFD)throw Error('Item bank 27 overflow: '+gear.length);
gear.copy(bank27);bank27.set([0x4C,sym.SHOP_INIT&255,sym.SHOP_INIT>>8],0x1FFD);fs.unlinkSync(p+'/item-game.bank6');
console.log('Item bank 27:',gear.length,'of',K8);
const arms=fs.readFileSync(p+'/item-game.bank7'),bank28=Buffer.alloc(K8),armsDoors=['ARMS_STEP','ARMS_USE','BOW_FIRE','ARMS-BUSY'];
if(arms.length>0x1ffd-3*(armsDoors.length-1))throw Error('Item bank 28 overflow: '+arms.length);
arms.copy(bank28);
armsDoors.forEach((name,i)=>{const a=sym[name];if(!(a>=0xc000&&a<0xe000))throw Error(name);bank28.set([0x4c,a&255,a>>8],0x1ffd-3*i);});
fs.writeFileSync(p+'/item-game-28.bin',bank28);fs.unlinkSync(p+'/item-game.bank7');
console.log('Item bank 28:',arms.length,'of',0x1ffd-3*(armsDoors.length-1));
const altar=fs.readFileSync(p+'/item-game.bank8'),bank29=Buffer.alloc(K8),altarDoors=['ALTAR_STEP','ALTAR_BLAST','ALTAR_BREAK','ALTAR_DROP','ALTAR-WORK','TELEPORT','ALTAR-WALL'];
if(altar.length>0x1ffd-3*(altarDoors.length-1))throw Error('Item bank 29 overflow: '+altar.length);
altar.copy(bank29);
const skipDebris = sym.SHOP_SKIP_DEBRIS;
if (!(skipDebris >= 0xC000 && skipDebris < 0xE000) || altar.length > 0x1FDF) throw Error('SHOP_SKIP_DEBRIS door');
bank29.set([0x4C,skipDebris&255,skipDebris>>8],0x1FDF);
altarDoors.forEach((name,i)=>{const a=sym[name];if(!(a>=0xc000&&a<0xe000))throw Error(name);bank29.set([0x4c,a&255,a>>8],0x1ffd-3*i);});
fs.writeFileSync(p+'/item-game-29.bin',bank29);fs.unlinkSync(p+'/item-game.bank8');
console.log('Item bank 29:',altar.length,'of',0x1ffd-3*(altarDoors.length-1));
const data=Buffer.alloc(27*K8),levelData=fs.readFileSync(p+'/test-data.bin');levelData.copy(data);
const hero=fs.readFileSync(p+'/item-game.bank4');if(hero.length>4096)throw Error('Hero bank 25 overflow: '+hero.length);
levelData.copy(data,22*K8);hero.copy(data,22*K8+4096);fs.unlinkSync(p+'/item-game.bank4');
const giants=fs.readFileSync('build/mobs/mobs-17.bin');if(giants.length!==K8)throw Error('Creature bank 17 size');giants.copy(data,14*K8);
fs.copyFileSync('build/mobs/mobs-giant.sym',p+'/mobs-giant.sym');
const traps=fs.readFileSync('build/mobs/mobs-16.bin');if(traps.length!==K8)throw Error('Trap bank 16 size');
traps.copy(data,13*K8);fs.writeFileSync(p+'/mobs-16.bin',traps);
const creatureFind=fs.readFileSync('build/mobs/mobs-23.bin');if(creatureFind.length!==K8)throw Error('Creature bank 23 size');
creatureFind.copy(data,20*K8);fs.writeFileSync(p+'/mobs-23.bin',creatureFind);
// Those banks are filled for the creatures' own test ROM: here the keeper's anger leads to this ROM, and nobody touches the hero.
{const place=(file,word)=>{const m=new RegExp('^([0-9A-F]{4}) '+word+'$','m').exec(fs.readFileSync('build/mobs/'+file+'.sym','latin1'));if(!m)throw Error('no '+word+' in '+file);return parseInt(m[1],16)-0xC000;};
const anger=sym.MT_ANGER_FAR;if(!(anger>=0x8000))throw Error('MT_ANGER_FAR');
data.set([0x4C,anger&255,anger>>8],20*K8+place('mobs-shop','MANGER_FAR'));
for(const [n,file,word] of [[13,'mobs-big','CCONTACT'],[14,'mobs-giant','MGCONTACT'],[20,'mobs-shop','MKCONTACT'],[20,'mobs-shop','MCV_BLOW']])data[n*K8+place(file,word)]=0x60;
data[20*K8+0x1FE8]=0x60;data.copy(traps,0,13*K8,14*K8);data.copy(creatureFind,0,20*K8,21*K8);fs.writeFileSync(p+'/mobs-16.bin',traps);fs.writeFileSync(p+'/mobs-23.bin',creatureFind);}
const rolling=fs.readFileSync('build/mobs/mobs-24.bin');if(rolling.length!==K8)throw Error('Boulder bank 24 size');
rolling.copy(data,21*K8);
banks[0].copy(data,15*K8);banks[1].copy(data,16*K8);bank20.copy(data,17*K8);bank26.copy(data,23*K8);bank27.copy(data,24*K8);bank28.copy(data,25*K8);bank29.copy(data,26*K8);fs.writeFileSync(p+'/item-game-data.bin',data);
NODE
node forth/tools/nes.js "$OUT/item-game.nes" "$OUT/vm.bin" "$OUT/item-game.img" "$OUT/test.chr" "$OUT/item-game-data.bin"
