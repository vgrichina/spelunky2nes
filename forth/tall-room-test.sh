#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
OUT=build/engine/tall-room
mkdir -p "$OUT"
node forth/tools/test-art.js "$OUT" --rows 55
node forth/tools/tall-map.js "$OUT"
# Use the same private A000 linkage as the optional background renderer.
# Compile both the direct and tall room entry paths in one image.
node - "$OUT" <<'NODE'
const fs=require('fs'),path=require('path'),out=process.argv[2];
let linker=fs.readFileSync('forth/tools/cross.js','utf8').replaceAll("__dirname, '../stitch'",JSON.stringify(process.cwd()+'/forth/stitch'));
function change(a,b){if(!linker.includes(a))throw Error('tall linker: '+a);linker=linker.replace(a,b);}
change("require('./asm')",'require('+JSON.stringify(path.resolve('forth/tools/asm'))+')');
change('const org = () => ORG + here;', 'const org = () => ORG + here - (now === 3 ? 0x2000 : 0);');
change('const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG);','const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG + (now === 3 ? 0x2000 : 0));');
change('in bank 30','in tall bank 90');
change('hex(w.xt + 2 - (w.xt < 0xC000 ? ORG : w.xt < 0xE000 ? 0xC000 - 30 * 0x2000 : 0x8000))','hex(bank.includes(w.source) ? 90 * 0x2000 + w.xt + 2 - 0xA000 : w.xt + 2 - (w.xt < 0xC000 ? ORG : w.xt < 0xE000 ? 0xC000 - 30 * 0x2000 : 0x8000))');
fs.writeFileSync(out+'/link.js',linker);
const demo=fs.readFileSync('forth/forth/tall-room-demo.fth','utf8');
fs.writeFileSync(out+'/baseline.fth',demo.replace(/\\ TALL-LOADER-BEGIN[^]*?\\ TALL-LOADER-END\n/,'').replace(/\\ TALL-LOOP-BEGIN[^]*?\\ TALL-LOOP-END\n/,'').replace('2A TR_ROWS @ U< IF TR-TALL ELSE TR-DIRECT THEN','TR-DIRECT'));
// Only the standalone baseline puts all 55 rows of LOOK in one flat plane.
const engine=fs.readFileSync('forth/forth/engine.fth','utf8');
const remap='  cmp #$70\n  bcs tall\nplain: sta PTR+1';
if(!engine.includes(remap))throw Error('LOOK_PTR split changed');
fs.writeFileSync(out+'/baseline-engine.fth',engine.replace(remap,remap.replace('$70','$80')));
NODE
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
F=forth/forth
node forth/tools/cross.js --release forth/vm/6502.hex "$OUT/vm.bin" "$OUT/baseline.img" "$F/core.fth" "$F/lang.fth" "$OUT/baseline-engine.fth" "$F/test-hud.fth" "$F/shake-test-request.fth" "$OUT/baseline.fth"
node "$OUT/link.js" --release --bank "$OUT/tall-render.fth" forth/vm/6502.hex "$OUT/vm.bin" "$OUT/tall.img" "$F/core.fth" "$F/lang.fth" "$F/engine.fth" "$F/tall-map.fth" "$OUT/tall-render.fth" "$F/tall-map-call.fth" "$F/test-hud.fth" "$F/shake-test-request.fth" "$F/tall-room-demo.fth"
node - "$OUT" <<'NODE'
const fs=require('fs'),out=process.argv[2];
const symbols=stem=>Object.fromEntries(fs.readFileSync(out+'/'+stem+'.sym','utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
const sym=symbols('tall'),base=symbols('baseline');
const tallImage=fs.readFileSync(out+'/tall.img'),baseImage=fs.readFileSync(out+'/baseline.img');
for(const name of ['FETCH_TILE','LOAD_COL','LOAD_ROW','LOAD_COL2','LOAD_ROW2','STREAM','CELL_PTR','LOOK_PTR','CHANGE-CELL','PREPARE_DIRTY','PREPARE_STAGE_DIRTY','INIT_SCREEN']){
  const end=Math.min(...Object.values(base).filter(a=>a>base[name]&&a>=0x8000));
  const size=end-base[name];
  const expected=Buffer.from(baseImage.subarray(base[name]-0x8000,end-0x8000));
  if(name==='LOOK_PTR'){
    const compare=expected.indexOf(Buffer.from([0xc9,0x80,0xb0]));
    if(compare<0)throw Error('Flat LOOK_PTR compare missing');
    expected[compare+1]=0x70;
  }
  if(!expected.equals(tallImage.subarray(sym[name]-0x8000,sym[name]-0x8000+size)))throw Error('Short-room renderer changed: '+name);
}
for(const name of ['MOD30','PUT_COL','SCROLL_REGS','LOOK_PTR','QUEUE_RECORD','RAM_ALIAS','SELECT_DATA','NMI','IRQ','TALL_READ','TALL_WRITE','TALL_CELL_PTR','TALL-CALL','CELL_PTR']){
  const a=sym[name];if(a===undefined||a>=0xA000&&a<0xE000)throw Error('Tall-map helper is not fixed: '+name);
}
const fixed=sym.TEST_HUD-sym.TALL_READ;
const aliasBytes=9; // CODE header and RAM_ALIAS, if absent in the old link.
if(fixed+aliasBytes>100)throw Error('Tall-map fixed helper budget exceeded: '+(fixed+aliasBytes));
const data=Buffer.alloc((90-2)*8192);
fs.readFileSync(out+'/test-data.bin').copy(data);
const bank=fs.readFileSync(out+'/tall.bank');bank.copy(data,(90-3)*8192);
fs.writeFileSync(out+'/tall-data.bin',data);fs.unlinkSync(out+'/tall.bank');
console.log('Tall-map fixed helpers '+fixed+' bytes ('+(fixed+aliasBytes)+' including RAM_ALIAS), bank 90 '+bank.length+' bytes; legacy routines match except the flat LOOK_PTR compare');
NODE
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/baseline.nes" "$OUT/vm.bin" "$OUT/baseline.img" "$OUT/test.chr" "$OUT/test-data.bin"
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/tall.nes" "$OUT/vm.bin" "$OUT/tall.img" "$OUT/test.chr" "$OUT/tall-data.bin"
