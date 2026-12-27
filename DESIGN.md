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
  | Temple | `0F 07 2D 37` | `0F 2D 27 38` | `0F 01 2D 3D` | `0F 27 16 37` |
  | City of Gold | `0F 17 11 30` | `0F 07 17 38` | `0F 17 19 38` | `0F 01 16 37` |
  | Olmec | `0F 07 2D 37` | `0F 17 28 38` | `0F 07 2D 3D` | `0F 01 16 37` |

  Jungle earth uses olive `$08` in the caves and between levels. The transition ledges add lighter olive `$18`, and the playable Jungle uses greens `$19` and `$2A` for grass and leaves. Embedded ore in the Jungle, Ice Caves and Temple uses the local earth ink in BG1 with warm `$27` and pale `$38` gold. The Temple's rim is orange, and the Jungle and Ice Caves use black for the rim shadows.

  Ice faces use solid middle blue `$21` for the source cyan. The back wall and earth keep their navy in BG1. Thin ice uses cyan and blue around its pale stripe, with BG1 navy in the lower quarters that contain only the dark edge. The smooth shop floor has pale gold trim. The last three rows keep the existing Ice Caves HUD colours.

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
| 1 changed cell a frame gets drawn (a big blast appears over several frames) | time in vblank; to be measured in E3 and improved if it shows |
| a resting sprite can become background after its quarters have appeared underneath it. When the object moves or loses support, the sprite returns in the first changed picture. Up to one picture may still show the old tiles while the ordinary dirty queue removes them | the queue can send 16 quarters together. The ladder jar and the grid-aligned hanging spider fit in one picture. The spider uses plain grey in its four quarters, where the backdrop lines may disappear. New installations wait for a quiet queue and steady lighting. Dark edges stay sprites |
| a blast checks up to four terrain candidates per turn. When blasts overlap, one takes a full turn per game step, longest wait first, and the others hold their pictures | on 56 fixed steps with several blasts, 4,679,880 → 4,112,967 cycles and 73 → 54 late pictures. In the 32 ordinary overlap states, 11 → 15 meet the 56,200-cycle budget. All 104 fixed single-blast steps keep the original turn and get faster |
| a blast's reach grows in three stages instead of ten; at most 4 pieces of rubble are there at a time, one big and two small ones of a wall. They come where the original's do, but always at one of four places in the cell, wait up to 15 steps while the picture has no time for them, and go through push blocks and water; a push block that breaks makes none | the same |
| while a bomb burns or explodes a step now and then takes 50 ms instead of 33 | about 1 such step in 38 in a hard test with several bombs at once; spreading the blast's hits over three steps was tried, left the original and gained nothing |
| a level has 64 slots for things and creatures. With fewer than 16 free, a gem or thing that is still inside a wall far from the picture gives its slot back and wakes anew when the hero or a blast comes near. Only its 20 steps in which a gem cannot be taken begin again; random numbers, place and wall stay the same. If 64 are in use and none of them lies in a wall, the next creature comes late, and a shot can lack a pellet | 8 KB of work RAM. In 12,000 mine levels 1.7 % have more than 64 things, the most 80; outside walls 99 % have at most 56, the most 69 |
| in the ice caves only the hero knows the true height of a falling platform and of thin ice, 9 pixels and less. Things, creatures and blasts take both for a full block of 16, at rest and while the platform falls: a stone on one lies right, one thrown up from below stops 7–11 pixels too early. A platform that breaks makes no smoke or rubble yet | the creatures and things look at whole cells; a second height in their tests would cost every one of them in every area. At most 16 platforms count at once, and 32 blocks move at once: what comes after them waits a step |
| ice that the yeti king's yell loosens stays where it is while 32 push blocks are in the level or the idol's boulder rolls (proposed) | the blocks' table holds 32, and the boulder uses its place in memory. If only the queue of changed cells is full, the ice waits and falls a step or two later |
| in levels 13-15 magma and magma men stand still outside the awake zone (20 pixels around the view), as all other creatures do (proposed) | in the original a magma man goes on out of sight and burns down there, and magma more than 4 pixels outside the view is removed at once. Each man off the view would cost about 2,400 cycles a step |
| the tomb lord's flies: only one lord spits at a time, a fly that is more than 4 pixels out of the view is gone, and it bites in its own turn (proposed) | in the original every lord spits when he likes, a fly goes on to the next wall however far, and all bite after everybody has moved. No level has more than one lord (4,500 counted), so the first is never seen; the others save slots and a second search through all creatures |
| lava, levels 13-15 (proposed): creatures of the mines are gone as soon as their feet are in it and leave no skull or gems, only men and the damsel sink; a thing sinks by whole pixels, one in 20 steps, and is looked at in one point; a lit bomb bursts a step later; what lay on the lava's floor from the start stays | in the original all sink for a moment, and what they leave mostly falls into the lava too. It saves slots, a fraction for each thing and four looks into the map |
| a push block in Temple lava floats and sinks one pixel per 20 steps until it is one line above the floor. In levels 13–16 the submerged rope pieces vanish, and the rest burn back to the hook. The extending end stops at the surface. The Temple can draw a flame when an effect slot is free | Classic uses separate rope pieces and each submerged piece lights a flame. It keeps extending the rope through lava. The NES rope uses one object slot with a count of pieces |
| Olmec's yellow balls can create creatures until all 64 ordinary object slots are occupied | the balls use separate storage. A ball that bursts while all ordinary slots are in use still draws the same random numbers |
| a fish bone does not turn while it flies (proposed) | in the original it turns with its flight, `image_angle`. It would need eight more pictures in the page of the jungle's creatures, which is full |
| spear traps look around in every fourth step, a spear hurts no creature of the mines, and the blocks under a stolen idol begin to count a step later (proposed) | in the original each trap looks for the nearest thing, creature and block in every step, which costs too much with 24 traps, and the blocks count in the same step |
| an altar whose floor is blown away falls apart, and counts as defiled (kept as it was) | the original has no such rule: nothing in it looks under an altar. ROM and reference do the same |
| after the ankh has brought him back the picture runs to him at 16 pixels a step; the original's jumps there at once (proposed) | the console cannot redraw a whole picture in one step |
| a cell of thin ice that has melted in the moai shows the cave behind it, the original the ship's wall (proposed) | one rule for all emptied cells |
| the Udjat eye blinks while the black market's door is less than 256 to the side of him and less than 216 above or below; it waits 255 steps at most, and its sound gives way to a creature's (proposed) | the original looks 96 beyond its own, wider picture; one byte; one sound of creatures a step |
| the gold door opens only once a smash trap that rests before it is gone; a creature looks around only while a slot is free (proposed) | the cell's kind says one thing at a time; the City's gold can fill all 64 slots |
| springs, levels 9-12 (proposed): they rest while out of view; whoever stands on one in the same step flies, not only the first one found; only the first 9 of a level, counted from above, work | so nothing depends on the order of the creatures, and there is no look at what nobody sees. 11 of 13,612 levels have more than 9 |
| cavemen in the ice, levels 9-12 (proposed): the man is there one step after his ice is gone; with all 64 slots in use he waits for one | cells can change until the end of a step. As in the original he feels no blast, ray, wave or thrown thing for the rest of his life, but whip, bullet and stomp |
| light moves in steps of 8 pixels and may trail a falling hero a little (in work) | exact circles cost up to 60,308 cycles a step |
| the Damsel and Tunnel Man use their own hanging picture during the duck-to-hang transition. Their accents and the Spelunker’s standing and running accents can drop on busy lines | the Damsel has her own frame bank in each area. Her page uses 142 of 255 records, and the common extra page uses 169. The accent layer uses at most two sprites per line, and the combined hero uses at most four. The draw drops the layer when the CHR, staging or OAM budget is spent |
| cape and jetpack art shows in supported standing, looking and ladder poses. Rope, exit, moving cape and other equipment layers still need their own draw path | side equipment on the supplied moving poses can span 17–19 pixels, beyond two contiguous 8-pixel sprite columns. A separate layer can take four hero sprites on a line, before a held item or other creatures, against the eight-sprite limit |
| in the most crowded caves, such as a shop on level 11 with saucers about, many steps take three pictures instead of two, so play slows down for that time | such a step needs about 72,000 cycles of the 56,200 there are, spread over the hero, things, creatures and sprites; no single saving is large enough. Quieter caves on the same level keep full speed |
| Olmec's room sometimes needs three or more pictures for a logic step, including calm play | in the seed 4 replay, 446 of 2,493 calm steps are late and no step misses more than three pictures. Rebuilding the body overlay and updating creatures and loose gold share the two-picture budget. Each logic step still runs in order |
| Olmec's worshippers kneel and rise by default. `OLMEC_WORSHIPPERS=0` builds the room without them | their rise restores a scene from the original. The seed 4 comparison used for the decision had 553 late calm steps out of 1,767 with worshippers and 290 out of 2,078 without them, about 15 and 7 percent slower than ideal. The default build now has 454 late calm steps out of 1,767 |
| prices in a shop: on a line with more than 8 sprites the prices behind the nearest one flicker | the NES draws 8 sprites on a line; the farther prices take turns, so each is seen |
| magma in levels 13–15 can leave a flame trail every other step if the last commit left nine spare pieces and an effect slot is free. A saucer’s ray leaves no trail | there are four slots shared with blood, smoke and flashes. The ray bank has three bytes free. At one birth per step and seven steps per trail sprite, a single ray can occupy seven places in Classic |
| a water drop can fall from ice in the Ice Caves while a cosmetic slot and nine spare pieces are available | every fourth step checks one visible cell for an ice edge, a thin ice sheet or an ice lip. This approximates Classic's independent timers without drawing from the cave's random stream |
| before the alien boss's wave one small picture runs to his middle, the original has six; smoke uses the picture of the poof | the same four places |
| on European (PAL) consoles the game runs a sixth slower; emulators run it at full speed | those consoles draw 50 pictures a second, not 60; to be improved if somebody needs it |
