#!/bin/sh
# record.sh SECONDS FILE.wav: the Chromatic's own USB sound (never a microphone), 16-bit stereo. Not while repl.sh runs.
cd "$(dirname "$0")"; mkdir -p build; [ build/sound -nt tools/sound.swift ] || swiftc -O tools/sound.swift -o build/sound || exit 1
build/sound 2>/dev/null >"$2.raw" & p=$!; sleep "$1"; kill $p
ffmpeg -hide_banner -loglevel error -y -f s16le -ar 48000 -ac 2 -i "$2.raw" "$2" </dev/null; rm -f "$2.raw"
