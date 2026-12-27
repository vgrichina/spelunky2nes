#!/bin/sh
# Quick check of a built game, under 15 seconds: sh tools/smoke.sh [seed offset]
# Short play in the mines, with bombs and in the later areas, each step and picture against the reference, all at once;
# and the ROM from power-on to the title. For work in progress; the long series are for releases.
cd "$(dirname "$0")/.." || exit 1
o=${1:-$(date +%j%H%M)}; d=build/smoke; mkdir -p $d; rm -f $d/*.txt; s=$(date +%s)
export SMOKE=${SMOKE:-9}   # seconds of play for each
node player/test/game.js 6 1 - "$o" > $d/mines.txt 2>&1 & a=$!
BOMBS=1 node player/test/game.js 6 1 - "$((o + 1))" > $d/bombs.txt 2>&1 & b=$!
AREAS=all node player/test/game-areas.js 6 1 - "$((o + 2))" > $d/areas.txt 2>&1 & c=$!
node tools/smoke-title.js > $d/title.txt 2>&1 & e=$!
node player/test/rope-pads.js > $d/ropes.txt 2>&1 & ropes=$!
bad=0; for p in "mines $a" "bombs $b" "areas $c" "title $e" "ropes $ropes"; do
  wait "${p#* }"; r=$?; [ $r = 0 ] || bad=1
  echo "${p% *} $([ $r = 0 ] && echo ok || echo "FAIL (exit $r)"): $(grep -E '^(ok|FAIL)|seed [0-9]+ level|Error' "$d/${p% *}.txt" | head -2 | cut -c1-200)"
done
echo "smoke test $([ $bad = 0 ] && echo passed || echo FAILED), $(($(date +%s) - s)) s, offset $o"; exit $bad
