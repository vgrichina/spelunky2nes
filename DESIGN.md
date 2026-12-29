# Spelunky Classic on NES: design draft

2026-12-22. The mines are being built first (M0-M5). It builds on our own Forth engine for the NES, begun for an earlier project.

**Labels.** [R] read from the original's own code or data. [M] measured or computed from that data. [B] already working or measured in that earlier engine. [E] estimate, to be proven by a milestone.

## In short

- **The game fits the NES well.** It is a 320x240 tile game with 16x16 blocks, running at 30 steps a second [R]. We keep its pixels 1:1; nothing has to be scaled down.
- **All of its logic is readable.** The EXE holds the full GML text: 139 scripts, 453 objects, 804 sprites, 30 rooms, 37,700 lines [M]. Little needs guessing.
- **We port the level generator, not levels.** The cartridge builds a new cave each run from the original's own room templates and odds.
- **30 steps a second gives us two NES frames per step**, 59,560 CPU cycles. That is what makes 16 live creatures plausible.
- **The hard parts** are colour (13 colours in the hero, 3 on NES), 8 sprites a line, and creature logic in time.
- **The licence allows sharing the result**, free and marked as a mod.

## 1. Source files

From the original's free download, version 1.1:

| File | What | Use |
|---|---|---|
| `extracted/Spelunky.exe` | v1.1, 3,076,719 bytes, SHA-256 `56b91374...07aa5` | code, sprites, rooms |
| `extracted/sound/` | 8 songs (.ogg), 59 effects (.wav) | reference for our sound |
| `COPYING.txt` | Spelunky User License v1.1b | must ship with every build |

- Another `Spelunky.exe` on the development Mac is a **different build** (SHA-256 `f2c2d430...`). Do not use it. The converter checks the hash and refuses unknown files.
- `../spelunky-classic-hd` is a community remake. Useful to compare, never as a source of facts.

### Reading the EXE [M: this exact layout decoded all assets]

GameMaker 8.0, data at offset 2,000,000, little-endian:

1. u32 1234321, u32 800, u32 debug flag. u32 800, then settings: length + zlib.
2. DLL name: length + text. DLL: length + bytes.
3. u32 `a`, u32 `b`; skip `4a` bytes; a 256-byte swap table `S`; skip `4b` bytes; u32 length `n`; then `n` encrypted bytes.
4. Decrypt in two passes, with `R` the inverse of `S`:
   - from the last byte down to the second: `d[i] = R[d[i]] - d[i-1] - i` (mod 256);
   - from the last byte down to the first: swap `d[i]` with `d[max(0, i - S[i & 255])]`.
5. In the result: u32 count, that many u32 of junk, then 24 bytes of header (Pro flag, game id and GUID).
6. Then lists in this order: extensions, triggers, constants, sounds, sprites, backgrounds, paths, scripts, fonts, timelines, objects, rooms. Each item is length + zlib; the first u32 inside says whether it exists.

Two traps:
- A code action (kind 7) keeps its GML in **argument 0**, not in the "code" field, which is empty.
- Pixels are BGRA. Alpha is only on or off: two values in the whole game.

## 2. Licence and what may be shared

The licence allows changing and redistributing the game and its source [R] if:
1. the licence and copyright notices stay;
2. it is **not sold**, so no paid cartridges;
3. a copyright notice shows **near the start** of the game and in its documents;
4. it is **clearly a mod**, not an official version.

So the first screen says: "Based on Spelunky, (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial NES mod. Not for sale." The working name is `spelunky2nes`; a public name should make "mod" obvious.

- The music is by George Buzinkai and Jonathan Perry [R, readme]. Credit them too.
- Hand-made art that starts from the original's pixels may be committed.
- **Decided 2026-12-22: everything gets published**, repo and ROM, on the four terms above. From the earlier project only our own engine code comes in.

## 3. What the original does

### Space and time [R]

| | Original | NES version |
|---|---|---|
| Step | 30 per second | 30 per second: one step per 2 frames |
| View | 320x240, 20x15 blocks | 256x208 plus a 24-line status bar: 16x13 blocks |
| Camera | moves when the hero is under 128 px from a side or 96 px from top or bottom | the same rule, see section 5 |
| Block | 16x16 | 16x16 |
| Level | 4x4 rooms of 10x8 blocks plus a border | the same |

Level sizes in blocks: normal 42x34, ice 42x38, lake 42x42, Olmec 42x55.

### The hero [R unless marked]

