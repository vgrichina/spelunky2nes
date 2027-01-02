#!/bin/sh
# watch.sh SECONDS FILE: records the Chromatic's own USB video, nothing else.
exec ffmpeg -hide_banner -loglevel error -y -f avfoundation -pixel_format nv12 -framerate 60 -i 'Chromatic - Player 01:none' -t "$1" -fps_mode passthrough -c:v ffv1 "$2" </dev/null
