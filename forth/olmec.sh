#!/bin/sh
# Olmec's logic, PRG bank 88: build/olmec-fight/olmec-88.bin, and his test ROM with the real pictures, olmec-fight.nes, for player/test/olmec-fight.js.
# The drawing is built as forth/olmec-tall-test.sh does it: that file with our art and our test in the place of its own. OLMEC_OUT: another place.
set -eu
cd "$(dirname "$0")/.."
OUT=${OLMEC_OUT:-build/olmec-fight}
F=forth/forth
mkdir -p "$OUT"
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
{ echo HEX; grep -E '^[0-9A-F]+ CONSTANT H_' "$F/hero.fth"; echo DECIMAL; } > "$OUT/hero-names.fth"
node compiler/olmec-logic.js tables "$OUT/olmec-tables.fth" build/art/olmec/looks.json
{ echo HEX; echo '70D9 CONSTANT MDIRTY'; } > "$OUT/olmec-names.fth"
echo ": MAIN HOME OLDOOR ;" > "$OUT/olmec-main.fth"
node forth/tools/cross.js --release --bank "$OUT/olmec-tables.fth" --bank "$F/olmec.fth" forth/vm/6502.hex "$OUT/vm.bin" "$OUT/olmec.img" \
  "$F/core.fth" "$F/lang.fth" "$F/engine.fth" "$F/collide.fth" "$F/objects.fth" "$OUT/hero-names.fth" "$OUT/olmec-names.fth" "$OUT/olmec-tables.fth" "$F/olmec.fth" "$OUT/olmec-main.fth"
node compiler/olmec-logic.js pack "$OUT/olmec.bank" "$OUT/olmec.sym" "$OUT/olmec-88.bin"
if [ "${1:-}" = --logic-only ]; then exit 0; fi
node compiler/olmec-pack.js build/orig build/art/olmec "$OUT/pack" > /dev/null # of today's art: build/olmec may be older than it
{ cat "$F/collide.fth" "$F/objects.fth" "$F/draw.fth"; cat "$OUT/hero-names.fth"; echo 'HEX 70D9 CONSTANT MDIRTY 6D4 CONSTANT SACTIVE VARIABLE MOBS_HOME DECIMAL';
  sed -n '/^CODE MOBS_BANK /,/^END-CODE/p' "$F/mobs-call.fth"; } > "$OUT/fight-names.fth"
sed '/^: EFFECT/q' "$F/olmec-fight-test.fth" | sed 's/^: EFFECT.*//' > "$OUT/fight-head.fth"
{ echo HEX; sed -n '/^: EFFECT/,/^: SHAKE/p' "$F/olmec-fight-test.fth"; } > "$OUT/fight-stubs.fth"
{ echo HEX; sed '1,/^: SHAKE/d' "$F/olmec-fight-test.fth"; } > "$OUT/fight-main.fth"
node - "$OUT" <<'NODE'
const fs=require('fs'),out=process.argv[2];let sh=fs.readFileSync('forth/olmec-tall-test.sh','utf8');
const swap=(a,b)=>{if(sh.split(a).length!==2)throw Error('forth/olmec-tall-test.sh has changed: '+a);sh=sh.replace(a,()=>b);};
swap('cd "$(dirname "$0")/.."',':');swap('OUT=build/engine/olmec-tall','OUT='+out);
swap('node forth/tools/test-art.js "$OUT" --rows 55','node forth/tools/olmec-fight-art.js "$OUT"');swap('node forth/tools/overlay-test-art.js "$OUT"',':');
swap('fs.writeFileSync(out+\'/common.fth\',common.slice(0,begin)+loader[1]+common.slice(end,finish)+\'DECIMAL\\n\');','fs.writeFileSync(out+\'/common.fth\',\'HEX\\n\'+loader[1]+\'DECIMAL\\n\');');
sh=sh.replace('"$F/shake-test-request.fth" ',''); // the shaking has a test of its own
swap('"$OUT/overlay-addresses.fth" "$OUT/common.fth" "$F/overlay-tall-test.fth"','"$OUT/overlay-addresses.fth" "$OUT/common.fth" "$OUT/fight-names.fth" "$OUT/fight-head.fth" "$OUT/fight-stubs.fth" "$F/olmec-call.fth" "$OUT/fight-sprites.fth" "$OUT/fight-main.fth"');
swap(",'BD_NMI']",']');
swap('const data=Buffer.alloc((90-2)*8192),','const data=Buffer.alloc((118-2)*8192),');
fs.writeFileSync(out+'/build.sh',sh);
NODE
sh "$OUT/build.sh"
mv "$OUT/overlay.nes" "$OUT/olmec-fight.nes"