| | Value per step |
|---|---|
| Walk, run limit | 3 px, 6 px |
| Acceleration; friction on the ground, in the air | 3; x0.6, x0.8 |
| Running friction | x0.98, starts after the run key is held 10 steps |
| Jump | -4 at once; gravity then ramps from 0.1 to 1 over 10 steps while A is held |
| Jump height | 14 px for a tap, 23-26 px held; 11 to 17 steps in the air [M] |
| Fall limit | 10 px |
| Fall damage | over 16 steps: 1; over 32: 2; over 48: 10; always stuns |
| Body | 10 px wide, 16 px high; 14 px high while falling; 16 px wide on the ground at speed 4 or more |
| Start | 4 lives, 4 bombs, 4 ropes |
| Bomb | 80 steps to flashing, 40 more to the blast |

**The jump height depends on the clock.** The original moves by the whole part of the speed, plus 1 px when `time mod round(1/fraction)` is 0. The same jump therefore gives 23, 24, 25 or 26 px [M]. We copy this rule for the hero, since ledges are felt to the pixel. Everything else uses plain 8.8 fixed point.

**No slopes exist**, though the engine has code for them: every solid object is made of whole blocks, except thin ice and falling platforms, which are 9 px thick with a flat top [R]. Slope collision is not needed.

### What runs when [R]

- Creatures think only when within the 320x240 view, plus 20 px left and above and 4 px right and below. Items and treasure: view plus 16 px.
- A blast breaks blocks only near the view.
- Treasure turns static when it comes to rest and wakes when a blast goes off. A blast does not throw it.
- Ghost: warning after 120 s, appears after 150 s. Not on level 1, not at Olmec, not with the crown.

This suits the NES well: at any time most of the level is asleep.

## 4. The level generator

This is the heart of the port. It runs on the NES, behind the walk between levels.

**Passes, in the original's order** (`scrInitLevel`):
1. **Border** blocks, unbreakable.
2. **Path** (`scrLevelGen`): walk through a 4x4 grid from the top row to the bottom. Each room gets a type: 0 side, 1 corridor, 2 drop, 3 landing, 4 and 5 shops, 6 special, 7-9 pit or lake or ship.
3. **Rooms** (`scrRoomGen*`): choose a template for the type, 80 characters each. Digits 5, 6 and 8 stand for a 5x3 patch chosen at random.
4. **Blocks**: turn characters into blocks, some by chance (for example 1 in 10 bricks becomes a push block).
5. **Inhabitants** (`scrEntityGen`, `scrTreasureGen`): every solid block rolls for traps, creatures and treasure around it.
6. **Edges** (`scrSetupWalls`): choose the look of each block by its neighbours. Then background decoration.

| Area | Levels | Templates [M] | Specials |
|---|---|---|---|
| Mines | 1-4 | 69 | snake pit (1 in 8), Udjat eye |
| Jungle | 5-8 | 68; black market 33 | graveyard (1 in 10), lake (1 in 10) |
| Ice caves | 9-12 | 35; yeti lair 53 | moai, alien ship (1 in 10) |
| Temple | 13-15 | 55 | sacrifice pit (1 in 8), City of Gold |
| Olmec | 16 | 13 | the boss |

- 326 templates of 80 bytes are 26 KB raw. That fits as it is; no packing needed.
- Dark levels: 1 in 12, at most one per area, never on level 1, in the ice or at Olmec.

**Rules for the port**
- **The converter extracts templates and odds** from the GML into tables. We do not type them in by hand.
- **Order matters.** Things that exist once per level (damsel, giant spider, chest) go to the first block that wins its roll. Visit blocks in the original's order: border first, then rooms left to right, top to bottom.
- **Copy the quirks.** The "move left" code has a dangling `else`, so some turns do nothing. That shapes the paths, so keep it.
- **Random numbers:** our own small generator with a 32-bit seed. About 5,200 rolls a level on average, 6,474 at most in 40,000 levels [M: reference/gen-stats.js]. At 250 cycles [E] that is 0.7 s, hidden by the transition.
- **A level is its seed and level number.** That makes every bug repeatable and lets players share caves.

**Proof.** A reference generator in JavaScript follows the GML line by line.
- NES against reference: the same seed gives the same bytes, for 1,000 levels of each area.
- Reference against original: compare averages (blocks, creatures, gold, shops, path shapes) with levels read out of the original running in Berrry Wine.
- Every level must have a walkable path without bombs or ropes. The original only promises this "in theory", so count its failures too, and do not exceed them.

