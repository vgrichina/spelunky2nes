#!/bin/sh
# build/mines.nes and build/mines.html: the mines to play, made on the NES, with the real art.
# The engine, the hero and the sound player are taken as last committed; with --work, as they lie in the folder.
set -eu
cd "$(dirname "$0")/.."
OUT=build/levels/game
SRC=$OUT/src
mkdir -p "$SRC" "$OUT/art"
sh forth/gen.sh
FILES="forth/forth/core.fth forth/forth/lang.fth forth/forth/engine.fth forth/forth/objects.fth forth/forth/draw.fth forth/forth/collide.fth forth/forth/hero.fth forth/forth/mobs.fth forth/forth/mobs-call.fth forth/forth/sound.fth forth/forth/music.fth forth/vm/6502.hex
  compiler/sound-bank.js compiler/sound-render.js compiler/sound-catalog.js compiler/gml-tables.js compiler/kinds.js compiler/mobs-tables.js compiler/mobs-bank.js reference/hero-tables.js reference/world.js reference/hero.js reference/gml-hero.js reference/hero-map.js reference/creatures.js forth/tools/pack-frames.js player/apu.js"
for f in $FILES; do
  mkdir -p "$SRC/$(dirname "$f")"
  if [ "${1:-}" = --work ]; then cp "$f" "$SRC/$f"; else git show "HEAD:./$f" > "$SRC/$f"; fi
done
# the rules that the test compares with: the same state as all the rest
mkdir -p "$SRC/reference"
echo "module.exports = require('../../../../../reference/gen');" > "$SRC/reference/gen.js"
echo "module.exports = require('../../../../../compiler/things');" > "$SRC/compiler/things.js"
# one state of the art for the ROM and its test, as the art may be built again meanwhile
for f in looks.json looks.bin pal.bin chr.bin hud.bin schr.bin schr-1.bin schr-2.bin schr-3.bin frames.bin frames-1.bin frames-2.bin frames-3.bin hud.json sprites.json \
  notice.chr notice.nam notice.exram title.chr title.nam title.exram transition.chr transition.nam transition.exram gameover.chr gameover.nam gameover.exram creature-states.json; do
  cp "build/art/mines/$f" "$OUT/art/"
done
node forth/tools/hex.js "$SRC/forth/vm/6502.hex" "$OUT/vm.bin" F000
node "$SRC/compiler/sound-bank.js" build/sound/effects.bin "$OUT" build/sound
node compiler/game-bank.js "$OUT/art" build/levels/forth/gen-banks.bin "$OUT" "$OUT" "$SRC"
F="$SRC/forth/forth"
G=forth/forth
# the creatures' bank, as forth/mobs.sh makes it
M=$OUT/mobs
mkdir -p "$M"
node "$SRC/compiler/mobs-tables.js" "$M/mobs-tables.fth"
{ echo HEX; grep -E '^[0-9A-F]+ CONSTANT H_' "$F/hero.fth"; } > "$M/hero-names.fth"
echo ": MAIN HOME MOBS_INIT MOBS_STEP ;" > "$M/mobs-main.fth"
node forth/tools/cross.js --release --bank "$M/mobs-tables.fth" --bank "$F/mobs.fth" "$SRC/forth/vm/6502.hex" "$OUT/vm.bin" "$M/mobs.img" \
  "$F/core.fth" "$F/lang.fth" "$F/engine.fth" "$F/collide.fth" "$F/objects.fth" "$F/draw.fth" "$M/hero-names.fth" "$M/mobs-tables.fth" "$F/mobs.fth" "$M/mobs-main.fth"
node "$SRC/compiler/mobs-bank.js" "$M"
# the engine and the hero fill the 16 KB at 8000; the sound player and what the game needs on the fixed side go around the VM; the rest is bank 21
node forth/tools/cross.js --release --high "$F/sound.fth" --high "$F/music.fth" --high $G/game-base.fth --top "$F/objects.fth" --top $G/game-draw.fth --top $G/game.fth --top "$F/mobs-call.fth" \
  --bank "$OUT/cold-data.fth" --bank $G/game-hero.fth --bank $G/game-rules.fth --bank $G/game-anim.fth --bank $G/game-mobs.fth --bank $G/game-levels.fth --bank $G/game-step.fth \
  "$SRC/forth/vm/6502.hex" "$OUT/vm.bin" "$OUT/game.img" "$F/core.fth" "$F/lang.fth" "$F/engine.fth" "$F/collide.fth" "$F/objects.fth" "$F/draw.fth" \
  "$OUT/hero-tables.fth" "$F/hero.fth" "$F/sound.fth" "$F/music.fth" "$F/mobs-call.fth" "$OUT/game-data.fth" $G/game-base.fth $G/game-draw.fth \
  "$OUT/cold-data.fth" $G/game-hero.fth $G/game-rules.fth $G/game-anim.fth $G/game-mobs.fth $G/game-step.fth $G/game-levels.fth $G/game.fth
node compiler/game-bank.js --code "$OUT" "$M/mobs-15.bin"
node forth/tools/nes.js "$OUT/game.nes" "$OUT/vm.bin" "$OUT/game.img" "$OUT/chr.bin" "$OUT/data.bin"
cp "$OUT/game.nes" build/mines.nes
node player/build.js build/mines.nes build/mines.html
