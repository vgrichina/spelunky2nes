# spelunky2nes

An unofficial NES mod of Spelunky Classic: a converter that reads the original game and builds an NES ROM, with caves generated on the NES itself. The goal is the whole game. It is work in progress; the mines come first.

| | |
|---|---|
| ![The title screen](docs/title.png) | ![The golden idol on its altar](docs/altar.png) |
| ![A boulder rolls after the hero, and the shopkeeper is angry](docs/boulder.png) | ![The giant spider and its webs](docs/giant-spider.png) |
| ![The dice house](docs/dice.png) | ![A bomb goes off](docs/explosion.png) |
| ![The ghost](docs/ghost.png) | ![A rope, thrown upwards](docs/rope.png) |

Pictures from the NES ROM, running in this project's emulator. Some scenes were set up by the tests, which also hand out hearts, bombs and money.

Based on Spelunky, Copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. This is a modified version. It is not official, and it is not for sale. The Spelunky User License is in [COPYING.txt](COPYING.txt).

Original music by George Buzinkai and Jonathan Perry. Basic platform engine of the original by Martin Piecyk.

## State

The mines, levels 1 to 4, can be played on the NES from the title screen on. They are nearly complete.

- **Works:** a new cave each time, the hero's movement (compared with the original's own code), whip, weapons, bombs, ropes, gold, crates and chests, shops and the dice house, the damsel, altars and idols, all creatures and traps of the mines, the giant spider, boulder, ghost and shopkeeper, title, scores and sound.
- **Being finished:** light in the dark levels, some pictures of the hero with a weapon and on a rope.
- **Known problem:** the game slows down for a moment when a bomb burns or blows up, and when much happens at once.
- **To come:** jungle, ice caves, temple and Olmec. Parts of them are built and tested, but cannot be played yet. See [PLAN.md](PLAN.md).
- Tried in this project's own emulator only, not on a real console. An early test ROM is on the [releases page](https://github.com/vgrichina/spelunky2nes/releases), also as a web page that plays it in the browser. Or build it yourself, as described below.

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
| Select, holding goods in a shop | Tab | pay |
| Up | Up arrow | climb, leave through the exit |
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

    sh tools/smoke.sh                       # after a build: under 15 seconds, for work in progress
    node tools/check.js --quick             # shorter regression suite
    node tools/check.js                     # complete routine suite
    node tools/check.js --copy              # test a clean copy of the Git index
    node tools/check.js --quick sound hero   # selected tests and prerequisites

Checks build in a temporary copy, preserving the working tree. The quick suite uses fewer generated seeds and skips the longer stress, RAM initialization and sound-page checks. The full routine suite compares 1,000 NES seeds per level number, measures 10,000 four-level runs, and exercises 20 generated hero runs. Logs and a final pass/fail table are written to `build/check-all/` and the terminal respectively. `tools/budget.json` defines cycle limits for sound, the real engine step, and hero motion. A test or budget failure returns exit status 1. Set `MESEN` to the MesenCE executable to run its Lua checks. When unset, those checks are listed as skipped. The sound recording comparisons require ffmpeg.

## Read on

Start with [DESIGN.md](DESIGN.md) and [PLAN.md](PLAN.md); the interfaces are in [CONTRACTS.md](CONTRACTS.md). The original is free at <https://spelunkyworld.com/original.html>.
