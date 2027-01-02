#!/bin/sh
# build/mines.nes and build/mines.html: the mines to play, made on the NES, with the real art.
# The engine, the hero, the creatures and the sound player are taken from the commit AT; with --work, as they lie in the folder;
# with --mobs only the creatures' files as they lie in the folder.
set -eu
cd "$(dirname "$0")/.."
AT=${AT:-HEAD}  # the commit from which the files of the others come
DEV=
case "${2:-}" in
  --dev) DEV=1; export GEN_DATA=build/live/gen GEN_AREAS_DATA=build/live/gen-areas GEN_OUT=../build/live/gen GEN_AREAS_OUT=../build/live/gen-areas ;;
  '') ;;
  *) echo "unknown game option: $2" >&2; exit 1 ;;
esac
OUT=build/levels/game
if [ "$DEV" ]; then OUT=build/live/game; fi
if [ "$DEV" ]; then OUT=build/live/game; fi
SRC=$OUT/src
mkdir -p "$SRC" "$OUT/art/window"
sh forth/gen.sh
export AREAS=all  # from here on the tables have the kinds and things of all areas
FILES="forth/forth/core.fth forth/forth/lang.fth forth/forth/engine.fth forth/forth/objects.fth forth/forth/draw.fth forth/forth/collide.fth forth/forth/items.fth forth/forth/hero-actions.fth forth/tools/cross.js forth/tools/asm.js forth/forth/hero.fth forth/mobs.sh forth/creatures.fth forth/chr/font.chr forth/forth/sound.fth forth/forth/music.fth forth/vm/6502.hex
  compiler/sound-bank.js compiler/sound-render.js compiler/sound-catalog.js compiler/gml-tables.js compiler/kinds.js compiler/mobs-tables.js compiler/mobs-bank.js reference/hero-tables.js reference/world.js reference/hero.js reference/gml-hero.js reference/hero-map.js reference/creatures.js forth/tools/pack-frames.js player/apu.js
  forth/forth/light.fth forth/forth/light-hooks.fth forth/forth/room-light-banks.fth forth/tools/room-light.js forth/tools/behind.js"
case "${1:-}" in
  --work | --mobs) MOBS=$(ls forth/forth/mobs*.fth) ;;
  *) MOBS=$(git ls-tree --name-only $AT forth/forth/ | grep '/mobs[^/]*\.fth$') ;;
esac
case "${1:-}" in
  --work) ITEMS=$(ls forth/forth/item-*.fth) ;;
  *) ITEMS=$(git ls-tree --name-only $AT forth/forth/ | grep '/item-[^/]*\.fth$') ;;
esac
for f in $FILES $MOBS $ITEMS; do
  mkdir -p "$SRC/$(dirname "$f")"
  case "${1:-}:$f" in
    --work:* | --mobs:*/mobs*) cp "$f" "$SRC/$f" ;;
    *) git show "$AT:./$f" > "$SRC/$f" ;;
  esac
done
rm -rf "$SRC/forth/stitch" && cp -R forth/stitch "$SRC/forth/"   # the cut changes a rule in this copy
node compiler/area-mobs-cut.js mines "$SRC" game
# the rules that the test compares with: the same state as all the rest
mkdir -p "$SRC/reference"
echo "module.exports = require('../../../../../reference/gen');" > "$SRC/reference/gen.js"
echo "module.exports = require('../../../../../compiler/things');" > "$SRC/compiler/things.js"
# one state of the art for the ROM and its test, as the art may be built again meanwhile
for f in looks.json looks.bin pal.bin pal-still.bin pal-levels.bin chr.bin hud.bin hud.json sprites.json \
  notice.chr notice.nam notice.exram title.chr title.nam title.exram transition.chr transition.nam transition.exram gameover.chr gameover.nam gameover.exram creature-states.json; do
  cp "build/art/mines/$f" "$OUT/art/"
done
for f in build/art/mines/window/schr*.bin build/art/mines/window/frame*.bin build/art/mines/window/rope-double.json build/art/mines/window/hud-heart.json; do cp "$f" "$OUT/art/window/"; done
for f in sprite-colour-fixups.json colour-fixups.chr; do
  cp "build/art/mines/window/$f" "$OUT/art/window/$f"
done
node forth/tools/hex.js "$SRC/forth/vm/6502.hex" "$OUT/vm.bin" F000
node "$SRC/compiler/sound-bank.js" build/sound/effects.bin "$OUT" build/sound
node compiler/game-bank.js "$OUT/art" "${GEN_DATA:-build/levels/forth}/gen-banks.bin" "$OUT" "$OUT" "$SRC"
F="$SRC/forth/forth"
G=forth/forth
# the creatures' banks: forth/mobs.sh, with this state of all files and in this folder
M=$OUT/mobs
mkdir -p "$M"
sed -e '/^cd /d' -e "s#^OUT=.*#OUT=$M#" -e "s#git show \"HEAD:./forth/forth/#cat \"$F/#" -e "s#\([ \"]\)forth/forth/#\1$F/#g" -e "s#\([ \"]\)forth/vm/#\1$SRC/forth/vm/#g" \
  -e "s#forth/tools/cross\.js#$SRC/forth/tools/cross.js#g" -e "s#\([ \"]\)compiler/#\1$SRC/compiler/#g" "$SRC/forth/mobs.sh" > "$M/make.sh"
