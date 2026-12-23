#!/bin/sh
set -eu
cd "$(dirname "$0")"
OUT=../build/engine/forth
DEMO=forth/demo.fth
LOADER_FLAGS=
LOADER_FILES=
if [ "${1:-}" = --rows ]; then
  ROWS=$2
  LOADER_FLAGS="--bank forth/area-load.fth"
  LOADER_FILES="forth/area-test-home.fth forth/area-load.fth"
  OUT=../build/engine/level-$ROWS
  DEMO=$OUT/level-demo.fth
  mkdir -p "$OUT"
  node tools/test-art.js "$OUT" --rows "$ROWS"
  node - "$DEMO" "$ROWS" <<'NODE'
const fs=require('fs'),file=process.argv[2],rows=Number(process.argv[3]),hex=n=>n.toString(16).toUpperCase();
let source=fs.readFileSync('forth/demo.fth','utf8');
// The expanded fixture's two source planes fit independently in the data
// bank. Copy the entire reserved 2310-byte planes, including the last row.
source=source.replace(/CODE TEST_MAP[^]*?END-CODE/, `CODE TEST_MAP
  ldy #0
loop:
  .rep 9
  lda $C600+I*256,y
  sta KIND+I*256,y
  lda $D000+I*256,y
  sta LOOK+I*256,y
  .end
  iny
  bne loop
  .rep 6
  lda $CF00+I
  sta KIND+$900+I
  lda $D900+I
  sta LOOK+$900+I
  .end
  lda #0
  sta THINGS
  rts
END-CODE`);
source=source.replace('2A COLS C! 22 ROWS C!\n  1A0 MAXX ! 150 MAXY !\n  160 MAXLX ! 130 MAXLY !','HOME '+hex(rows)+' LEVEL-ROWS DROP');
fs.writeFileSync(file,source);
NODE
else
  mkdir -p "$OUT"
  node tools/test-art.js "$OUT"
fi
mkdir -p "$OUT"
node tools/hex.js vm/6502.hex "$OUT/vm.bin" F000
node tools/cross.js --release $LOADER_FLAGS vm/6502.hex "$OUT/vm.bin" "$OUT/level.img" forth/core.fth forth/lang.fth forth/engine.fth $LOADER_FILES forth/test-hud.fth "$DEMO"
node tools/nes.js "$OUT/level.nes" "$OUT/vm.bin" "$OUT/level.img" "$OUT/test.chr" "$OUT/test-data.bin"
