# Contracts between the parts

Everyone builds to this file. If something here is wrong, say so in your report; do not change it alone.

## Kinds: `compiler/kinds.js` is the only list
A map cell is 16x16 px and has two bytes, in two planes, row by row, `cols` bytes a row:
- **KIND**: what it does. `compiler/kinds.js` gives numbers, names and flags (solid, breakable, ladder, top, lethal, web, exit, shop).
- **LOOK**: how it is drawn. Look tables come from the art; the generator writes the look's number by name.

The mine is 42 columns by 34 rows. Room (rx,ry) starts at column 1+10rx, row 1+8ry.

## Things
What the generator puts into a level besides blocks: a list in creation order, 4 bytes each: `type, column, row, extra`.
Each type has a fixed pixel offset from its cell's top left corner (table in `compiler/things.js`, taken from the GML). Extra: goods 1 for sale, 2 dice house prize; damsel 1 for sale; dice 1-6; shopkeeper 1-7 the shop's type in the order of `SHOPS` in reference/gen.js, 8 guarding the exit; Kali head 1-3; scarab its counter 10-30; crates and chests 0, their contents are rolled when opened. The list ends with type 0.

## Random numbers (exactly this, in JavaScript and on the NES)
State: `x` (16 bits, never 0) and `w` (16 bits).
    x ^= x << 7;  x ^= x >> 9;  x ^= x << 8;     (16 bits)
    w += 0x6487;                                 (16 bits)
    r = (x + w) & 0xFFFF
    roll(n) = (r * n) >> 16                      0 .. n-1, n up to 65535
    rand(a, b) = a + roll(b - a + 1)
Start of a level from a 32-bit seed and level number L (1..16): `x = low16(seed) ^ (L * 0x9E37 & 0xFFFF)`, 1 if that is 0; `w = high16(seed)`.
Every `rand` of the GML whose result can matter is one roll, in the GML's order. Decided 2026-12-22: `and` and `or` stop early, so a `rand` that GameMaker would roll without using is not rolled. The odds stay the same, a third of the rolls goes away.

## Reference generator: `reference/gen.js`
`generate(seed, level, state) -> { cols, rows, kind: Uint8Array, look: Uint8Array, things: Uint8Array, start, end, path, flags, state }`
`start` and `end` are `{col,row,room}`, `path[row][col]`, `flags {dark, snakePit, shop, idol, altar, damsel, giantSpider, lockedChest, key}`, `rolls` the number of rolls used.
`state` carries what the original keeps between levels (made shops, Udjat eye, dark level had, ...).

## Hero and world in JavaScript: `reference/world.js`
`createWorld(level, seed)`, then `world.step(pad)` for one step of 1/30 s. Pad bits as in player/nes.js: A 80, B 40, select 20, start 10, up 8, down 4, left 2, right 1.
Objects have `x, y` in whole pixels, speeds in 8.8 fixed point. x, y mean the same point as in the original (its sprite origin).

## Art: `build/art/mines/`
- `chr.bin`: background tiles, 4 KB banks. `looks.bin`: 5 planes of 256 bytes: top left, top right, bottom left, bottom right tile number, then the ExRAM byte (palette << 6 | bank). So the 4 tiles of a look share bank and palette. `looks.json`: name to number.
- `pal.bin`: 32 bytes for $3F00: 4 background, 4 sprite palettes.
- `schr.bin`: sprite tiles, 8x16. `frames.bin`, `anims.bin`, `sprites.json`: SFRM and SANI sections: a count, then 2-byte offsets; a frame is n and n pieces (dy, tile, attribute, dx) counted from the object's origin; an animation is n and n pairs (frame, duration).
- `hud.bin`: tiles for HUD and text; ASCII 20-5F at tiles 20-5F.

