#!/bin/sh
# build/mines.nes and build/mines.html: caves made on the NES with the real art.
# The engine and the sound player are taken as last committed; with --work, as they lie in the folder.
set -eu
cd "$(dirname "$0")/.."
OUT=build/levels/game
SRC=$OUT/src
mkdir -p "$SRC" "$OUT/art"
sh forth/gen.sh
FILES="forth/forth/core.fth forth/forth/lang.fth forth/forth/engine.fth forth/forth/sound.fth forth/forth/music.fth forth/vm/6502.hex
  compiler/sound-bank.js compiler/sound-render.js compiler/sound-catalog.js compiler/gml-tables.js player/apu.js"
for f in $FILES; do
  mkdir -p "$SRC/$(dirname "$f")"
  if [ "${1:-}" = --work ]; then cp "$f" "$SRC/$f"; else git show "HEAD:./$f" > "$SRC/$f"; fi
done
# game.fth has the interrupt and calls the engine's from there
sed 's/^CODE NMI$/CODE ENGINE_NMI/' "$SRC/forth/forth/engine.fth" > "$SRC/engine-game.fth"
grep -q '^CODE ENGINE_NMI$' "$SRC/engine-game.fth"
# one state of the art for the ROM and its test, as the art may be built again meanwhile
for f in looks.json looks.bin dark-looks.bin pal.bin dark-pal.bin chr.bin hud.bin schr.bin schr-1.bin schr-2.bin schr-3.bin frames.bin sprites.json \
  notice.chr notice.nam notice.exram title.chr title.nam title.exram transition.chr transition.nam transition.exram gameover.chr gameover.nam gameover.exram; do
  cp "build/art/mines/$f" "$OUT/art/"
done
node forth/tools/hex.js "$SRC/forth/vm/6502.hex" "$OUT/vm.bin" F000
node "$SRC/compiler/sound-bank.js" build/sound/effects.bin "$OUT" build/sound
node compiler/game-bank.js "$OUT/art" build/levels/forth/gen-banks.bin "$OUT" "$OUT"
node forth/tools/cross.js --release "$SRC/forth/vm/6502.hex" "$OUT/vm.bin" "$OUT/game.img" "$SRC/forth/forth/core.fth" "$SRC/forth/forth/lang.fth" "$SRC/engine-game.fth" \
  "$SRC/forth/forth/sound.fth" "$SRC/forth/forth/music.fth" "$OUT/game-data.fth" forth/forth/game.fth
node forth/tools/nes.js "$OUT/game.nes" "$OUT/vm.bin" "$OUT/game.img" "$OUT/chr.bin" "$OUT/data.bin"
cp "$OUT/game.nes" build/mines.nes
node player/build.js build/mines.nes build/mines.html
