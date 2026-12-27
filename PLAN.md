# Plan: from the mines to the whole game

Goal (owner, 2026-12-22): the full game on the NES, released on GitHub with screenshots in the README.

The full game: title, levels 1-16 (mines, jungle, ice caves, temple, Olmec), their special levels (snake pit, graveyard, lake, black market, yeti lair, alien ship, moai, sacrifice pit, City of Gold), ending, scores, shortcuts by the tunnel man. Left out as decided in DESIGN.md section 11: level editor, the three bonus games, key set-up.

Rules of CONTRACTS.md and DESIGN.md hold: the GML in build/orig ranks above everything; the original's behaviour is kept unless the NES forces something else, and each such case goes into DESIGN.md section 13 with its reason; same step order and random numbers in the JavaScript reference and on the NES; tests compare both.

## Order

| | Result | Released as |
|---|---|---|
| P1 | mines complete (M5) | v0.1, first ROM |
| P2 | jungle with lake, graveyard, black market | v0.2 |
| P3 | ice caves with yeti lair, alien ship, moai | v0.3 |
| P4 | temple with sacrifice pit, City of Gold | v0.4 |
| P5 | Olmec, ending, title, scores, shortcuts | v1.0 |

Work that does not touch the mines runs ahead: generator, art, sound, creatures of the later areas in JavaScript, larger cartridge.

## Who does what

| Worker | Part | Files |
|---|---|---|
| levels | the game ROM: finish and speed up the mines, later join each area | forth/forth/game*.fth, forth/game.sh, compiler/game-*.js, player/test/game* |
| mobs | items, weapons, altar, idol on the NES; then the later areas' creatures on the NES | forth/forth/item-*.fth, mobs*.fth, reference/world.js, reference/creatures.js |
| hero | movement against the original's code; later swimming, vines, ice, springs, jetpack | forth/forth/hero.fth, reference/gml-hero.js, gml-oracle.js |
| areas | level generator of levels 5-16 and special levels, reference and NES | reference/gen*.js, compiler/gen-*.js, forth/forth/gen*.fth, forth/gen.sh, player/test/gen.js, compiler/kinds.js, compiler/things.js |
| fauna | creatures, traps, water and lava of levels 5-16 and Olmec, in JavaScript | reference/area-*.js and their tests |
| art | tiles, sprites, palettes of all areas, title, ending | compiler/art*.js, tiles*.js, sprites*.js, overrides/ |
| sound | the 6 other songs, the other effects | sounds/, compiler/music*.js, sound*.js |
| engine | cartridge of 1 MB, more RAM, levels of all sizes, water | forth/tools/, forth/forth/engine.fth, draw.fth, player/nes.js |

The coordinator checks in a clean clone, commits and pushes. Workers run no git command that changes something.

## Cartridge

- PRG 1 MB, 128 banks of 8 KB. Banks 0-31 stay as they are in CONTRACTS.md. The last bank (127) is the copy of bank 3.
- 32-39 generator and tables of levels 5-16 (areas); 40-55 creatures and traps of levels 5-16 (mobs), of them 47 saucers and the sceptre's wave, 51 the tomb lord, 53 smash traps, 54 the page of START (pause.fth), 49 and 55 empty so far; 56-63 songs, one a bank (sound); 64-71 sprite frames of the jungle (art); 72-79 level data of the areas, one bank an area as bank 2 is for the mines (art, engine); 80-87 screens (art); 88-95 Olmec; 96 effects of the later areas (sound); 97-104 sprite frames of the ice caves, 105-112 of the temple, 113-120 of Olmec (art); 121, 122, 125 the hero of levels 5-16; 123 rarely run code of the game (drawing of chain and effects, the ball, blasts, rubble, start of the items); 124 cold gameplay code (level exit, removed blocks and flare crates), 126 kept empty for the live prompt. 66 and 67: the jungle's third frame page, and what joins the creatures of levels 5-15 to the game. Each area has all its frame pages of its own, the hero's too, since their tile numbers differ, ask first.
- CHR up to 1 MB: 4 KB banks 0-31 as now (first 128 KB); from 32 on the later areas, one range of 24 banks an area. Each area groups its playfield tiles, sprites and status bar in a 256 KB CHR region of 64 banks. Region 0: mines 0-31, jungle 32-55. Region 1: ice 64-87, temple 88-111. Region 2: Olmec 128-151, title, transitions and ending 152-187. Region 3: 216–220 hold the second Temple playfield phase, including the rope overlay. The Temple latches the sprite and HUD banks before it changes the extended-attribute region. The last bank of regions 1 and 2 (127, 191) is a copy of the status bar's bank.
- PRG-RAM 32 KB: bank 0 as now. Banks 1-3 are new and belong to levels 5-16; whoever switches switches back, and no interrupt code relies on it. Engine writes the words for it.
- Area number: 0 mines, 1 jungle, 2 ice, 3 temple, 4 Olmec. New kinds of cells and things are added at the END of kinds.js and things.js only, so that the mines stay byte-equal.

## Always

- The mines must stay equal: `node tools/check.js` passes before every hand-back.
- One heavy process a worker, with nice. The disk has about 12 GB free: a scratch folder stays under 200 MB, and everyone deletes their own.
- No private data in files: no names, addresses or absolute paths.
