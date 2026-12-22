# MMC5 Forth engine

The engine builds with Node and the shell. It uses the inherited standalone 6502 Forth VM, host compiler and MMC5 emulator. The test graphics are a generic font and original geometric patterns. No game-specific data is required to build.

## Build and test

```sh
forth/build.sh
node player/test/boot.js
node player/build.js build/engine/forth/hello.nes build/nes.html
```

The outputs are under `build/engine/forth/`. The release ROM is hello.nes and the development ROM is repl.nes. The latter listens on emulator debug ports $401F (input byte, or 0) and $401E (output byte). The boot test compiles and runs a new Forth definition on the ROM itself and checks both the rendered pixels and the full/fast emulator state.

## CPU address space

| Range | Use |
| --- | --- |
| 0000-007F | 64-cell data stack, X=$80 when empty, top cell little endian |
| 0080-00EF | engine and application zero page |
| 00F0-00F1 | VM instruction pointer |
| 00F2-00F3 | VM current word |
| 00F4-00F5 | VM scratch, also used by division |
| 00F6-00FF | available engine scratch |
| 0100-01FF | CPU return stack, shared with Forth return stack |
| 0200-02FF | sprite DMA page |
| 0300-031F | writable copy of image header, including dictionary and variable pointers |
| 0320-05FF | compiler-assigned variables |
| 0600-07FF | reserved engine buffers |
| 6000-6905 | KIND plane, 2,310 bytes |
| 6910-7215 | LOOK plane, 2,310 bytes |
| 7220-749F | things, 160 records |
| 74A0-7A9F | live objects, 64 records |
| 7AA0-7DFF | application workspace, also the standalone development dictionary |
| 7E00-7FFF | reserved settings and scores |
| 8000-BFFF | fixed 16 KB of compiled Forth |
| C000-DFFF | switchable 8 KB of data |
| E000-EFFF | high fixed code |
| F000-FFF9 | VM, optional code behind VM |
| FFFA-FFFF | NMI, reset, IRQ vectors |

The standalone prompt has 864 bytes of dictionary space before reserved storage. Game builds must reserve any workspace also used by a development prompt. Do not compile more than fits.

## Cartridge

NES 2.0 mapper 5, 8 KB volatile PRG-RAM, NTSC. Registers $5100=3, $5102=2, $5103=1, $5113=0. PRG banks 0,1,2,3 occupy $8000, $A000, $C000, $E000 on reset. Bank 3 is copied to the last physical bank for mapper power-up. The data build has optional banks 4–29 at $C000 and a prompt in bank 30. The standalone 32 KB ROM uses just banks 0–3. Background CHR is addressed in 4 KB banks in the level engine.

Forth cells are 16 bits. Host compilation stitches primitives into native code and emits machine code for CODE words. Threaded words compiled at the prompt use the VM. CODE routines must preserve X unless deliberately changing the data stack. Interrupts preserve all CPU registers and never use VM scratch.

## RAM map renderer

`forth/level.sh` builds an original synthetic-map demo. The data bank at $C000 has the five LOOK tables, palette at $C500, and test KIND and LOOK data at $C600 / $CC00. The engine reads world cells from the two PRG-RAM planes. Populate `COLS`, `ROWS`, display limits `MAXX/MAXY` and logic limits `MAXLX/MAXLY` before SETUP and INIT_SCREEN.

- `FOLLOW ( x y -- )` updates the logic camera with the configurable dead zone and sets the display target. `PREPARE` moves each axis up to 8 pixels, prepares up to one new row and one new column and the next dirty cell.
- `CHANGE-CELL ( kind look col row -- ok )` changes both planes and queues the coordinate. Returns false on an invalid coordinate or a full 32-cell queue, leaving the planes unchanged. One cell's visible tiles are flushed per published frame; offscreen tiles are loaded from RAM later.
- `SEND` publishes all prepared buffers. The main loop must wait for READY to clear before reusing them. NMI skips updates when READY is zero.
- The display playfield wraps into physical CIRAM page 0 and 1 KB ExRAM, with the left 8 pixels masked. The full 256-pixel width would require 33 distinct columns while fine-scrolling. The HUD uses physical CIRAM page 1 and regular palettes. NMI selects it with $5105=$55 and $5104=0. IRQ 23 sets the playfield scroll/address and switches back to page 0 and extended attributes during horizontal blank. IRQ 230 turns off the background and keeps sprite rendering enabled.
- NMI uses only dedicated ROWADDR and display snapshot addresses. It preserves A, X, Y and does not touch the mapper multiplier or main code's scratch.