## 5. Picture

### Screen

- **HUD:** lines 0-23, the first 8 blank for overscan. Two rows: lives, bombs, ropes, money; then the held item and owned gear.
- **Playfield:** lines 24-231. Line 231 onward stays blank [B].
- **How:** the engine has one name table of 32x30 cells with a palette per cell (MMC5 extended attributes) [B]. The HUD goes into the second name table with ordinary attributes. A scanline interrupt at line 24 switches `$5104` from mode 2 to 1 and sets the scroll. [E: test this first; if it fails, the HUD becomes sprites on two lines.]

### Two cameras

- **Logic view:** the original's 320x240 rectangle, moved by the original's rule. It decides who is awake.
- **Display:** the same rectangle cut by 32 px on each side, 24 at the top and 8 at the bottom. At level edges it slides to show the edge.
- So the game behaves as in the original; the player just sees 2 blocks less to each side. Creatures can wake unseen, up to 2 blocks out.
- **Speed is no problem.** The engine scrolls 8 px per frame on both axes [B], so 16 px a step. The hero moves at most 10.

### Background and resting items

- Terrain, ladders, spikes, webs, altars, signs and doors are background tiles. Eligible treasure, items and shop goods can use tiles at rest. Loose crates and chests use sprites in every area.
- When a tiled item is touched, blasted or loses its floor, its tile is cleared and it becomes a sprite. It can use a tile again when it rests on a clean cell.
- This is the main answer to the limit of 8 sprites a line. It also matches the original's own static treasure.
- **Changes** go through a queue of cells, at most 32 per frame [E]. A blast grows from 25x24 to 48x43 px over its 10 pictures [R], so it breaks at most 16 blocks (64 cells). With the edges of their neighbours that takes about 3-6 frames, under the explosion sprites.

### Colour

- Only 117 of 804 sprites use 3 colours or fewer; the hero uses 13 [M]. Plain bricks, jungle and ice blocks already have exactly 3.
- **Background palettes** in the later areas. Each slot lists four NES colours in hexadecimal. The Mines use the ordinary and special-room rows in [mine-palettes.json](overrides/mine-palettes.json).

  | Area | BG0 | BG1 | BG2 | BG3 |
  |---|---|---|---|---|
  | Jungle | `0F 08 19 2A` | `0F 08 27 38` | `0F 07 2D 3D` | `0F 01 16 37` |
  | Ice Caves | `0F 21 11 31` | `0F 01 27 38` | `0F 07 2D 3D` | `0F 14 16 37` |
  | Temple | `0F 07 18 37` | `0F 18 27 38` | `0F 0C 2D 3D` | `0F 27 16 37` |
  | City of Gold | `0F 17 11 30` | `0F 07 17 38` | `0F 17 19 38` | `0F 01 16 37` |
  | Olmec | `0F 07 2D 37` | `0F 17 28 38` | `0F 07 2D 3D` | `0F 0C 16 37` |

  Jungle earth uses olive `$08` in the caves and between levels. The transition ledges add lighter olive `$18`, and the playable Jungle uses greens `$19` and `$2A` for grass and leaves. Embedded ore in the Jungle, Ice Caves and Temple uses the local earth ink in BG1 with warm `$27` and pale `$38` gold. The Temple's rim is orange, and the Jungle and Ice Caves use black for the rim shadows.

  Ice faces use solid middle blue `$21` for the source cyan. The back wall and earth keep their navy in BG1. Thin ice uses cyan and blue around its pale stripe, with BG1 navy in the lower quarters that contain only the dark edge. The smooth shop floor has pale gold trim. The last three rows keep the existing Ice Caves HUD colours.

  The Temple's bricks are olive `$18` with brown shadows and cream edges, and its level completed screen uses the same row and inks. Things that are grey in the source, or grey as sprites, rest in the Temple's BG2: push blocks, smash traps, stone doors, lit arrow traps, lamps, bones, the kapala and bloody spikes. Each source colour keeps its sprite ink, with black for the darkest.

  Wood and most props formerly sharing BG1 use BG2 in the Jungle and Ice Caves and BG0 in the Temple. Ladders and doors keep their existing rows. The Moai uses BG1 navy. The City keeps its own palette and its existing prop colours.