## Sound: `build/sound/`
Channels: pulse 1 and noise for effects; pulse 2, triangle and the two MMC5 pulses for music. Formats are written down in `sounds/FORMAT.md` by worker gen, played on the NES by worker engine.
- `effects.bin`, `effects.json` (name to number, priority, length in frames). One tick is one NES frame, 60.0988 a second.
- `cave.bin`, `title.bin`: songs.

## Screen
Lines 0-23 HUD (0-7 blank), 24-230 playfield, the rest blank. HUD in name table 1 with ordinary attributes, playfield in name table 0 with ExRAM.
Logic view: 320x240 by the original's camera rule; the display is cut out of it (DESIGN.md, section 5).

## PRG-RAM, 8 KB at $6000, bank 0
    6000  KIND plane, 2310 bytes      6910  LOOK plane, 2310 bytes
    7220  things, 160 of 4 bytes      74A0  live objects, 64 of 24 bytes
    7AA0  level head, 34 bytes (generator)   7AD0  hero, 574 bytes, to 7D0D
    7D0E  free, for the game          7E00  battery: scores, shortcuts, options
In level 16 the thing list ends by $737B (86 records and a zero record). Lower LOOK starts at $737C. The generator drops buried loot before room prizes and keeps survivors in creation order.
While a level is made the generator also uses zero page $90-$CC, $6600-$66B5 and $74CC-$7A5F, so live objects are set up afterwards. Its code and data are PRG banks 9 and 10. It uses the multiplier at $5205/$5206: no NMI or IRQ code may touch that.

The 64 live objects lie as 24 arrays of 64 bytes, one per field, so that code reads `FIELD,x` with x = slot (decided 2026-12-22 for speed). Fields: type, flags, x (2), y (2), vx (2), vy (2), status, timer (2), hp, facing, frame, anim time, holder, 6 free.

## Page 1

0100-015C: the area's tables (L_CAVE to IG_KIND_FLAGS, compiler/game-areas.js), written by A_LOAD at every level start; limit 0170. The return stack above must stay over 0170: game.js and game-areas.js fail if it does not, or if anything else writes to the tables. Do not push arrays: $6810-$684B keeps page 0 while the boulder's code calls the altar's (BL_AWAY). After gameplay completes, DARKER can reuse the first 49 bytes to keep the unfiltered sprite list and its count until RELIGHT has redrawn it under the new light.

## Who owns which files
gen: compiler/gm8.js gml*.js things.js sound*.js. levels: reference/gen*.js, forth/forth/gen*.fth, forth/gen.sh, compiler/gen-*.js, player/test/gen.js, and kinds.js and things.js. sound: sounds/ except FORMAT.md and INVENTORY.md (gen), compiler/music*.js. engine: forth/, player/, tools/. art: compiler/art*.js tiles*.js sprites*.js, overrides/. hero: reference/world.js hero*.js and all other reference/ files; forth/forth/hero*.fth, forth/hero.sh, player/test/hero.js.
Others ask for additions to kinds.js and things.js in their report.

## Banks of the game ROM (decided 2026-12-22)

PRG, 8 KB each: 0, 1 code; 2 level data, light; 3 fixed code; 4 effects and pitch table; 5-8 sprite frames; 9, 10 generator; 11 the code of the light (dark levels use bank 2 like the others; unlit cells show tile $FF); 12 cave song; 13 title song; 14 still screens; 15-17 creatures; 18-20 items and hero actions; 21 the game's own rarely used code, 22 the pictures between levels and tables of the light; 23, 24 creatures; 25 the hero, 26 shops and the waking of things, 27 the game's overflow, 28, 29 weapons, altar, idol; 30 prompt; 31 mirror of 3. Banks from 32 on: PLAN.md. CHR, 4 KB each: 0 status bar; 1-3 mines tiles; 4-7 notice, title, transition, game over; from 8 sprites.

$D700 of bank 2: look of a resting thing, one byte per thing type, 0 = none. Code that switches the data bank restores it from a variable, never a fixed $82.

Game ROM files (worker levels): forth/forth/game*.fth, forth/game.sh, compiler/game-bank.js, player/test/game.js, game.lua.