`node player/test/level.js` and its `--slow` variant compare every pixel to a JS renderer during scrolling, at 40 target positions, after random mutations and through a set of logic camera moves. External MesenCE check is listed in build/engine/NEEDS-RUN.

## Sound allocation (worker gen)

The sound player has $80-$8F zero page, $0680-$06FF CPU RAM, and PRG bank 4 (select $84 in $5116 at $C000). Code can go in the fixed $E000-$EFFF segment using the compiler's --high option. Restore $5116 to $82 after any banked sound data access, since the level renderer and object code use data bank 2. Reserve 1,500 CPU cycles per frame for sound, included in the step budget. The low VM data stack ends below $80, and the engine scratch begins at $90.

## PRG bank allocation for the converter and generator

The combined ROM reserves bank 2 for engine lookup tables and level metadata, bank 4 for sound, banks 5–8 for sprite frame sections (one 8 KB window per art group), banks 9–29 for the generator's tables and data (168 KB), and bank 30 for the optional Forth prompt. Banks 0, 1 and 3 are fixed engine/application code. Bank 31 is the reset mirror of bank 3. The generator may map banks 9–29 with values $89 through $9D in $5116 and should restore $82 before calling the renderer.

## Object and step engine

`forth/step.sh` builds a synthetic stress ROM with 16 walkers and 28 falling items. `forth/step.sh --large` builds 20 walkers and 32 items. Both are tested by `node player/test/step.js [--large]`. The test fixtures are independent of game assets and use one-piece and multi-piece frames.

The main loop publishes an intermediate picture by moving the last sprite list with the camera, runs logic, then prepares and publishes the new sprite list. The ready handshake freezes the display snapshot until the next coherent upload. A late logic step repeats the last complete picture and delays subsequent steps, never dropping a step. Intermediate OAM drops pieces clipped by the new camera; newly revealed pieces appear in the next full list. A sprite overlapping the HUD or bottom boundary is clipped as a whole 8x16 piece.

Object fields match CONTRACTS.md. Extra bytes 18/19 store fractional position, 20/21 box width/height, 22 creation extra, 23 the source thing index ($FF for a direct allocation). Object flag bit 0 is awake, bit 1 creature. Type zero means free. `OBJECT-AT ( slot -- addr )`, `OBJECT-NEW ( type -- slot|-1 )`, `OBJECT-FREE ( slot -- )`, WAKE-OBJECTS and MOVE-OBJECTS implement pool and fixture motion. Live sleeping objects retain their complete state in their slot; a full pool defers new things until a slot is freed. Creation order is preserved and removed things are not respawned. A later game policy must recycle dormant static records when more than 64 distinct things have been encountered.

Collision API: BOX and BOX2 contain x/y words, BOXSIZE and SIZE2 contain width/height words. SWEEP ( delta axis -- actual ) takes a signed byte delta and axis 0 or 2, modifies BOX and sets HIT on a collision. It tests only the crossed grid lines, checking all perpendicular cells. TOUCH? compares half-open boxes. KIND flags at $C540 come from compiler/kinds.js. The synthetic walkers and falling objects have specialized 8px-wide movement routines; the general sweep handles arbitrary box sizes and signed deltas.

Sprite frame banks 5–8 each contain an SFRM section at $C000 and optional acceleration tables at $DD00-$DFFF. `node forth/tools/pack-frames.js frames.bin bank.bin` generates such a bank. Set FRAMEBANK to the corresponding MMC5 ROM bank value ($85–$88). The drawer restores bank 2 before returning. Thing origin dx/dy/category tables in bank 2 are at $D400/$D500/$D600. Category byte bit 1 marks creatures. The current fixtures use zero offsets and original test types.

Engine scratch includes $0600-$066A and the cache at $F6-$F8. The engine's NMI uses $CD-$D2 and its own buffers. Forth variables are currently allocated through $049D. The audio reservation remains $80-$8F, $0680-$06FF and bank 4.