- **Sprite palettes:** hero; two for the area's creatures; gold, items and fire.
- **The hero, the damsel, the shopkeeper and the HUD are drawn by hand** from the start. Automatic reduction gives a first version of everything else, and hand-made files replace it where it looks poor (`overrides/`).
- **Volume:** 7,550 different 8x8 tiles in all sprites, counting mirrored ones once [M]. That is 118 KB of 1 MB, before dropping endings and title art.

### When to dither (user's rules, 26 December 2026)

1. An area that is one solid colour in the original stays one solid colour. Only a large background area, such as a sky, may use a pattern instead, and then the same pattern everywhere, without gaps or changes of phase at tile edges.
2. Where the original is already dithered or shaded in steps, the NES picture may be dithered again, as smoothly as the palette allows.
3. Where a tile lacks the colours of its neighbours, a pattern may lead gradually from one to the other.

Everything else is drawn without dithering.

### Dark levels

- The original darkens everything outside circles of light: 96 px around the hero shrinking to 32, 96 around flares, 32 around torches [R].
- NES: lit cells keep their usual palettes. An unlit cell uses the reserved black tile, and sprites outside the light are hidden.
- The edge is in 8 px steps, not smooth. That should look right for this machine.

### Olmec

A 64x64 px body needs all 8 sprites of a line. So he is background tiles: 8 vertical phases and 4 horizontal ones, about 2,300 tiles or 36 KB [E]. Eyes and debris are sprites. Decide after the other areas work.

## 6. Objects and CPU

**Memory** (MMC5; PRG-RAM window of 8 KB):

| | Bytes |
|---|---|
| Map: block kind and look, 2 bytes a cell, at most 42x55 | 4,620 |
| Live objects: 64 of 24 bytes | 1,536 |
| Sleeping things: 160 of 4 bytes (kind, place, contents) | 640 |
| Scores, shortcuts, options (battery) | 512 |
| **Total** | **7,308** |

**Limits:** 20 creatures awake, 20 loose items, 12 bits of rubble or blood, 8 moving solids. Resting treasure and resting push blocks are tiles and do not count. (Measured over 40,000 mines at the start of a level, in any 320x240 view: creatures at most 17, 14 in 99.9% of levels; loose items at most 18 and 14.) When full, the oldest rubble goes first and creatures never do. The original has no such limits. The reference generator tells us how often a view exceeds them, before we fix the numbers.

**Collision.** The original tests a box again for every pixel it moves. We compute the distance to the next block edge once, and get the same result, since blocks lie on a 16 px grid. Moving solids (push blocks, traps, ice) are a short extra list.

**Budget for one step, 59,560 cycles** [E]:

| | Cycles |
|---|---|
| Two vblank handlers, 2 x 2,000 (1,991 at most [B]) | 4,000 |
| Music and effects, 2 x 1,500 | 3,000 |
| Hero | 4,500 |
| 16 creatures at 900 | 14,400 |
| 28 items and bits at 300 | 8,400 |
| Touch tests | 5,000 |
| Sprite list, one build per step | 5,000 |
| Camera and scrolling, cell queue | 3,000 |
| **Total** | **47,300** |

Measured in the first load test (E3): 16 walkers and 28 falling items, without hero and touch tests, need 57,012 at worst, so the first engine is too slow; sprites (12,500) and camera (9,000) cost more than estimated here. The camera now moves once a step, as in the original, and things at rest cost next to nothing.

The estimate leaves 20%. If a step is late the game slows down, as real NES games did; it never skips logic.

**Later option:** draw at 60 pictures a second by placing sprites and camera halfway between steps. It costs about 6,000 cycles more and half a step of delay. Try it once the mines are finished.

**Creatures as a small language.** The GML of most creatures has the same form: status, timers, a few tests, a speed. We write each by hand as a Forth word on a shared set (`WALK`, `TURN-AT-EDGE`, `SEES-HERO?`, `HOP`, `HURT`). An automatic GML translator is not worth it: about 27 creatures matter, and translated code would be too slow.

## 7. Controls

| NES | Does |
|---|---|
| Left, Right | walk |
| B held + direction | run. In the original, holding attack also counts as running [R] |
| walk, then Down | run at once: the original's "down to run" (readme; characterStepEvent.gml:700-725). Down while standing still ducks, and he can crawl from there |
| Down + direction | crawl, and run with "down to run", as in the original |
| A | jump |
| B | whip, use or throw the held item |
| Down + B | pick up, put down |
| Up + B | open a nearby closed chest, crate or flare crate in any mode, without spending a bomb or rope. If nothing opens, B uses its selected mode |
| Select | next: whip, bomb, rope. In a shop with goods in hand: pay |
| Select + B, Select + A | bomb, rope at once |
| Start | pause, with a page after oScreen.gml 155-190: level, depth, money, kills, time, saves, and the cave's seed. Start again goes on; Select, let go alone, makes a new cave; Select + B dies and Select + A quits to the title, both only when held for 60 pictures (the original: the bomb and rope keys). While he dies or goes out, and in level 16, the picture just stands still as before, without the page |