grep -v '^#' "$M/make.sh" | grep -q 'git \|"HEAD' && { echo "forth/mobs.sh has changed: see its use in forth/game.sh"; exit 1; }
sed -i '' "s#forth/creatures.fth#$M/creatures.fth#g" "$M/make.sh"
sed -e "s#INCLUDE forth/forth/#INCLUDE $F/#" -e "s#INCLUDE build/mobs/#INCLUDE $M/#" "$SRC/forth/creatures.fth" > "$M/creatures.fth"
sh "$M/make.sh"
node compiler/game-link.js "$SRC" "$OUT"
node compiler/area-beasts.js revive "$OUT"
node compiler/olmec-bank.js fixed "$SRC" "$OUT"
I=$OUT/items
# the engine and the hero fill the 16 KB at 8000; the sound player and what the game needs on the fixed side go around the VM; the steps are bank 21, what runs between levels and is seldom needed bank 27
node "$OUT/link.js" --release --top "$OUT/olmec-nmi.fth" --top "$OUT/olmec-fixed.fth" --top $G/game-olmec-call.fth --top $G/game-olmec-gold-call.fth --high "$F/sound.fth" --high "$F/music.fth" --high "$OUT/game-data.fth" --high $G/game-base.fth --top "$I/objects.fth" --high "$I/item-profile.fth" --high "$F/item-scan.fth" --top $G/game-item-notice.fth --top $G/game.fth --top "$I/mobs-call.fth" \
  --bank "$OUT/cold-data.fth" --bank $G/game-hero.fth --bank $G/game-rules.fth --bank $G/game-anim.fth --bank $G/game-mobs.fth --bank $G/game-status.fth --bank $G/area-breaks.fth --bank $G/area-loose.fth --bank $G/game-step.fth --bank $G/game-block.fth --bank $G/game-play.fth \
  --bank2 "$I/item-clock.fth" --bank2 "$I/item-motion-bank.fth" --bank2 "$I/item-types.fth" --bank2 "$I/item-projectile.fth" --bank2 "$I/item-rules.fth" --bank2 "$I/item-rules-2.fth" --bank2 "$F/item-impulse.fth" --bank2 "$I/item-dispatch.fth" \
  --bank11 "$OUT/say-data.fth" --bank11 $G/game-say.fth --bank11 $G/game-hud.fth --bank11 $G/game-hud-gear.fth --bank10 "$I/item-loot.fth" --bank3 "$I/item-step.fth" --bank3 "$F/hero-actions.fth" --bank9 "$I/item-arms.fth" --bank9 $G/game-rare.fth --bank10 "$I/item-altar.fth" --bank10 $G/game-blast.fth --bank4 "$I/item-native.fth" --bank4 "$I/item-actions.fth" --bank4 "$F/item-debris.fth" --bank3 $G/game-olmec-loot.fth --bank8 "$F/draw.fth" --bank8 "$OUT/draw-data.fth" --bank8 $G/game-draw.fth --bank5 "$I/hero-far.fth" --bank5 "$I/hero-far-2.fth" --bank3 "$I/item-watch.fth" --bank6 "$I/item-wake.fth" --bank6 $G/game-olmec-item.fth --bank6 "$I/item-shop.fth" --bank7 "$I/hero-gear.fth" --bank7 "$I/item-adopt.fth" --bank7 "$I/item-gear.fth" --bank7 "$OUT/start-data.fth" --bank7 $G/game-cold.fth --bank7 $G/game-start.fth --bank7 $G/game-area.fth --bank7 $G/game-levels.fth \
  "$SRC/forth/vm/6502.hex" "$OUT/vm.bin" "$OUT/game.img" "$F/core.fth" "$I/lang.fth" "$OUT/olmec-ram.fth" "$OUT/game-engine.fth" "$OUT/olmec-nmi.fth" $G/game-draw-head.fth "$I/kind-flags.fth" "$I/collide.fth" "$I/objects.fth" "$F/draw.fth" \
  "$I/item-clock.fth" "$I/item-motion.fth" "$I/item-motion-bank.fth" "$I/item-lifecycle-basic.fth" "$I/item-lifecycle.fth" \
  "$I/hero-tables.fth" "$I/hero-near.fth" "$I/ball.fth" "$F/sound.fth" "$F/music.fth" "$I/mobs-call.fth" "$OUT/olmec-fixed.fth" "$OUT/game-data.fth" $G/game-base.fth "$OUT/draw-data.fth" $G/game-draw-tail.fth $G/game-draw.fth \
  "$I/item-call.fth" $G/game-ghost-gems.fth $G/game-olmec-call.fth $G/game-olmec-gold-call.fth "$I/item-types.fth" "$I/item-profile.fth" $G/game-particles.fth "$I/hero-far.fth" "$I/hero-gear.fth" "$I/hero-far-2.fth" $G/game-gone.fth $G/game-touch.fth "$I/mobs-items.fth" "$I/item-projectile.fth" "$I/item-rules.fth" $G/game-item-notice.fth "$I/item-adopt.fth" "$I/item-rules-2.fth" "$I/item-start.fth" "$I/item-watch.fth" $G/game-olmec-item.fth "$I/item-wake.fth" "$F/item-impulse.fth" "$I/item-native.fth" "$F/item-scan.fth" "$OUT/cold-data.fth" $G/game-hero.fth $G/game-block.fth \
  "$F/item-debris.fth" "$I/item-gear.fth" "$I/item-actions.fth" "$F/hero-actions.fth" "$I/item-loot.fth" "$I/item-shop.fth" "$I/item-step.fth" $G/game-olmec-loot.fth "$I/item-arms.fth" $G/game-rare.fth "$I/item-altar.fth" $G/game-blast.fth "$I/item-dispatch.fth" \
  "$OUT/say-data.fth" $G/game-rules.fth $G/game-anim.fth $G/game-mobs.fth $G/game-hud-gear.fth $G/game-say.fth $G/area-breaks.fth $G/area-loose.fth "$OUT/revive-data.fth" $G/game-revive.fth $G/game-step.fth $G/game-status.fth $G/game-hud.fth "$OUT/start-data.fth" $G/game-cold.fth $G/game-start.fth $G/game-area.fth $G/fade-palette.fth $G/game-fade.fth $G/game-levels.fth $G/game-play.fth $G/game.fth
