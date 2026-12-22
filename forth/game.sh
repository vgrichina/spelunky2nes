#!/bin/sh
# build/mines.nes and build/mines.html: the mines to play, made on the NES, with the real art.
# The engine, the hero and the sound player are taken as last committed; with --work, as they lie in the folder.
set -eu
cd "$(dirname "$0")/.."
OUT=build/levels/game
SRC=$OUT/src
mkdir -p "$SRC" "$OUT/art"
sh forth/gen.sh
FILES="forth/forth/core.fth forth/forth/lang.fth forth/forth/engine.fth forth/forth/objects.fth forth/forth/draw.fth forth/forth/collide.fth forth/forth/hero.fth forth/forth/sound.fth forth/forth/music.fth forth/vm/6502.hex
  compiler/sound-bank.js compiler/sound-render.js compiler/sound-catalog.js compiler/gml-tables.js compiler/kinds.js reference/hero-tables.js forth/tools/pack-frames.js player/apu.js"
for f in $FILES; do
  mkdir -p "$SRC/$(dirname "$f")"
  if [ "${1:-}" = --work ]; then cp "$f" "$SRC/$f"; else git show "HEAD:./$f" > "$SRC/$f"; fi
done
# the test follows the committed rules, also with --work; without git (tools/check.js) those of the folder
mkdir -p "$SRC/reference"
for f in world hero gml-hero hero-map creatures; do
  git show "HEAD:./reference/$f.js" > "$SRC/reference/$f.js" 2>/dev/null || cp "reference/$f.js" "$SRC/reference/"
done
echo "module.exports = require('../../../../../reference/gen');" > "$SRC/reference/gen.js"
echo "module.exports = require('../../../../../compiler/things');" > "$SRC/compiler/things.js"
# one state of the art for the ROM and its test, as the art may be built again meanwhile
for f in looks.json looks.bin dark-looks.bin pal.bin dark-pal.bin chr.bin hud.bin schr.bin schr-1.bin schr-2.bin schr-3.bin frames.bin frames-1.bin frames-2.bin frames-3.bin hud.json sprites.json \
  notice.chr notice.nam notice.exram title.chr title.nam title.exram transition.chr transition.nam transition.exram gameover.chr gameover.nam gameover.exram; do
  cp "build/art/mines/$f" "$OUT/art/"
done
node forth/tools/hex.js "$SRC/forth/vm/6502.hex" "$OUT/vm.bin" F000
node "$SRC/compiler/sound-bank.js" build/sound/effects.bin "$OUT" build/sound
node compiler/game-bank.js "$OUT/art" build/levels/forth/gen-banks.bin "$OUT" "$OUT" "$SRC"
# the engine and the hero fill the 16 KB at 8000; the sound player and the game go around the VM
F="$SRC/forth/forth"
node forth/tools/cross.js --release --high "$F/sound.fth" --high "$F/music.fth" --high "$OUT/game-data.fth" --high forth/forth/game-hero.fth --top forth/forth/game-draw.fth --top forth/forth/game.fth \
  "$SRC/forth/vm/6502.hex" "$OUT/vm.bin" "$OUT/game.img" "$F/core.fth" "$F/lang.fth" "$F/engine.fth" "$F/objects.fth" "$F/draw.fth" "$F/collide.fth" \
  "$OUT/hero-tables.fth" "$F/hero.fth" "$F/sound.fth" "$F/music.fth" "$OUT/game-data.fth" forth/forth/game-hero.fth forth/forth/game-anim.fth forth/forth/game-draw.fth forth/forth/game.fth
node forth/tools/nes.js "$OUT/game.nes" "$OUT/vm.bin" "$OUT/game.img" "$OUT/chr.bin" "$OUT/data.bin"
cp "$OUT/game.nes" build/mines.nes
node player/build.js build/mines.nes build/mines.html