The original's flare key is switched off in its own code [R], so no button is missing.

## 8. Sound

- **Effects:** the 59 sounds become short register scripts by hand, on pulse 1 and noise. About 20 are enough for the mines.
- **Music:** 8 songs, as note data for the MMC5's two extra pulses, pulse 2 and the triangle. A converter (`compiler/music-*.js`) makes a first version from the recordings. Start with the cave song.

## 9. Cartridge

- **MMC5**: palettes per 8x8 cell, scanline interrupt, up to 1 MB + 1 MB. The engine, the terminal prompt, the browser player and the tests all work with it today [B].
- No MMC5 boards are made any more, so it runs on emulators, in the browser player and on flash cartridges.
- **Keep the door open to simpler hardware:** RAM within 8 KB, colours on the 16x16 grid where possible, multiplication behind one word. Dark levels and the HUD split are what would need a second way.
- PRG [E]: engine 32 KB, game 96, generator and tables 48, music 160, screens and text 32. In all about 370 KB.

## 10. What comes from the earlier engine

| Part | Decision |
|---|---|
| `forth/vm`, `tools/cross.js`, `asm.js`, `nes.js`; `core`, `lang`, `prompt` | take |
| `draw.fth`, `engine.fth` | take; add the HUD split, a RAM map as source, the cell queue |
| `sound.fth`, `music.fth` | take; simplify |
| `player/` (browser), `tools/emu/` (MesenCE), test harness | take |
| `compiler/`: palette fitting, tile sharing, overrides, `png.js` | take the parts; the input side is new |
| `collide.fth`, `motion.fth`, `things.fth` | write new |
| `history.fth`, `xtime.fth`, parallax | leave out |

The files are copied, not shared; after this second game we will know what is really common.

**Folders**

```
compiler/   gm8.js (EXE reader), gml tables, tiles, sprites, spelunky2nes.js
reference/  the generator and the hero's motion in JavaScript, with viewer page
forth/      engine and game
overrides/  hand-made art, palettes, sound
player/     browser player
build/      everything generated (ignored by git)
```

### Trial: shared Forth for the NES and the Game Boy Color

`forth/stitch/` compiles one Forth source for both processors and removes the data stack while compiling. A trial creature
with small assembly words pasted in takes 1.06 times as long as hand-written code on the NES and 1.13 times on the Game
Boy; the limit set beforehand was 1.5. The snake's rules are the first to use it: about 936 cycles a step on average instead of
929, and every value equal to the reference. Movement and collision stay in assembly. The Game Boy version compiles the same file.
See `forth/stitch/README.md`.

## 11. Milestones

Each ends with something to look at and a test that can fail.

| | Result | Passes when |
|---|---|---|
| **M0** | EXE reader; page with all sprites, rooms and scripts | counts match section 1; every sprite drawn |
| **M1** | JS generator; page showing any seed and level | averages match the original's; path check done; object limits fixed from its counts |
| **M2** | NES: a generated mine to scroll through, with HUD | 1,000 seeds byte-equal to the reference; pictures equal to the converter's |
| **M3** | The hero: walk, run, jump, hang, climb, crouch, whip | 60 s of recorded input: never more than 1 px from the reference; jumps 14 and 23-26 px |
| **M4** | Bombs, ropes, items, gold, falling, death | a bomb anywhere leaves map and picture in agreement |
| **M5** | **Mines complete**, levels 1-4: 7 creatures, traps, shops, damsel, idol, ghost, sound, cave song | a full run by hand; worst step under 59,560 cycles; no lost sprites with 3 creatures on a line |
| **M6** | Jungle, then ice, then temple | as M5, for each |
| **M7** | Olmec, ending, scores, shortcuts | a complete game from title to ending |

**M5 is the first version worth showing.** M1 is already fun by itself: a web page that shows endless mines.

**Left out:** level editor and custom levels, the three bonus games (sun, moon, stars), key set-up. The tutorial comes back if space allows.

## 12. Risks, in order

