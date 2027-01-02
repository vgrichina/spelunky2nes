#!/bin/sh
# Generic panel, independent map planes in RAM 2, both helpers in PRG 90.
set -eu
cd "$(dirname "$0")/.."
OUT=build/engine/olmec-tall
mkdir -p "$OUT"
node forth/tools/test-art.js "$OUT" --rows 55
node forth/tools/overlay-test-art.js "$OUT"
node forth/tools/tall-map.js "$OUT" --overlay
node - "$OUT" <<'NODE'
const fs=require('fs'),path=require('path'),out=process.argv[2],s=fs.readFileSync('forth/forth/engine.fth','utf8');
const marker='bottomdone: lda READY';if(!s.includes(marker))throw Error('atomic bottom IRQ changed');
fs.writeFileSync(out+'/engine.fth',s.replace('CODE IRQ\n','CODE BG_IRQ_CALL\n  jmp ($7F2D)\nEND-CODE\nCODE IRQ\n').replace(marker,'bottomdone: jsr BG_IRQ_CALL\n  lda READY'));
const body=fs.readFileSync('forth/forth/olmec-draw.fth','utf8'),header=body.indexOf('\\ The fixed instruction bytes'),fixed=body.indexOf('\\ Fixed entry points:');
if(header<0||fixed<header)throw Error('missing overlay bank boundary');
fs.writeFileSync(out+'/body-header.fth','HIDE\n'+body.slice(0,header));
const prep=body.slice(header,fixed);
if((prep.match(/jsr FETCH_TILE/g)||[]).length!==1||!prep.includes('oldpart: jsr SELECT_DATA')||!prep.includes('CODE BG_RESTORE_ROW_PTR'))throw Error('overlay restoration access changed');
const tallPrep=prep.replace('jsr FETCH_TILE','jsr TALL_FETCH_TILE').replace('oldpart: jsr SELECT_DATA','oldpart: lda #2\n  sta MAPPER_BANK\n  sta $5116')
  .replace('adc #$69','adc #$C9').replace('ora #$C0','ora #$D4').replace('lda $C400,y','lda $D800,y');
fs.writeFileSync(out+'/body-prep.fth','HEX HIDE\n'+tallPrep);
fs.writeFileSync(out+'/body-fixed.fth','HEX\n'+body.slice(fixed));
// Reuse the exact existing mailbox/OAM fixture and the tall loader.
const common=fs.readFileSync('forth/forth/overlay-test.fth','utf8');
const begin=common.indexOf('CODE BD_MAP'),end=common.indexOf('CODE BD_NMI'),finish=common.indexOf(': BD-STEP');
if(begin<0||end<begin||finish<end)throw Error('overlay fixture changed');
const loader=fs.readFileSync('forth/forth/tall-room-demo.fth','utf8').match(/\\ TALL-LOADER-BEGIN\n([^]*?)\\ TALL-LOADER-END/);
if(!loader)throw Error('tall loader changed');
fs.writeFileSync(out+'/common.fth',common.slice(0,begin)+loader[1]+common.slice(end,finish)+'DECIMAL\n');
let linker=fs.readFileSync('forth/tools/cross.js','utf8').replaceAll("__dirname, '../stitch'",JSON.stringify(process.cwd()+'/forth/stitch'));
function change(a,b){if(!linker.includes(a))throw Error('overlay linker: '+a);linker=linker.replace(a,b);}
change("require('./asm')",'require('+JSON.stringify(path.resolve('forth/tools/asm'))+')');
change('const org = () => ORG + here;', 'const org = () => ORG + here - (now === 3 ? 0x2000 : 0);');
change('const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG);','const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG + (now === 3 ? 0x2000 : 0));');
change('in bank 30','in overlay/tall bank 90');
change('hex(w.xt + 2 - (w.xt < 0xC000 ? ORG : w.xt < 0xE000 ? 0xC000 - 30 * 0x2000 : 0x8000))','hex(bank.includes(w.source) ? 90 * 0x2000 + w.xt + 2 - 0xA000 : w.xt + 2 - (w.xt < 0xC000 ? ORG : w.xt < 0xE000 ? 0xC000 - 30 * 0x2000 : 0x8000))');
fs.writeFileSync(out+'/link.js',linker);
NODE
F=forth/forth
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node "$OUT/link.js" --release --bank "$OUT/body-header.fth" --bank "$OUT/tall-render.fth" --bank "$OUT/body-prep.fth" forth/vm/6502.hex "$OUT/vm.bin" "$OUT/overlay.img" \
  "$F/core.fth" "$F/lang.fth" "$OUT/engine.fth" "$F/area-load.fth" "$F/test-hud.fth" "$F/tall-map.fth" \
  "$OUT/body-header.fth" "$OUT/tall-render.fth" "$F/tall-map-call.fth" "$OUT/body-prep.fth" "$OUT/body-fixed.fth" \
  "$OUT/overlay-addresses.fth" "$OUT/common.fth" "$F/shake-test-request.fth" "$F/overlay-tall-test.fth"
node - "$OUT" <<'NODE'
const fs=require('fs'),out=process.argv[2],file=out+'/overlay-data.bin';
const symbols=Object.fromEntries(fs.readFileSync(out+'/overlay.sym','utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
for(const name of ['MOD30','PUT_COL','SCROLL_REGS','LOOK_PTR','QUEUE_RECORD','SELECT_DATA','RAM_ALIAS','NMI','IRQ','TALL_WRITE','TALL_CELL_PTR','TALL-CALL','BG_BOTTOM','BG_NMI','BG-BEGIN','BG-PART','BG-ARM','BD_NMI']){
  const a=symbols[name];if(a===undefined||(a>=0xA000&&a<0xE000))throw Error('combined fixed helper is not fixed: '+name);
}
for(const name of ['TALL_FETCH_TILE','TALL_DISPATCH','BG_OCCLUDED','BG_BUILD_PART']){
  const a=symbols[name];if(a<0xa000||a>=0xc000||a===undefined)throw Error('combined helper missing from bank 90: '+name);
}
const data=Buffer.alloc((90-2)*8192),bank=fs.readFileSync(out+'/overlay.bank');fs.readFileSync(file).copy(data);
bank.copy(data,(90-3)*8192);fs.writeFileSync(file,data);fs.unlinkSync(out+'/overlay.bank');
console.log('Combined helper bank 90: '+bank.length+' bytes');
NODE
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/overlay.nes" "$OUT/vm.bin" "$OUT/overlay.img" "$OUT/overlay.chr" "$OUT/overlay-data.bin"
