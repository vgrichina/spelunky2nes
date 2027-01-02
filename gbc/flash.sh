#!/bin/sh
# flash.sh [GAME]: builds pong or tracker (without a name, the same as last time), writes it to the cartridge in the Chromatic (this replaces what is on it) and starts it.
set -eu; cd "$(dirname "$0")"; sh build.sh "$@"; here=$PWD
cd "${FLASHGBX:-$here/flashgbx}"
venv/bin/python -m FlashGBX --cli --no-plugins --cfgdir subdir --mode dmg --action flash-rom \
  --flashcart-type "ModRetro Chromatic Cartridge with 39VF1681" "$here/build/$(cat "$here/build/game").gbc" </dev/null >"$here/build/flash.log" 2>&1
grep -q 'written and verified successfully' "$here/build/flash.log" && rm -f "$here/build/live.json" && echo "written and verified" || { tail -5 "$here/build/flash.log"; exit 1; }