node compiler/game-link.js --banks "$OUT"
# bank 11: the light of dark levels, with its tables in bank 22
node compiler/light-bank.js "$SRC" "$OUT"
# bank 22: work for the still pictures, and the choice of the hero's picture, with the addresses of the fixed words that it calls
node compiler/game-bank.js --fixed "$OUT" WAIT-TICK PADS DIGITS PRESSED '0=' PIXEL_CELL
echo ": MAIN HOME MORE-WORK POSE ;" > "$OUT/more-main.fth"
node forth/tools/cross.js --release --bank "$OUT/fixed.fth" --bank $G/game-text.fth --bank $G/game-tally.fth --bank "$OUT/pose-data.fth" --bank $G/game-pose.fth "$SRC/forth/vm/6502.hex" "$OUT/vm.bin" "$OUT/more.img" \
  "$F/core.fth" "$F/lang.fth" "$F/engine.fth" "$F/collide.fth" "$F/objects.fth" "$F/draw.fth" "$OUT/hero-tables.fth" "$F/hero.fth" "$F/sound.fth" "$F/music.fth" "$OUT/more-call.fth" \
  "$OUT/game-data.fth" "$OUT/more-base.fth" "$OUT/fixed.fth" $G/game-text.fth $G/game-tally.fth "$OUT/pose-data.fth" $G/game-pose.fth "$OUT/more-main.fth"
node compiler/game-bank.js --code "$OUT" "$M"/mobs-1[5-7].bin $(ls "$M"/mobs-2[34].bin 2> /dev/null) "$OUT"/items-7.bin "$OUT"/items-18.bin "$OUT"/items-19.bin "$OUT"/items-20.bin "$OUT"/items-25.bin "$OUT"/items-26.bin "$OUT"/items-27.bin "$OUT"/items-28.bin "$OUT"/items-29.bin
node forth/tools/nes.js --prg 1024 "$OUT/game.nes" "$OUT/vm.bin" "$OUT/game.img" "$OUT/chr.bin" "$OUT/data.bin"
node compiler/rest-raster.js "$OUT" "$OUT/game.nes"
# the title room: banks 81-87 and CHR 152-191, which make it 1 MB of each
if [ "$DEV" ]; then
  GAME=$OUT OUT=build/live/title AREA_OUT=build/live/areas OLMEC_GAME_OUT=build/live/olmec sh forth/title.sh
  node compiler/ram-check.js "$OUT" build/live/areas
  node tools/live-build.js "$OUT" build/live/title/title.nes build/live/olmec
  exit
fi
GAME=$OUT OUT=build/title sh forth/title.sh
node compiler/ram-check.js "$OUT" build/areas/game  # two names for one byte stop the build
node tools/live-build.js --check "$OUT" build/title/title.nes build/olmec-game
cp build/title/title.nes build/mines.nes
node player/build.js build/mines.nes build/mines.html build/title/game.sym
