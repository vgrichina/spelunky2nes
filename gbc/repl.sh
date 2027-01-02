#!/bin/sh
# repl.sh: a Forth prompt for the game on the Chromatic.  repl.sh 'LINE' ...: runs these lines (--sound: answers as sound, the screen stays free); '' only sends the changes in the source.
cd "$(dirname "$0")"; exec "${FLASHGBX:-./flashgbx}/venv/bin/python" tools/repl.py "$@"
