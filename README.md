# spelunky2nes

An unofficial NES mod of Spelunky Classic: a converter that reads the original game and builds an NES ROM, with caves generated on the NES itself. The goal is the whole game. It is work in progress; the mines come first.

| | |
|---|---|
| ![The whip](docs/whip.png) | ![A rope](docs/rope.png) |
| ![A bomb](docs/bomb.png) | ![Ladders and a snake](docs/snake.png) |

Pictures from the NES ROM, running in this project's browser player.

Based on Spelunky, Copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. This is a modified version. It is not official, and it is not for sale. The Spelunky User License is in [COPYING.txt](COPYING.txt).

Original music by George Buzinkai and Jonathan Perry. Basic platform engine of the original by Martin Piecyk.

## State

The mines, levels 1 to 4, can be played on the NES, but are not complete.

- **Works:** a new cave each time, the hero's movement (compared with the original's own code), whip, picking up and throwing, bombs, ropes, gold, small creatures, arrow traps, push blocks, sounds and two songs.
- **Built, not in play yet:** shops, weapons, light in dark levels, the giant spider, shopkeeper, damsel, ghost and boulder.
- **Known problem:** the game slows down while a bomb burns or blows up.
- **To come:** jungle, ice caves, temple, Olmec, title and ending. See [PLAN.md](PLAN.md).
- Tried in emulators only, not on a real console. There is no ROM to download yet; build it as described below.

## Controls

| NES | Browser player | Does |
|---|---|---|
| Left, Right | arrow keys | walk |
| walk, then Down | arrow keys | run |
| A | X or Space | jump |
| B | Z | whip, throw; held while walking: run |
| Down + B | Down + Z | pick up, put down |
| Select + B | Tab + Z | bomb |
| Select + A | Tab + X | rope |
| Select | Tab | switch B between whip, bomb and rope |
| Start | Enter | pause |

## Try it

You need Node.js, and `Spelunky.exe` version 1.1 from the free download. The reader checks its SHA-256.

    node compiler/gm8.js path/to/Spelunky.exe build/orig
    node compiler/art.js build/orig build/art/mines          # NES graphics, build/art.html
    node reference/gen-page.js                               # build/gen.html: endless mines
    node reference/hero-play.js                              # build/play.html: play one
    sh forth/level.sh && node player/test/level.js           # the engine's scrolling test

The caves on the NES, `build/mines.nes` and `build/mines.html`:

    node compiler/sound.js sounds build/sound && node compiler/music.js build sounds build/sound
    sh forth/game.sh

## Check the build

With the supplied executable and decoded data available at `build/game/` and `build/orig/`, run:

    node tools/check.js --quick             # shorter regression suite
    node tools/check.js                     # complete routine suite
    node tools/check.js --copy              # test a clean copy of the Git index
    node tools/check.js --quick sound hero   # selected tests and prerequisites

Checks build in a temporary copy, preserving the working tree. The quick suite uses fewer generated seeds and skips the longer stress, RAM initialization and sound-page checks. The full routine suite compares 1,000 NES seeds per level number, measures 10,000 four-level runs, and exercises 20 generated hero runs. Logs and a final pass/fail table are written to `build/check-all/` and the terminal respectively. `tools/budget.json` defines cycle limits for sound, the real engine step, and hero motion. A test or budget failure returns exit status 1. Set `MESEN` to the MesenCE executable to run its Lua checks. When unset, those checks are listed as skipped. The sound recording comparisons require ffmpeg.

## Read on

Start with [DESIGN.md](DESIGN.md) and [PLAN.md](PLAN.md); the interfaces are in [CONTRACTS.md](CONTRACTS.md). The original is free at <https://spelunkyworld.com/original.html>.
