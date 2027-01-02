#!/bin/sh
# Original geometric overlay fixture, 42x55 cells, region 2 and 32 KB RAM.
set -eu
cd "$(dirname "$0")/.."
OUT=build/engine/olmec-draw
mkdir -p "$OUT"
node forth/tools/test-art.js "$OUT" --rows 55
node forth/tools/overlay-test-art.js "$OUT"
# Optional IRQ integration and A000 helper bank in private generated sources.
# The ordinary engine and linker remain untouched.
node - "$OUT" <<'NODE'
const fs=require('fs'),path=require('path'),out=process.argv[2],s=fs.readFileSync('forth/forth/engine.fth','utf8');
const marker='bottomdone: lda READY';if(!s.includes(marker))throw Error('atomic bottom IRQ changed');
fs.writeFileSync(out+'/engine.fth',s.replace('CODE IRQ\n','CODE BG_IRQ_CALL\n  jmp ($7F2D)\nEND-CODE\nCODE IRQ\n').replace(marker,'bottomdone: jsr BG_IRQ_CALL\n  lda READY'));
const body=fs.readFileSync('forth/forth/olmec-draw.fth','utf8'),i=body.indexOf('\\ Fixed entry points:');
if(i<0)throw Error('missing overlay bank boundary');
fs.writeFileSync(out+'/body-prep.fth','HIDE\n'+body.slice(0,i));
fs.writeFileSync(out+'/body-fixed.fth','HEX\n'+body.slice(i));
let linker=fs.readFileSync('forth/tools/cross.js','utf8').replaceAll("__dirname, '../stitch'",JSON.stringify(process.cwd()+'/forth/stitch'));
function change(a,b){if(!linker.includes(a))throw Error('overlay linker: '+a);linker=linker.replace(a,b);}
change("require('./asm')",'require('+JSON.stringify(path.resolve('forth/tools/asm'))+')');
change('const org = () => ORG + here;', 'const org = () => ORG + here - (now === 3 ? 0x2000 : 0);');
change('const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG);','const cellAt = (a, n) => img.writeUInt16LE(n, a - ORG + (now === 3 ? 0x2000 : 0));');
change('in bank 30','in overlay bank 90');
change('hex(w.xt + 2 - (w.xt < 0xC000 ? ORG : w.xt < 0xE000 ? 0xC000 - 30 * 0x2000 : 0x8000))','hex(bank.includes(w.source) ? 90 * 0x2000 + w.xt + 2 - 0xA000 : w.xt + 2 - (w.xt < 0xC000 ? ORG : w.xt < 0xE000 ? 0xC000 - 30 * 0x2000 : 0x8000))');
fs.writeFileSync(out+'/link.js',linker);
NODE
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
node "$OUT/link.js" --release --bank "$OUT/body-prep.fth" forth/vm/6502.hex "$OUT/vm.bin" "$OUT/overlay.img" \
  forth/forth/core.fth forth/forth/lang.fth "$OUT/engine.fth" forth/forth/area-load.fth forth/forth/test-hud.fth \
  "$OUT/body-prep.fth" "$OUT/body-fixed.fth" "$OUT/overlay-addresses.fth" forth/forth/overlay-test.fth
node - "$OUT" <<'NODE'
const fs=require('fs'),out=process.argv[2],file=out+'/overlay-data.bin';
const symbols=Object.fromEntries(fs.readFileSync(out+'/overlay.sym','utf8').trim().split('\n').map(l=>[l.slice(5),parseInt(l,16)]));
for(const name of ['MOD30','FETCH_TILE','SELECT_DATA','RAM_ALIAS','NMI','IRQ','BG_BOTTOM','BG_NMI','BG-BEGIN','BG-PART','BG-ARM']){const a=symbols[name];if(a===undefined||(a>=0xA000&&a<0xE000))throw Error('Overlay fixed helper is not fixed: '+name);}
const data=Buffer.alloc((90-2)*8192);fs.readFileSync(file).copy(data);fs.readFileSync(out+'/overlay.bank').copy(data,(90-3)*8192);fs.writeFileSync(file,data);fs.unlinkSync(out+'/overlay.bank');
NODE
node forth/tools/nes.js --prg 1024 --ram 32 "$OUT/overlay.nes" "$OUT/vm.bin" "$OUT/overlay.img" "$OUT/overlay.chr" "$OUT/overlay-data.bin"