1. **CPU with many creatures.** The figures of section 6 are estimates. In M3, before writing creatures, put 16 dummies on screen and measure.
2. **Sprites per line.** Shopkeeper, damsel, hero with item and a creature on one floor make 8 or more. Answers: resting things as tiles, then rotating priority, then narrower art.
3. **Readable art in 3 colours.** Try hero, snake, bat and spider by hand early, on real mine tiles.
4. **The smaller view.** Two blocks less warning for arrow traps. If it feels unfair, let the camera look ahead in the walking direction; the logic view stays as it is.
5. **The HUD split** with per-cell palettes. A one-day test in M2 settles it.
6. **Olmec** as background.

## 13. Owner's decisions

Decided 2026-12-22: mines first; publish in full. Running: B held, and walk then Down, as in the original; its separate run key (Shift) has no button here.

**Feel:** keep the original's wherever possible. Something may be given up when the NES forces it, and only then. Each such case goes into the list below with its reason and the numbers.

| Given up | Why |
|---|---|
| 2 blocks of view on each side | the NES screen is 256 px wide |
| smooth edge of light in dark levels | colours are per 8x8 cell |
| the 8 px at the left edge of the playfield are black, 248 px remain | the per-cell colour table holds 32 columns, a scrolled picture needs 33 |
| A large terrain change can take several pictures to appear | `PREPARE_DIRTY` sends up to four changed cells in a quiet commit or two while staging or streaming columns. One cell uses up to four 8×8 quarters because the tile and colour data both have to be written |
| a resting sprite can become background after its quarters have appeared underneath it. When the object moves or loses support, the sprite returns in the first changed picture. Up to one picture may still show the old tiles while the ordinary dirty queue removes them | the queue can send 16 quarters together. The ladder jar and the grid-aligned hanging spider fit in one picture. The spider uses plain grey in its four quarters, where the backdrop lines may disappear. New installations wait for a quiet queue and steady lighting. Dark edges stay sprites |
| A blast checks up to four terrain candidates per turn. When blasts overlap, one takes a full turn per game step, longest wait first, and the others hold their pictures | In the fixed 56-step overlap test, 4,679,880 → 4,112,967 cycles and 73 → 54 late pictures. In the 32 ordinary overlap states, 11 → 15 met the 56,200-cycle budget. All 104 fixed single-blast steps kept the original turn and got faster |
| A blast grows in three stages instead of ten. Its rubble is limited, snaps to one of four positions in each cell and can wait up to 15 steps. It passes through push blocks and water | The four low-priority effect slots are shared. Breaking a push block produces no blast rubble |
| while a bomb burns or explodes a step now and then takes 50 ms instead of 33 | about 1 such step in 38 in a hard test with several bombs at once; spreading the blast's hits over three steps was tried, left the original and gained nothing |
| a level has 64 slots for things and creatures. With fewer than 16 free, a gem or thing that is still inside a wall far from the picture gives its slot back and wakes anew when the hero or a blast comes near. Only its 20 steps in which a gem cannot be taken begin again; random numbers, place and wall stay the same. If 64 are in use and none of them lies in a wall, the next creature comes late, and a shot can lack a pellet | 8 KB of work RAM. In 12,000 mine levels 1.7 % have more than 64 things, the most 80; outside walls 99 % have at most 56, the most 69 |
| In the Ice Caves the hero uses the true height of thin ice and falling platforms. Things and creatures can hit the full 16-pixel underside. Blasts also check whole cells. Falling-platform breaks omit the original smoke and rubble | The directed rock and yeti cases hit early. The exact height lookup took up to 538 cycles per probe. The tables hold 16 platform timers and 32 moving blocks. Further platforms wait a step |
| Ice loosened by the yeti king stays in place if all 32 block records are in use or the idol’s boulder is active. A full terrain queue delays the fall | The boulder uses the moving-block workspace |
| In levels 13–15 magma and magma men sleep outside the wake zone, 20 pixels around the view | Classic’s magma man keeps going out of sight and eventually burns out. Classic removes magma more than four pixels beyond the view |
| Only one tomb lord spits at a time. Flies expire just outside the view and bite during their own turn | Classic lets lords spit independently, flies continue to the next wall and bites resolve after movement. An earlier sample of 4,500 caves had at most one lord. The two-lord case remains untested |
| In Temple lava, ordinary creatures can vanish as soon as their feet enter and leave no drops. Cavemen, shopkeepers and the Damsel can sink. Loose items use a single sample point and sink a pixel every 20 steps. A lit bomb bursts a step later | Classic lets bodies sink briefly and checks a wider area for loose items. In the directed shallow-lava case, a keeper entering unstunned now counts and drops his gold |
| a push block in Temple lava floats and sinks one pixel per 20 steps until it is one line above the floor. In levels 13–16 the submerged rope pieces vanish, and the rest burn back to the hook. The extending end stops at the surface. The Temple can draw a flame when an effect slot is free | Classic uses separate rope pieces and each submerged piece lights a flame. It keeps extending the rope through lava. The NES rope uses one object slot with a count of pieces |
| Olmec's yellow balls can create creatures until all 64 ordinary object slots are occupied | the balls use separate storage. A ball that bursts while all ordinary slots are in use still draws the same random numbers |
| A flying fish bone uses a small set of tilted frames | `FISHBONE_POSE` chooses a frame from its velocity. Classic uses `image_angle` in `oFishBone.gml:16–38` |
| A spear trap checks for targets every fourth step instead of every step. The blocks under a stolen idol start their timer one step later | The search covers up to 24 traps. Active Jungle spear frames now take two hearts from cavemen and shopkeepers, as the Temple controls already did. Side spears also take two hearts from the Damsel and can knock her out of the hero’s hands. Two directed hits near a fresh entrance still fit in two pictures. The relocation fixture took four pictures instead of three |
| an altar whose floor is blown away falls apart, and counts as defiled (kept as it was) | the original has no such rule: nothing in it looks under an altar. ROM and reference do the same |
| After revival by the Ankh the camera moves toward the hero at up to 16 pixels a step | Classic jumps there immediately. This renderer streams the incoming edge |
| Melted thin ice in the Moai reveals cave wall | Classic shows the ship’s wall there. The port uses the ordinary empty-cell backdrop |
| The Udjat Eye blinks when the gap to the Black Market door is less than 256 pixels horizontally and 216 vertically. The timer tops out at 255 steps, and a creature’s sound takes precedence | Classic measures 96 pixels beyond its wider view. The port uses a one-byte timer and shares the creature sound channel |
| A smash trap can hide the City of Gold entrance until it moves. Creature spawns share the 64-slot cap | The sceptre can open the door while it is covered. `GB_OPENS` records the open exit under the trap so it appears when the trap leaves |
| Ice Caves levels register up to 20 springs from the top of the map. A ready spring launches the first eligible rider in original type order, with creation order breaking ties | The directed cases passed for springs 10 and 20 and for competing riders. Eleven of 13,612 sampled caves exceeded the old limit of nine. The busy spring fixture fell from 11,079 to 9,367 cycles in the spring phase. The fresh cave and shop fixtures still took two pictures |
| A frozen caveman appears on the step after the ice breaks and waits if all 64 slots are occupied | The thaw pass runs before the next step’s cell edits. A thawed caveman keeps the original immunity to blasts, rays, waves and thrown objects |
| Light moves in 8-pixel steps and can trail a falling hero | The earlier exact-circle calculation took up to 60,308 cycles in one step |
| The Damsel and Tunnel Man use their own hanging picture during the duck-to-hang transition. Their accents and the Spelunker’s standing and running accents can drop on busy lines | The accent layer uses at most two sprites per line. The combined hero uses up to four. The draw can drop the layer when it runs out of CHR, staging space or sprite slots |
| cape and jetpack art shows in supported standing, looking and ladder poses. Rope, exit, moving cape and other equipment layers still need their own draw path | side equipment on the supplied moving poses can span 17–19 pixels, beyond two contiguous 8-pixel sprite columns. A separate layer can take four hero sprites on a line, before a held item or other creatures, against the eight-sprite limit |
| Crowded caves can make a logic step take three pictures instead of two | An earlier level 11 shop and saucer scene took about 72,000 cycles against a budget of about 56,200. In the kill-credit comparison, level 13 had 54 late steps in 300 and level 14 had 133 in 300 on both builds |
| Olmec’s room can take three or more pictures for a logic step, including in calm play | The seed 4 replay on `789e5d0b` had 605 late steps in 2,601, including 374 of 2,051 calm steps and 34 of 38 slam steps. It missed 674 pictures in total and at most three in one step. Building the body overlay averaged about 5,433 cycles in calm steps and 14,396 in slams |
| Olmec’s worshippers kneel and rise by default. `OLMEC_WORSHIPPERS=0` builds the room without them | The rise restores a scene from Classic. The timing above is for the default build |
| prices in a shop: on a line with more than 8 sprites the prices behind the nearest one flicker | the NES draws 8 sprites on a line; the farther prices take turns, so each is seen |
| Magma in levels 13–15 can leave a flame trail every other step if the last commit left nine spare sprite pieces and an effect slot is free. A saucer’s ray leaves no trail | Four effect slots are shared with other particles. A single ray can occupy seven trail slots in Classic |
| a water drop can fall from ice in the Ice Caves while a cosmetic slot and nine spare pieces are available | every fourth step checks one visible cell for an ice edge, a thin ice sheet or an ice lip. This approximates Classic's independent timers without drawing from the cave's random stream |
| One small picture moves toward the alien boss before its wave. Classic shows six. Smoke uses the poof picture | These effects share the four cosmetic slots |
| At two pictures per step, PAL timing gives 25 logic steps per second and NTSC timing gives 30. The browser player uses NTSC timing | PAL draws 50 pictures per second and NTSC draws about 60. The v1.1 cartridge’s timing is unverified on a real console |
| Some lethal hits count sooner than in Classic | A lethally whipped caveman and an already-stunned shopkeeper hit by a lethal blast counted immediately in the ROM. The keeper also dropped his gold immediately. Classic counted after they came to rest, on turns 32 and 55 in the two fixtures. Leaving early can change the exit tally |
| Jungle water uses solid dark teal | Background palette 3 uses `$0C` for the water and the marks that share its ink. Submerged sprites keep their colours |
| Fades at the Scores door and between finished caves | Classic cuts between rooms. The port shades the complete picture in vblank, including the HUD and sprites. Scores keeps its existing door steps. Ordinary exits add 24–25 NTSC frames before the next cave accepts input. |

