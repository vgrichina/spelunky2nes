# spelunky2nes

An unofficial NES mod of Spelunky Classic. Version 0.1 includes the complete Mines, levels 1–4. The NES generates a fresh cave for each run, with traps, shops, altars, damsels and the giant spider.

| | |
|---|---|
| ![The title room](docs/title.png) | ![Exploring the Mines](docs/play.png) |
| ![The dice house](docs/dice.png) | ![An altar to Kali](docs/altar.png) |
| ![A giant spider and its webs](docs/giant-spider.png) | ![A damsel in the Mines](docs/damsel.png) |
| ![A boulder rolls toward the idol thief](docs/boulder.png) | ![A bomb explodes](docs/explosion.png) |
| ![A rope hangs beside a golden idol](docs/rope.png) | ![The ghost approaches the hero](docs/ghost.png) |
| ![A dark level, lit only around the hero](docs/dark.png) | |

Screenshots are from the NES ROM. Some scenes were set up with the development prompt.

## Play

Download v0.1 from the [Releases page](../../releases).

- **Browser.** Open the downloaded HTML file in a browser. The game is built into the page and runs offline. You can use the keyboard or a gamepad.
- **NES emulator.** Open the downloaded NES ROM in an emulator that supports MMC5. Use the emulator’s controller settings.

Press Start (Enter in the browser) at the notice. In the title room, walk to the Mines entrance and press Up.

## Controls

| Action | NES | Browser keyboard |
|---|---|---|
| Walk | Left or Right | Left or Right arrow |
| Run | Hold B while moving | Hold Z while moving |
| Jump | A | X or Space |
| Whip, use a weapon or throw | B | Z |
| Pick up or put down | Down + B | Down + Z |
| Throw a bomb | Select + B | Tab + Z |
| Throw a rope | Select + A | Tab + X |
| Switch B between whip, bomb and rope, or pay while holding shop goods | Select | Tab |
| Climb or use a door | Up | Up arrow |
| Crouch or climb down | Down | Down arrow |
| Pause: money, kills, time and the cave's seed | Start | Enter |
| On the pause page: a new cave | Select | Tab |
| On the pause page: give up (die), or quit to the title | Hold Select + B, or Select + A, for a second | Hold Tab + Z, or Tab + X |

## Still to come

The Jungle, Ice Caves, Temple and Olmec are planned for later releases. Some hero animations are still being finished. Busy scenes and explosions can briefly slow the game down.

See [DESIGN.md](DESIGN.md) and [PLAN.md](PLAN.md) for development details.

## Build from source

You need Node.js and a copy of Spelunky Classic 1.1. Put its `Spelunky.exe` in `build/game/` and run these commands from the repository root.

```sh
node compiler/gm8.js build/game/Spelunky.exe build/orig
node compiler/art.js build/orig build/art/mines
for area in jungle ice temple olmec screens; do
  node compiler/art.js build/orig "build/art/$area" "$area"
done
node compiler/sound.js sounds build/sound
node compiler/music.js build sounds build/sound
sh forth/game.sh --work
sh tools/smoke.sh
```

Open `build/mines.html` in a browser or `build/mines.nes` in an emulator. For the live Forth prompt, build with `sh forth/game.sh --work --dev` and see [forth/LIVE.md](forth/LIVE.md).

## Credits and licence

Based on Spelunky, Copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. This is a modified version. It is not official, and it is not for sale. The Spelunky User License is in [COPYING.txt](COPYING.txt).

Original music by George Buzinkai and Jonathan Perry. Basic platform engine of the original by Martin Piecyk.