Creatures on the NES (worker mobs): forth/forth/mobs*.fth, forth/mobs.sh, player/test/mobs.js, compiler/mobs-*.js. Light in dark levels (worker gen): forth/forth/light*.fth, forth/room-light-test.sh, player/test/room-light.js. Checks (worker gen): tools/check.js, tools/budget.json.

Items on the NES (worker hero): forth/forth/item-*.fth, forth/item-game.sh, player/test/item-game.js. They use the words of items.fth (worker engine) and add the rules of reference/world.js.

Creatures on the NES (worker mobs; details in the head of forth/forth/mobs.fth):
- $7000-$718F, behind the LOOK plane of 42 rows, belongs to play while a level runs: creatures and traps $7000-$7105, at $70DA-$70DD the random numbers of play (x, w), set by the game after the generator's draws; $7106-$7168 loose blocks per column and row (56 rows); $716A-$718F blocks off the grid (38). Generators write here too: nothing survives a generation. $6800-$68FF is KIND of rows 48-54 in level 16.
- Levels 13–15 use $6899–$68FB for smash-trap scratch and the creature-grid snapshot. $6899 is its saved size, $689A–$68A1 hold the doubled hero and view coordinates, $68A2 holds grid validity, $68A3–$68B3 hold the tomb-lord list and its count, and $68B4–$68FB hold the 18 saved block records. In level 16 the same region holds KIND.
- Zero page $00-$3B is scratch during MOBS-STEP: it is the deep end of the data stack, so the caller is at most 34 cells deep.
- For creatures OWIDTH/OHEIGHT hold cached cells, OXF the status, OTIMERL the counter, OFL bit 0 active, bit 3 known, OFACE 1 right, 0 left.
- A shopkeeper uses OFL bit 6 to record that his death loot has been handled. Slot allocation clears the bit.
- In levels 2–15, one free object slot is marked OTYPE $80 with clear OFL and no order entry. The first ghost releases the reservation to the allocator when it is summoned.
- Types: $E0 jumping spider; $E1-$E6 giant spider, skeleton, ghost, sight, web ball, bullet.
- MDIRTY is set to 1 after every change of a cell or push block.
- Light, while a level of the mines runs: its bitmap of static lamps (old light for 34 rows, test ROM only; the game's must keep off it) in $6EA4-$718F, its queues and scratch in $6594-$67FF.
- Off-grid push blocks: one list for items and creatures at $6906-$690E (count, 64-bit map of the H_BLOCKS slots), written by the engine's words, rebuilt when a block has moved. 
- Items: $7190-$71EF, order of creation (64 bytes) and 32 bytes of state; $71F0-$7215 is taken, by creatures and shops, see below. Same random numbers of play as the creatures.
- Types made in play: $E7 gold chunk, $E8 bomb, $E9 explosion, $EA rope thrown, $EB rope end, $EC rope top, $ED rope segment, $EE arrow. Everything else uses the number of the thing in compiler/things.js.
- Order of one step, as in reference/world.js; what an item does to a creature (hit, blast, whip) goes through words of worker mobs, what a creature drops through words of worker hero. Both name them in their reports.

Creatures since K1b2: also banks 23 (shopkeeper, damsel, giant spider) and 24 (boulder). RAM $71F0-$720E, $7210-$7215. Types: $EF emerald, $F0 sapphire, $F1 ruby (small gems), $F2 diamond (compiler/game-link.js); a gem touched by the ghost becomes $F2. The boulder is no object and has no type; its state is in mobs-rock.fth.

From 2026-12-22 10:40 worker mobs owns the items too: forth/forth/item-*.fth, forth/item-game.sh, player/test/item-game.js, reference/world.js; bank 25 for shops, weapons, altar, idol. Equipment flags $7BA0-$7BA5. $7E70-$7E77 SPRITE_CHR_NEXT (sprite windows, engine).

Bank 22 is in use since N6-3b: the pictures between levels (game-tally.fth).

Counters of the game in RAM: $7F80-$7FDF (BOMBS $7F80, ROPES $7F81, MONEY $7F82 3 bytes, GAINED $7F89 3 bytes, KILLS $7F8E 8 counters, LOOT $7F96 11 counters). REGION $7E7F: 0 NTSC, $80 PAL, 2 Dendy; set at power-on, nobody else writes it.
Banks since W1b: 26 = waking of things (forth/forth/item-wake.fth, worker mobs), RAM $7CC0-$7D07; 27 = the game's own overflow (worker levels), who also uses $7FD7-$7FDB. WAKE-REST is called once a step, at its end; the item test's clock stops there.
Shops (H8d1): forth/forth/item-shop.fth in bank 26, which is full with it; RAM $720F, $721B-$721F. Bank 28 = weapons, altar, idol (H8d2, worker mobs), since bank 25 holds the hero's code of the game. Bank 29: $C000-$D7FF altar, idol, teleporter (mobs), with their jump table at $DFE8-$DFFF; $D800-$DFE7 the whip, if it needs room (hero). Doors for IG_FAR lie in page $DF.
The later areas: banks, RAM and owners are in PLAN.md.
RAM that looks free and is not: $7E46-$7E4F (the area's frame banks, Kapala, the ghost's loot, the hero's layers, $7E4F GB_EYETIME); $7ED5-$7EDF (Olmec's background; in levels 5-8 $7ED5-$7ED7 are the scratch of area-cells.fth); bit 6 of $6718-$672F (state of the jungle's spear traps; the bit: in a dark level its spear is in the light); $6860-$6898 (falling platforms in the ice caves, smash traps in levels 13-15) and $6899-$68FB (levels 13-15: the block list of the creatures' grid, M_TRAP_ in game-beasts.fth). `node compiler/ram-check.js`, part of every build, finds two names for the same byte; where it and this file differ, it is right.

In dark levels the light loader copies the Temple light routines to PRG-RAM bank 2 at $D400-$D4FF. These routines load separately from the general light tables to preserve the live light state between the two ranges.

The light of dark levels (2026-12-23, compiler/light-bank.js, forth/forth/game-light.fth): CPU RAM $05FA-$05FF (LIGHT_HIDES, LIGHT_GIVEN, L_RUNS, L_TOTAL, L_ENABLED, L_TILE_ROWS); PRG-RAM bank 2 $C500-$DC3F and $DD00-$DDBF (what is behind floors), made anew at the start of every dark level and when a level gets dark in play, so others may use it in levels that are never dark. ROM: bank 11 (code at $A000, doors $BFE8-$BFF6), bank 22 from $D000 (tables, copied into the RAM). With light on, changed cells go with the first half of a step when the light has much to send. The game's RAM of the mines ends at $7E46. Types: $F5 flare, $F6 Udjat eye, $F7 ball.

Jungle cosmetics use the existing four low-priority slots (EFF_T/EFF_A and coordinates) and the existing FX_ORIGIN at $05F4–$05F7 during calls. A live monkey uses OFL bit 6 for water contact. A fire frog bomb uses OANIM bit 7. Slot allocation clears both latches.

Blood of the creatures: a kind given to FX_EMIT carries in bits 5-7 the drops less 1. EFF_XH bits 4-7 hold the drops less 1 of a blood picture, 16 at most; only bits 0-3 are the place. When the four slots are full, blood takes that of a cosmetic effect (kind 22 or more), then any other, and else adds to the youngest blood: the kapala's count does not depend on what is drawn. MSPIKES ($70DF) is 0 without spike shoes and not 0 with them; when he stomps with them on, MSTOMP puts slot + $80 of the creature there, and FX_STOMPED takes that away in the same step. A bullet that has hit one of the mines' creatures keeps his type in OSTATUS and his lives in OHP until GONE. OANIM 32 is still "taken away": no kill, no blood.