### What the v1.2 checks covered

- **Result.** The full check on `c4142ef3` ran 118 tests: 114 passed and 4 failed. 11 MesenCE tests were skipped because the emulator was not set up.
- **Scores.** One failure was the test’s own. The scores room now opens with a fade, at another start number, and the test waited for the old one. With that corrected, 254,329 comparisons have no differences.
- **Speed.** `game`, `game-2` and `game-areas` missed their speed limits, as they did for v1.1. Late pictures in play came to 1 in 7 steps, 1 in 7 and 1 in 5 (v1.1: 1 in 7, 1 in 9 and 1 in 6). All their steps equal the reference.
- **One picture differs.** `game-areas`, seed 3428989595, level 15, step 158: the Damsel’s two eye dots are missing for one picture. The queue of colour fix-ups lies at the unused end of OAM. An explosion that found no sprite window had already written over it, and `WINDOW_FINISH` gives back the room but not the queue. The code is the same in v1.1. It is not repaired.
- **Altar statue.** Its head is drawn last. When creatures have taken the shared sprite windows, it is left out.

### What the v1.1 checks covered

- **Contact order.** Ordinary queued contacts follow Classic’s object type order, then creation order. The bat and shopkeeper checks cover both creation orders, as do the directed skeleton, ghost, hopper, giant spider, man trap, monkey, yeti, hawkman and vampire cases. After a keeper’s throw, later contacts recheck overlap and can find a creature newly in reach. A contact at zero hearts can still knock the hero back and make him blink. The directed check leaves his health at zero. Terrain and projectile hazards have separate handlers. The fixtures cover selected overlaps.
- **Hit and kill credit.** The brick wins when a bullet reaches a brick and a jar or skull together in the directed tests. A Damsel killed by her landing counts on that turn even when another pellet hits her. A caveman who survives a spear loses kill credit until a qualifying player hit restores it. The shallow-lava keeper test checks both the kill and the gold. The early-hit timing cases above remain open.
- **Olmec timing.** The merged gold and rope draw pass reduced late steps on seed 4 from 606 to 605 and on seed 14 from 74 to 73. Seed 25 stayed at 77. All 3,841 compared pictures matched. The later slam trial saved 57–60 overlay cycles per slam but recovered no late slam steps. On seed 4 it moved the overall count from 605 to 606 late steps with 674 missed pictures on both builds. The release retains the measured baseline.
- **Verification scope.** The contact fixtures and the Ice, Temple and spring replays ran in the project emulator. In the last contact comparison, Ice level 9 stayed at 16 late steps in 103 and Olmec stayed at 605 in 2,601. The spring routes kept their late counts. Temple level 14 went from 32 to 31 late steps in 132. The v1.1 release has no real-console or MesenCE verification in these checks.
