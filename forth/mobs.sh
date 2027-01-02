#!/bin/sh
# The creatures' PRG banks 15, 16, 17, 23 and 24, build/mobs/mobs-15.bin and so on, and a ROM that only steps them, mobs.nes, for player/test/mobs.js.
# Engine, things and hero are taken as last committed.
set -eu
cd "$(dirname "$0")/.."
OUT=build/mobs
SRC=$OUT/src
mkdir -p "$SRC"
for f in core lang engine collide objects hero; do cp "forth/forth/$f.fth" "$SRC/$f.fth"; done
node forth/tools/hex.js forth/vm/6502.hex "$OUT/vm.bin" F000
for N in 15 16 17 23 24; do node compiler/mobs-tables.js "$OUT/mobs-tables-$N.fth" $N; done
# only the addresses of the hero's variables, from the file as it lies here: the test steps the hero of the reference as it lies here
{ echo HEX; grep -E '^[0-9A-F]+ CONSTANT H_' forth/forth/hero.fth; } > "$OUT/hero-names.fth"
# what lies in which bank, and its doors: forth/creatures.fth
node forth/tools/cross.js --load forth/creatures.fth forth/vm/6502.hex "$OUT/vm.bin" "$OUT/load"
node forth/tools/cross.js --release --root MT_ANGER_FAR --root MT_TOUCH --root MT_CAVE_BLOW --root MT_KEEPER_SIDE forth/vm/6502.hex "$OUT/vm.bin" "$OUT/mobs-test.img" \
  "$SRC/core.fth" "$SRC/lang.fth" "$SRC/engine.fth" "$SRC/collide.fth" "$SRC/objects.fth" "$OUT/hero-names.fth" forth/forth/mobs-call.fth forth/forth/mobs-test-hits.fth forth/forth/mobs-items.fth forth/forth/mobs-rock.fth forth/forth/mobs-test.fth "$OUT/mobs-tables-24.fth" forth/forth/mobs.fth forth/forth/mobs-common.fth forth/forth/mobs-big.fth forth/forth/mobs-drop.fth forth/forth/mobs-giant.fth forth/forth/mobs-test-touch.fth forth/forth/mobs-test-main.fth
rm -f "$OUT/mobs-test.bank"
node compiler/mobs-bank.js "$OUT"
node forth/tools/nes.js "$OUT/mobs.nes" "$OUT/vm.bin" "$OUT/mobs-test.img" forth/chr/font.chr "$OUT/mobs-data.bin"
