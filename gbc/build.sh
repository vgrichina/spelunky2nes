#!/bin/sh
set -eu
cd "$(dirname "$0")"
# build.sh [GAME]: pong or tracker; without a name, the same as last time
exec node tools/build.js "$@"
