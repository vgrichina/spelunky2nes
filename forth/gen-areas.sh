#!/bin/sh
# The generator of levels 5-16: build/gen-areas/gen-areas.bin, banks 32-39, and a ROM that only runs it, gen-areas.nes
set -eu
cd "$(dirname "$0")"
OUT=${GEN_AREAS_OUT:-../build/gen-areas}
mkdir -p "$OUT"
node tools/hex.js vm/6502.hex "$OUT/vm.bin" F000
# what the mines' generator has already
node ../compiler/gen-tables.js ../build/orig ../build/art/mines/looks.json "$OUT/mines.fth"
node ../compiler/gen-pick.js "$OUT/mines.fth" "$OUT/lists.fth" CHAIN_ODDS CHAIN_THING IN_ALCOVE IN_TUNNEL IN_OPEN \
  PRIZE_ODDS PRIZE PRIZES BURIED GOODS IDOL_ROWS IDOL_UP IDOL_LEFT IDOL_WIDE
node ../compiler/gen-pick.js forth/gen.fth "$OUT/head.fth" --constants '^(HEAD |7AA0 |[0-9A-F]{2} CONSTANT )'
node ../compiler/gen-pick.js forth/gen.fth "$OUT/rolls.fth" ROLL BELOW ROLLN RAND FLAG
node ../compiler/gen-pick.js forth/gen.fth "$OUT/words.fth" 'ODDS?' AT-CELL THING! 'PRIZE?' GOOD SHOPLOOK FIRSTITEM NEXTITEM 'HAVE?' GUARD \
  ROOMAT HERE-ROOM 'IN?' 'FREE?' GO SIDEWAYS MAKE-PATH 'SIDE?' 'SHOP?' SHOPS PLACE-SHOP MAKE-SHOP \
  BOMBS WEAPONS CLOTHES RARITIES SUPPLIES OFFER SHOP-ITEM
part() { # name area words
  echo ": MAIN HOME $3 ;" > "$OUT/$1-main.fth"
  FILES="$OUT/$2.fth $OUT/lists.fth $OUT/head.fth $OUT/rolls.fth forth/gen-areas.fth $OUT/words.fth"
  [ "$2" = way ] || [ "$2" = plan ] || FILES="$FILES forth/gen-shared.fth"
  FILES="$FILES forth/gen-$2.fth"
  BANKS=""
  for f in $FILES; do BANKS="$BANKS --bank $f"; done
  node tools/cross.js --release $BANKS vm/6502.hex "$OUT/vm.bin" "$OUT/$1.img" forth/core.fth $FILES "$OUT/$1-main.fth"
}
for a in way plan jungle ice temple; do node ../compiler/gen-areas-tables.js ../build/orig ../build/art $a "$OUT/$a.fth"; done
part way way "DOOR PHASE-WAY"
part plan plan PHASE-PLAN
part jungle-fill jungle PHASE-FILL
part jungle-life jungle PHASE-LIFE
part ice-fill ice PHASE-FILL
part ice-life ice PHASE-LIFE
part temple-fill temple PHASE-FILL
part temple-life temple PHASE-LIFE
# level 16 has a small generator of its own, behind the ice's inhabitants
node ../compiler/gen-olmec-tables.js ../build/orig ../build/art "$OUT/olmec.fth"
node ../compiler/gen-pick.js "$OUT/lists.fth" "$OUT/olmec-lists.fth" BURIED
node ../compiler/gen-pick.js forth/gen-areas.fth "$OUT/olmec-start.fth" --constants '^[0-9A-F]+ CONSTANT ' CHANCE SEEDED PUTAT PUT
node ../compiler/gen-areas-bank.js --pad "$OUT" ice-life PHASE-LIFE "$OUT/olmec-pad.fth"
echo ": MAIN HOME PAD PHASE-38 ;" > "$OUT/olmec-main.fth"
BANKS="" FILES="$OUT/olmec-pad.fth $OUT/olmec.fth $OUT/olmec-lists.fth $OUT/head.fth $OUT/rolls.fth $OUT/olmec-start.fth forth/gen-olmec.fth"
for f in $FILES; do BANKS="$BANKS --bank $f"; done
node tools/cross.js --release $BANKS vm/6502.hex "$OUT/vm.bin" "$OUT/olmec.img" forth/core.fth $FILES "$OUT/olmec-main.fth"
node ../compiler/gen-areas-bank.js "$OUT" 32:way:PHASE-WAY 33:jungle-fill:PHASE-FILL 34:plan:PHASE-PLAN 37:jungle-life:PHASE-LIFE \
  35:ice-fill:PHASE-FILL 38:ice-life:PHASE-LIFE 38+:olmec:PHASE-38 36:temple-fill:PHASE-FILL 39:temple-life:PHASE-LIFE
node tools/cross.js --release vm/6502.hex "$OUT/vm.bin" "$OUT/gen-areas.img" forth/core.fth forth/gen-areas-demo.fth
node tools/nes.js --prg 1024 --ram 32 "$OUT/gen-areas.nes" "$OUT/vm.bin" "$OUT/gen-areas.img" chr/font.chr "$OUT/gen-areas-data.bin"
# the same with the engine's interrupt and the music on, for player/test/gen-areas-sound.js
node ../compiler/sound-bank.js ../build/sound/effects.bin "$OUT" ../build/sound > /dev/null
node -e "const fs=require('fs'),d='$OUT/',a=fs.readFileSync(d+'gen-areas-data.bin');fs.readFileSync(d+'sound-data.bin').copy(a);fs.writeFileSync(d+'gen-sound-data.bin',a)"
node tools/cross.js --release vm/6502.hex "$OUT/vm.bin" "$OUT/gen-sound.img" forth/core.fth forth/lang.fth forth/engine.fth forth/sound.fth forth/music.fth forth/gen-areas-demo.fth forth/gen-areas-sound.fth
node tools/nes.js --prg 1024 --ram 32 "$OUT/gen-sound.nes" "$OUT/vm.bin" "$OUT/gen-sound.img" chr/font.chr "$OUT/gen-sound-data.bin"
