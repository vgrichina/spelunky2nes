#!/bin/sh
# build/mines.nes and build/mines.html: the mines to play, made on the NES, with the real art.
# The engine, the hero, the creatures and the sound player are taken as last committed; with --work, as they lie in the folder;
# with --mobs only the creatures' files as they lie in the folder.
set -eu
cd "$(dirname "$0")/.."
OUT=build/levels/game
SRC=$OUT/src
mkdir -p "$SRC" "$OUT/art"
sh forth/gen.sh
FILES="forth/forth/core.fth forth/forth/lang.fth forth/forth/engine.fth forth/forth/objects.fth forth/forth/draw.fth forth/forth/collide.fth forth/forth/hero.fth forth/mobs.sh forth/chr/font.chr forth/forth/sound.fth forth/forth/music.fth forth/vm/6502.hex
  compiler/sound-bank.js compiler/sound-render.js compiler/sound-catalog.js compiler/gml-tables.js compiler/kinds.js compiler/mobs-tables.js compiler/mobs-bank.js reference/hero-tables.js reference/world.js reference/hero.js reference/gml-hero.js reference/hero-map.js reference/creatures.js forth/tools/pack-frames.js player/apu.js"
case "${1:-}" in
  --work | --mobs) MOBS=$(ls forth/forth/mobs*.fth) ;;
  *) MOBS=$(git ls-tree --name-only HEAD forth/forth/ | grep '/mobs[^/]*\.fth$') ;;
esac
for f in $FILES $MOBS; do
  mkdir -p "$SRC/$(dirname "$f")"
  case "${1:-}:$f" in
    --work:* | --mobs:*/mobs*) cp "$f" "$SRC/$f" ;;
    *) git show "HEAD:./$f" > "$SRC/$f" ;;
  esac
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
# the creatures' banks: forth/mobs.sh, with this state of all files and in this folder
M=$OUT/mobs
mkdir -p "$M"
sed -e '/^cd /d' -e "s#^OUT=.*#OUT=$M#" -e "s#git show \"HEAD:./forth/forth/#cat \"$F/#" -e "s#\([ \"]\)forth/forth/#\1$F/#g" -e "s#\([ \"]\)forth/vm/#\1$SRC/forth/vm/#g" \
  -e "s#\([ \"]\)compiler/#\1$SRC/compiler/#g" "$SRC/forth/mobs.sh" > "$M/make.sh"
grep -v '^#' "$M/make.sh" | grep -q 'git \|"HEAD' && { echo "forth/mobs.sh has changed: see its use in forth/game.sh"; exit 1; }
sh "$M/make.sh"
# the engine and the hero fill the 16 KB at 8000; the sound player and what the game needs on the fixed side go around the VM; the rest is bank 21
node forth/tools/cross.js --release --high "$F/sound.fth" --high "$F/music.fth" --high $G/game-base.fth --top "$F/objects.fth" --top $G/game-draw.fth --top $G/game.fth --top "$F/mobs-call.fth" \
  --bank "$OUT/cold-data.fth" --bank $G/game-hero.fth --bank $G/game-rules.fth --bank $G/game-anim.fth --bank $G/game-mobs.fth --bank $G/game-levels.fth --bank $G/game-step.fth \
  "$SRC/forth/vm/6502.hex" "$OUT/vm.bin" "$OUT/game.img" "$F/core.fth" "$F/lang.fth" "$F/engine.fth" "$F/collide.fth" "$F/objects.fth" "$F/draw.fth" \
  "$OUT/hero-tables.fth" "$F/hero.fth" "$F/sound.fth" "$F/music.fth" "$F/mobs-call.fth" "$OUT/game-data.fth" $G/game-base.fth $G/game-draw.fth \
  "$OUT/cold-data.fth" $G/game-hero.fth $G/game-rules.fth $G/game-anim.fth $G/game-mobs.fth $G/game-step.fth $G/game-levels.fth $G/game.fth
# bank 22: work for the still pictures, with the addresses of the fixed words that it calls
node compiler/game-bank.js --fixed "$OUT" WAIT-TICK PADS DIGITS PRESSED TALLY-SPRITES '0='
echo ": MAIN HOME MORE-WORK ;" > "$OUT/more-main.fth"
node forth/tools/cross.js --release --bank "$OUT/fixed.fth" --bank "$OUT/more-data.fth" --bank $G/game-tally.fth "$SRC/forth/vm/6502.hex" "$OUT/vm.bin" "$OUT/more.img" \
  "$F/core.fth" "$F/lang.fth" "$F/engine.fth" "$F/collide.fth" "$F/objects.fth" "$F/draw.fth" "$OUT/hero-tables.fth" "$F/hero.fth" "$F/sound.fth" "$F/music.fth" "$F/mobs-call.fth" \
  "$OUT/game-data.fth" $G/game-base.fth "$OUT/fixed.fth" "$OUT/more-data.fth" $G/game-tally.fth "$OUT/more-main.fth"
node compiler/game-bank.js --code "$OUT" "$M"/mobs-1[5-7].bin $(ls "$M"/mobs-23.bin 2> /dev/null)
node forth/tools/nes.js "$OUT/game.nes" "$OUT/vm.bin" "$OUT/game.img" "$OUT/chr.bin" "$OUT/data.bin"
cp "$OUT/game.nes" build/mines.nes
node player/build.js build/mines.nes build/mines.html
