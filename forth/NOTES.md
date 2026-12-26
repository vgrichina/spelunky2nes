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
| 0080-008F | reserved for sound |
| 0090-00E5 | engine zero page (phase-local scratch aliases documented below) |
| 00E6-00E9 | application scratch, released to worker levels; lighting shares this only between calls |
| 00EA-00EF | engine drawing scratch |
| 00F0-00F1 | VM instruction pointer |
| 00F2-00F3 | VM current word |
| 00F4-00F5 | VM scratch, also used by division |
| 00F6-00F8 | KIND row pointer cache |
| 00F9-00FC | reserved for hero |
| 00FD-00FF | reserved for worker levels |
| 0100-01FF | CPU return stack, shared with Forth return stack |
| 0200-02FF | sprite DMA page |
| 0300-031F | writable copy of image header, including dictionary and variable pointers |
| 0320-05FF | compiler-assigned variables |
| 0600-066A | engine collision, object and sprite scratch |
| 066B-067F | controller state and repeat timers |
| 0680-06FF | reserved for sound |
| 0700-07FF | resting-thing tile overlays: saved look, column, row, placed look. In creature slots, REST_OLDLOOK is the full eight-bit blast-hit mask, valid when OFL bit 7 is set. |
| 6000-6905 | KIND plane, 2,310 bytes |
| 6910-7215 | LOOK plane, 2,310 bytes |
| 7220-749F | things, 160 records |
| 74A0-7A9F | live objects, 24 field arrays of 64 bytes |
| 7AA0-7DFF | application workspace, also the standalone development dictionary |
| 7E00-7E6F | reserved settings and scores |
| 7E70-7E77 | eight staged sprite CHR bank bytes, reserved for A9 |
| 7E78-7E7E | area/window selection, loan state and loader scratch |
| 7E7F | REGION, written by VM reset (0 NTSC, $80 PAL, 2 Dendy) |
| 7E80-7E83 | optional water palette state |
| 7E84-7EC3 | dirty cell QUEUE, 64 bytes |
| 7EC4-7ED3 | moving-solid coarse occupancy grid |
| 7ED4 | occupancy validity |
| 7ED5-7FFF | remaining settings and scores; game counters as in CONTRACTS |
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
- `CHANGE-CELL ( kind look col row -- ok )` changes both planes and queues the coordinate. Returns false on an invalid coordinate or a full 32-cell queue, leaving the planes unchanged. Two cells are drained in the first (staging) vblank, two more when columns are pending in the commit vblank, or four when no columns are pending. Offscreen tiles are loaded from RAM later. Call HERO-DIRTY after any successful CHANGE-CELL so the hero’s collision cache is invalidated.
- `SEND` publishes all prepared buffers. The main loop must wait for READY to clear before reusing them. NMI skips updates when READY is zero.
- The display playfield wraps into physical CIRAM page 0 and 1 KB ExRAM, with the left 8 pixels masked. The full 256-pixel width would require 33 distinct columns while fine-scrolling. The HUD uses physical CIRAM page 1 and regular palettes. NMI selects it with $5105=$55 and $5104=0. IRQ 23 sets the playfield scroll/address and switches back to page 0 and extended attributes during horizontal blank. IRQ 230 turns off the background and keeps sprite rendering enabled.
- NMI uses only dedicated ROWADDR and display snapshot addresses. It preserves A, X, Y and does not touch the mapper multiplier or main code's scratch.

`node player/test/level.js` and its `--slow` variant compare every pixel to a JS renderer during scrolling, at 40 target positions, after random mutations and through a set of logic camera moves. External MesenCE check is listed in build/engine/NEEDS-RUN.

## Sound allocation (worker gen)

The sound player has $80-$8F zero page, $0680-$06FF CPU RAM, and PRG bank 4 (select $84 in $5116 at $C000). Code can go in the fixed $E000-$EFFF segment using the compiler's --high option. The mapper shadow at $06CE is shared with sound. Restore the selected bank from the shadow after temporary accesses; engine LEVEL-BANK maintains the persistent level bank and the shadow. Reserve 1,500 CPU cycles per frame for sound, included in the step budget. The low VM data stack ends below $80, and the engine scratch begins at $90.

## PRG bank allocation for the converter and generator

The game bank map in CONTRACTS.md now assigns bank 2 light level data, 4 effects, 5–8 sprite frame sections, 9–10 generator, 11 dark level data, 12–13 songs, 14 still screens, 15–29 free, 30 prompt and 31 reset mirror. Banks 0, 1 and 3 hold fixed code. Use LEVEL-BANK to select the persistent level bank ($82 or $8B), and keep the shared mapper shadow current when mapping other data.

## Object and step engine

`forth/step.sh` builds a synthetic stress ROM with 16 walkers and 28 falling items. `forth/step.sh --large` builds 20 walkers and 32 items. Both are tested by `node player/test/step.js [--large]`. The test fixtures are independent of game assets and use one-piece and multi-piece frames.

The 30 Hz main loop advances the camera at most 16 pixels per axis, prefetches incoming rows in the first vblank, and publishes the new scroll and OAM together in the second. The 207-pixel playfield uses at most 27 tile rows. Incoming rows are staged in the three unused ring rows. Incoming columns alias still-visible old tiles, so their ExRAM bytes are written by IRQ after scanline 230 and name bytes in the following vblank. READY is marked commit-ready only after the ExRAM writes. A late logic step repeats the previous complete picture; no intermediate camera or OAM changes are visible. A sprite overlapping the HUD or bottom boundary is clipped as a whole 8x16 piece.

Object fields match CONTRACTS.md as 24 separate arrays of 64 bytes. X selects a slot; field constants OTYPE, OFL, OXL, OXH, OYL, OYH, OVXL, OVXH, OVYL, OVYH, OSTATUS, OTIMERL/H, OHP, OFACE, OFRAME, OANIM, OHOLDER and OXF/OYF, OWIDTH/OHEIGHT, OEXTRA, OSOURCE are defined in objects.fth. Extra bytes 18/19 store fractional position, 20/21 box width/height, 22 creation extra, 23 source index ($FF for direct allocation). OFL bit 0 is awake, bit 1 creature, bit 2 represented by a background tile. OSTATUS bit 0 is resting, bit 1 requests a fresh walker edge check. Type zero means free. OBJECT-AT returns the type-array address for a slot, OBJECT-FIELD ( slot field -- addr ) returns another field location. OBJECT-NEW and OBJECT-FREE allocate/free slots. WAKE-OBJECTS and MOVE-OBJECTS implement pool and synthetic fixture motion. Live sleeping objects retain their complete state in their slot; a full pool defers new things until a slot is freed. Creation order is preserved and removed things are not respawned. A later game policy must recycle dormant static records when more than 64 distinct things have been encountered.

Collision API: BOX and BOX2 contain x/y words, BOXSIZE and SIZE2 contain width/height words. SWEEP ( delta axis -- actual ) takes a signed byte delta and axis 0 or 2, modifies BOX and sets HIT on a collision. It tests only the crossed grid lines, checking all perpendicular cells. TOUCH? compares half-open boxes. KIND flags at $C540 come from compiler/kinds.js. The synthetic walkers and falling objects have specialized 8px-wide movement routines; the general sweep handles arbitrary box sizes and signed deltas.

Sprite frame banks 5–8 each contain SFRM at $C000, accelerated one/two-piece frames, bounds, and optional mirrored records at the end of the raw section before $CF00. Tables occupy $CF00-$DFFF. `node forth/tools/pack-frames.js frames.bin bank.bin` generates such a bank. Set FRAMEBANK to the corresponding MMC5 ROM bank value ($85–$88). The drawer restores DATA_BANK before returning; its temporary sprite-bank mapping updates the shared sound shadow as well. Thing origin dx/dy/category tables in level banks 2 and 11 are at $D400/$D500/$D600. Category byte bit 1 marks creatures. The current fixtures use zero offsets and original test types.

Engine scratch includes $0600-$066A, the collision cache at $F6-$F8 and previous view at $0660-$0663. The persistent wake-valid byte is $0665. WAKE_THINGS temporarily aliases THPTR to PTR ($A7-$A8), WAKEEND to ILEFT ($A9), and WAKEFULL to SLOT ($AA). WAKE_REST uses TILE ($AB) for RESTX. The engine NMI uses $CD-$D2 and its own buffers. Reset clears all eight CPU RAM pages before PPU warmup. The audio reservation remains $80-$8F, $0680-$06FF and bank 4. Hero owns $F9-$FC. Worker levels may use $E6-$E9 and $FD-$FF; the engine does not touch these or the hero bytes after reset. Lighting currently uses $E6-$E9 as phase-local scratch, so do not retain values there across a lighting call.

## Rest, wake scanning and controller

Resting items skip physics and view checks. WAKE-REST checks the queued map changes against support cells; call it after changes and before flushing dirty cells. WAKE-OBJECT clears rest and the tile flag for pushing, pickup or damage. Static tile representation requires the game to select a look, write it into the map, set OFL bit 2 and save/restore the underlying look when removing the item. The real-load synthetic fixture represents its 18 initial resting objects as distinct background cells. Moving items use grid-edge tests; walkers derive the distance from their low coordinate nibble and only probe on crossing, turning or invalidation.

The stationary thing scan rotates through groups of 40 records. Movement scans creation order and skips the old view interior outside its current quarter; entering rows and columns are checked immediately. Sleeping live records retain state.

PADS reads two matching serial samples, trying at most five reads. A mismatch without agreement retains the previous state. PAD is the held mask, PADPRESS/PADRELEASE/PADREPEAT are per-sample masks, PADPRESSED/PADRELEASED/PADREPEATED accumulate until PADS-CONSUME. Independent button timers use PADINITIAL (15 samples) and PADINTERVAL (4); both must be positive. PADS is called twice per published logic step in the stress ROM. Test with node player/test/pads.js.

## Game ROM interface (E5a)

- Install a CODE/RTS hook with `['] SOUND_TICK NMI-HOOK!` before starting NMI. Pass zero to remove the hook. The engine saves A/X/Y, runs the PPU transaction, increments TICKS and invokes the hook on every NMI. The hook must preserve the VM scratch and the multiplier. The hook and TICKS survive SETUP. No RTI trampoline or renamed NMI is needed. NMI-ON is provided. WAIT-TICK waits for every frame; WAIT-NMI waits for active playfield frames.
- Set LOADING nonzero and LOADMASK (0 for curtain, $0A for a still background), then WAIT-TICK before touching PPU addresses. In loading mode the interrupt controls only the mask, disables scanline IRQ and invokes the hook. SETUP keeps an already enabled NMI running in loading mode, sets LOADMASK to zero while clearing and uploading palette/OAM, clears the HUD but writes no text. INIT_SCREEN uses current valid CAMX/CAMY, prepares the full ring, publishes the first camera, and enables NMI/IRQ. Both words reset the PPU write latch only when STARTED indicates NMI is disabled; otherwise they rely on paired PPU address/scroll writes. Use NMI-ON to enable NMI, and keep PPU address/scroll/data writes out of the loading hook during rebuilds. No additional WAIT-TICK is needed specifically before INIT_SCREEN. Clear LOADING after the game has prepared the first sprite list and HUD. The next NMI presents the level.
- LEVEL-BANK ( bank -- ) remembers/selects light or dark data. The high bit may be omitted. SELECT_DATA is a CODE subroutine that restores DATA_BANK; MAPPER_BANK ($06CE) is the sound driver's bank shadow. Update the shadow before $5116 whenever main code maps another bank. The engine drawer restores DATA_BANK after sprite drawing.
- REST-LOOK ( type -- look ) reads $D700 of the selected level bank. REST-PLACE-AT ( slot col row -- ok ) uses that table, REST-PLACE ( slot -- ok ) uses the cell containing the origin, and REST-PLACE-LOOK ( slot col row look -- ok ) accepts an explicit variant. A valid empty unoccupied cell receives the look only; old/new look and cell coordinates are kept in $0700-$07FF. The slot is marked resting and tiled. The operation fails atomically on a full queue, occupied cell, invalid position or unavailable look. REST-REMOVE ( slot -- ok ) restores the saved look only if the overlay still owns the cell. WAKE-OBJECT? and OBJECT-TRY-FREE return false on a full queue; retry instead of moving/freeing a still-tiled slot. WAKE-REST automatically retries deferred support-change wakes. LOOK-only changes do not invalidate hero collision, while any successful CHANGE-CELL does require HERO-DIRTY.
- The old synthetic benchmark status text now lives in test-hud.fth. A game build supplies its own HUD. Generic hook, dark-bank, arbitrary camera and resting-tile tests: forth/integration.sh and node player/test/integration.js.

## Configurable item routines (E5c primitives)

Include `forth/items.fth` after `objects.fth` and `collide.fth`. The module uses the existing object arrays and grid, with 37 bytes of compiler-allocated CPU RAM for its profile and scratch. No additional fixed RAM, zero-page addresses or PRG banks are reserved.

- Set ITEM_TIME to the current 16-bit simulation clock, ITEM_OFFSET to signed byte x/y offsets from the object's origin, and OWIDTH/OHEIGHT for its box. The caller sets ITEM_GRAVITY, ITEM_MAX_FALL, ITEM_BOUNCE_MIN, ITEM_STOP_SPEED (8.8 words) and the four two-byte ratios ITEM_SIDE_RATIO, ITEM_TOP_RATIO, ITEM_BOUNCE_RATIO, ITEM_FRICTION_RATIO (numerator, nonzero denominator, numerator <= denominator <= 255). Use speeds whose rounded pixel delta fits -127..127 and ordinary nonnegative gravity/terminal values that fit signed 8.8 arithmetic. The clock wraps after 65,536 steps.
- ITEM-STEP ( slot -- contacts ) sweeps x then y, resolves ground/top/side (bits 0/1/2), applies gravity/cap and configurable restitution/friction. Use it on an active, untiled, unheld item with a clear collision box and selected data bank. ITEM-AWAKE? checks active/untiled/unheld; ITEM-INTERSECTS? ( slot -- flag ) uses the configured box and caller's BOX2/SIZE2.
- ITEM-PICKUP ( slot holder -- ok ), ITEM-LAUNCH ( slot vx vy -- ok ), ITEM-REST ( slot -- ok ), ITEM-COLLECT ( slot -- ok ) use the transactional overlay API. Holder 0 is released, 1..255 is carried. Invoke ITEM-REST only after confirming support. A false result can be retried, including on a full dirty queue. ITEM-TIMER-STEP ( slot -- expired ) pulses true on transition 1 to 0; let the caller retain any pending timed effect until its edits complete.
- ITEM-EDIT-CELL ( kind look col row required-mask -- result ) changes matching cells; ITEM-EXTEND-CELL ( kind look col row blocked-mask -- result ) changes clear cells until caller-defined obstruction. Both return -1 changed, 0 retry, 1 skipped/outside. The caller chooses targets, replacement types, line length and timing. Call HERO-DIRTY after each successful KIND change, and WAKE-REST before queue drain.
- Test with `forth/items.sh` and `node player/test/items.js`, including RAM_INIT=ff/random. The fixture uses independent configurable motion and generated geometric test data. Game-specific item dispatch, loot, damage, inventory and a complete mixed-load timing run are pending integration.

## Adaptive creature scheduling (E5b)

After POOL-INIT, opt in with 1 THROTTLE_ENABLED C!. Before each logic step write the hero's pixel position to FOCUSX and FOCUSY (words), call THROTTLE-STEP, and increment STEPS exactly once after the step. THROTTLE-STEP observes changes to the LATE byte; a change enables alternating service for 32 steps, refreshed on further lateness. Use CREATURE-RATE ( slot -- rate ) on the active creature: 1 is regular movement and thinking, 0 skips both, 2 thinks once and moves twice its usual speed. Within 128 px on both axes the rate stays 1. Outside this rectangle the low bit of slot XOR STEPS alternates which creatures receive service. Movement must still sweep the complete distance. Sleeping, dying, held, and other caller-specific state policy remains with the creature dispatcher. The synthetic MOVE-OBJECTS path already applies the rate; the banked creature dispatcher can adopt the same API. The caller controls clock advancement and can disable the policy with 0 THROTTLE_ENABLED C! before THROTTLE-STEP.

CREATURE_EPOCH ($0636, one byte) is cleared by POOL-INIT and incremented modulo 256 on each successful creature creation by WAKE-OBJECTS. Items, failed allocations, sleeping and reawakening existing slots leave it alone. The banked creature code can remember this byte and rebuild its slot order only when the epoch changes; it must manage its own explicit spawns/freeing or request a rebuild for those. At most 64 creations can occur in a single wake call, so wrap cannot hide an event between consecutive calls. This address is fixed across bank builds.

Scratch aliases in the moving phase are AXISDELTA = EXBYTE ($AC), WALKPROBE = TILE ($AB). The NMI/IRQ use their own renderer buffers and do not use these aliases. In particular worker levels owns $E6-$E9 and $FD-$FF as described in the memory map, and hero retains $F9-$FC.

## E6a motion and terrain revision

ITEM-STEP keeps its existing stack effect and profile. Short steps use tile-relative leading edges and one clipped grid sweep per axis; a clear in-cell step bypasses the map. Fractional clock divisibility uses exact modular inverses and small rational denominators use shifts/reciprocals. Long motion retains the general grid sweep. The stationary supported rectangle cache uses the four overlay metadata bytes only while the slot is untiled, and its validity is tracked by a small compiler-allocated bitset. The engine invalidates it on a new level, pool initialization, a KIND change, or a newly placed rest overlay (only that slot for an overlay). GRID_EPOCH is now a fixed word at $064A–$064B; CHANGE-CELL advances it when KIND changes. GRID-DIRTY ( -- ) advances it after any direct KIND edit. In native code call GRID_DIRTY. Call this alongside HERO-DIRTY for direct map edits; LOOK-only changes do not need collision invalidation.

ITEM_EPOCH ($0637) is the byte counterpart of CREATURE_EPOCH: POOL-INIT clears it, successful non-creature creation by WAKE-OBJECTS increments it modulo 256. Explicit allocation/freeing remains the responsibility of the item's own dispatcher. The worker can filter non-creature slots by type when the epoch changes.

Item motion uses main-only drawing and dirty preparation scratch ($DB–$E5, $EA–$EF, $D5–$DA). These bytes are free after the call; the public profile and epoch are persistent. No hero/levels zero-page reservation is used.

## E6b shared moving-solid registry and support

The published format is fixed: OFFGRID_COUNT at $6906, OFFGRID_BITS at $6907–$690E. For block n (0..63), bit n & 7 of byte n / 8 is one if either origin coordinate is unaligned to 16 pixels. The index maps to byte offset n*4 in H_BLOCKS ($7C08), the existing x/y word records. SOLIDS_COUNT ($0638) snapshots H_BLOCKCOUNT ($7BA6); POOL-INIT resets the registry and item/creature epochs.

Call BLOCKS-REBUILD (native BLOCKS_REBUILD, preserves X) after HERO-INIT/POOL-INIT and after a moving block is pushed, falls, removed or its list otherwise changes, before item or creature steps. It rebuilds the bitmap and advances GRID_EPOCH, so cached stationary contacts do not survive a block movement. A caller removing a block must update H_BLOCKS/H_BLOCKCOUNT and its own parallel state before rebuilding, and call HERO-DIRTY. This registry is shared; the creature code can use the bitmap directly. Items query the source list (the bitmap and its complement), because aligned blocks may also be absent from the KIND plane.

ITEM-MOTION prefilters each block exactly once against the swept rectangle enlarged for face contacts. A wholly distant block does not force the grid fast path off. Near blocks are stored as a bitmap in BOX2/SIZE2, with a temporary compact list of up to eight offsets in the inactive view-bound scratch $0650–$0657. DYN_CLIP_AXIS clips each signed axis sweep against just these candidates before the KIND sweep; DYN_CONTACTS checks their final adjacent faces. The dynamic contact code handles both aligned and off-grid 16x16 source records, including the case where a strip starts inside a block. The routine clobbers BOX2/SIZE2 and these scratch aliases; callers of ITEM-INTERSECTS? supply their rectangle afresh.

ITEM-REST now records the exact support span for a tile-representable signed-offset item. The low six bits of REST_COL/REST_ROW are the overlay cell. Column bit 6 means support starts one cell left, bit 7 means coverage of two columns. Row bit 6 means support is one row below, bit 7 marks the packed geometry. The supported representation therefore allows one or two columns starting at the origin column or its left neighbour, and the origin row or the next row. Larger/differently anchored boxes and dynamic-only support stay as sprites (ITEM-REST returns false). Old REST-PLACE callers still use their original top-left support computation. QUEUE column bit 7 now marks actual KIND changes; the renderer ignores this bit and WAKE-REST does not mistake a LOOK-only overlay edit for changed support. The stationary cache validity is cleared for the individual slot on overlay placement, without advancing GRID_EPOCH for LOOK-only changes. VISIBLE_FLAGS aliases EXBYTE ($AC) before object motion, and view-bound scratch is rebuilt by each view scan.

Tests: forth/items.sh and node player/test/items.js exercise signed-origin support, LOOK-only changes, dynamic-only rest exclusion, 4,000 mixed aligned/off-grid motion steps, the 64-bit registry, and the original motion/queue/clock regressions. No hero/levels zero-page bytes are consumed.

## E6c real-parts benchmark

Run forth/mixed.sh --work then node player/test/mixed.js --work for working hero and creature code; omit --work for their committed revisions. Add --aligned to the test for a block initially aligned to the grid. The mixed build uses the actual HERO-STEP, MOBS-STEP, ITEM_MOTION eight times, SOUND_TICK/music and DRAW-OBJECTS with the atomic renderer, on a geometric fixture. Settled test items are relaunched to maintain the requested eight moving-item load. A dedicated switchable bank 24 contains ITEM_MOTION and its KIND flag table; the fixed caller restores the level bank and multiplier-safe audio shadow. Public item profile/epoch addresses are checked between the fixed and banked builds. This benchmark measures primitives and actual creature thinking, with the full item gameplay dispatcher still pending.

The tester independently compares all completed item motions (including dynamic rectangles), every picture and camera transaction, and times completed pairs excluding idle CPU waits but including NMI/IRQ and real audio. It prints the same "measured pair including actual interrupts:" metric as the old estimate. For a check-runner snapshot without .git, use the --work commands, with sound-build as a prerequisite. The peak includes first-step creature creation; the steady peak is also printed.

## E7a drawing and item hot paths

DRAW-OBJECTS walks the priority rotation as two contiguous ranges, skipping four empty aligned slots when they fit. The prepacked one/two-piece records support unrolled drawing in the interior, per-piece clipping at edges, and high-byte whole-shape rejection; arbitrary shape records keep their ordinary path. The mixed test checks sprite order and all four bytes independently.

ITEM_MOTION checks one registered block with relative bounds before constructing the full swept box. Multiple blocks and unusual large boxes use the general broad phase. The one-cell terrain-line test uses SOLID_AT; exact rational friction and clock shortcuts fall back for other ratios/magnitudes. No extra persistent RAM or zero page is needed.

## E7b usual load

Add --usual to player/test/mixed.js (same ROM) for five creatures, two moving items and 12 supported tile overlays. The host initializes a continuous floor, and the ROM places the overlays through REST-PLACE-LOOK before INIT_SCREEN. Initial LOOK edits are published by full initialization rather than repeated as dirty-cell transactions. The test verifies all 12 persist, 20 or more complete steps have five awake creatures, two moving items receive exact swept motion, and the hero runs, jumps and scrolls. The output includes the worst full-load step, stage means and peaks, and the complete-pair measurement. The motion bank moved to private bank 24 so the fixture does not claim the creature code's bank 23. The mixed caller supplies FOCUSX/Y, STEPS and THROTTLE-STEP; use with worker mobs' CREATURE_RATE consumer once available.

## E8a reset and NTSC timing

The fixed boot VM disables PPU NMI/rendering, DMC, MMC5 scanline IRQ, vertical split and PCM read IRQ, clears high CHR bits before bank writes, silences expansion pulse channels, and clears internal RAM. Its size and vectors are unchanged. Reset still waits two fresh vblank indications after clearing the status flag. SETUP initializes OAMADDR and the PPU write latch. INIT_SCREEN flags OAM refresh for the first visible vblank after the prolonged forced blank. The HUD renders background only; IRQ23 enables sprites early on line 23, then writes the scroll/nametable/extended-attribute state in its timed window. Sprite pieces begin at visible line 24.

PUT_ROW and PUT_ROW2 unroll four ExRAM writes per loop. Worst measured last PPU write 2115 of 2273 cycles in forced two-row/two-column streaming with a full dirty queue; complete NMI includes the subsequent sound-only tail and peaks at 3259. The tail ends before IRQ23. There are no multiplier calls in the interrupt paths.

player/test/power.js tests random cold starts and soft reset against a game ROM and matching .sym; player/nes.js has opt.powerOnSeed and opt.ppuPhase for deterministic test initialization, and reset({cpuOnly}) for warm resets. The optional --raster audit measures last PPU write and full NMI, mode 1 ExRAM in-frame writes, and split timing. FIRST_ONLY=1 POWER_SEED=n POISON_OAM=1 node player/test/level.js tests the first actual picture. For full sources, header, remaining hardware doubts and external test results see build/engine/E8-HARDWARE.md.

The final first-picture MesenCE regression passed all 50 random starts, 237 pictures each, and local poisoned-OAM tests passed all 200 seeds. The HUD PPUMASK is $08 in NMI and $18 early at IRQ23. The compensated split mode switch was observed at dots 294–313 and sprite enable at dots 96–115. The PAL/Dendy timing proposal is in build/engine/E8-REGIONS.md.

## E8b simultaneous vertical contacts

ITEM_TILE_CONTACTS and the general ITEM_MOTION grid path now retain a known ceiling hit and test the bottom face as well. A rectangle filling a one-tile-high corridor can touch both surfaces after an upward sweep, and the existing contact physics requires both bits. Direct tests cover short/long and wide rectangles. The change adds no persistent RAM or scratch aliases.

## E9 regional timing

The VM measures the interval between the first two fresh vblank flags with rendering and NMI disabled. The 12-cycle polling loop (13 cycles at low-byte overflow) counts approximately 2,481, 2,770 or 2,954 iterations for NTSC, PAL or Dendy. The high byte distinguishes the three cases. An out-of-range count retries once, then defaults to NTSC. Reset writes REGION at $7E7F; preserve this byte when clearing game RAM or initializing settings. The detector adds 49 ROM bytes and uses existing VM scratch during reset.

IRQ23 and IRQ230 retain their original wait cycle counts on NTSC and Dendy (24 and 66). PAL uses 18 and 53 CPU cycles because its PPU advances 3.2 dots per CPU cycle. SETUP skips its initial forced-blank OAM DMA on PAL, where OAM access is restricted during the latter part of vblank; the first NMI uploads the initialized page. The two-picture publication cadence gives roughly 30 steps/s NTSC and 25 PAL/Dendy. The header remains NTSC. Music and effects remain frame-timed, with packed timer values unchanged. There is no runtime pitch table to replace independently of the song stream.

Regional assumptions can be checked using EXPECT_REGION=0/128/2 with the level, step and power tests (JS and MesenCE Lua). The MesenCE commands and immutable test fixtures are in build/engine/NEEDS-RUN and build/engine/E9-fixture. Regional timing sources: https://www.nesdev.org/wiki/Cycle_reference_chart and https://www.nesdev.org/wiki/PPU_rendering. The private JS PAL/Dendy timing adaptation approximates the raster clock; full master-clock alignment and hardware behavior require MesenCE or a console.

## E9b sprite CHR window for A9

Publish the pending window bank with the completed OAM list. Insert its register write in NMI at commit, immediately after the OAMREADY test and before the OAM DMA. The staging and late-frame paths then retain both the current sprites and their current CHR bank. Loading has a separate OAM DMA in the game's EVERY-PICTURE hook; that path must send the matching bank too if it publishes a windowed list. No register write is needed for a list using only static banks.

The existing $5101=1 is 4 KiB mode. For a 2 KiB window use mode 2 and one of $5121/$5123/$5125/$5127; for 1 KiB use mode 3 and $5120–$5127. Adapt all sprite page initializers and the HUD's 4 KiB mapping: $5129=0, $512B=1 in mode 2, or $5128–$512B=0/1/2/3 in mode 3. The final HUD's $512B write stays in NMI with the new bank value, followed by loading zero for scroll writes. Extended-attribute playfield tiles keep their existing 4 KiB banks.

One absolute RAM load and mapper store costs eight cycles per window register. The A9 draft requests all eight in mode 3, so reserve SPRITE_CHR_NEXT at $7E70–$7E77 (one byte per $5120–$5127). Eight unrolled pairs add 64 cycles, and the new HUD bank value adds two. No existing source uses these RAM bytes.

A private mode-3 probe relinked NMI and SETUP into the existing mixed fixture with the eight writes and equivalent static CHR mappings. All three NTSC phases matched 11,120,640 pixels each under the forced full dirty queue. Last PPU access peaked at 2,116 cycles (stage), OAM commit at 1,912, whole NMI at 3,320. The vblank PPU margin is 157 cycles because the expensive stage has no OAM DMA. The comparable relocated mode-1 control peaked at 2,113, 1,845 and 3,252 cycles. The intentionally overloaded fixture gained one late picture (33 to 34); repeated pictures remain intact. Logs E9b-chr-* in build/engine. Actual changing window contents and the full game need testing after A9 integration. Production banking stays in mode 1 until the ABI is implemented.

## E7c creature throttle consumer

The committed creature dispatcher calls CREATURE_RATE through its MRATE routine after a late step. It excludes held creatures, fractional-speed or falling bodies, and maps with any off-grid block. The mixed fixture's aligned load exercised 8 skipped, 8 double-movement and 75 near normal-rate calls, with all returned rates checked against the camera-independent hero distance and slot/step parity. The ordinary off-grid and usual loads had zero alternating calls. The aligned forced full-queue overload exercised 8/8/135 calls, but late pictures increased from 33 without throttle to 40 with it; the normal aligned load had one late either way. The game therefore leaves THROTTLE_ENABLED off as decided. This optional far-creature policy differs from the unthrottled original rules. Private rate comparison probe and logs: build/engine/E7c-rate-probe.js and E7c-*.log.

## E10 sprite-window implementation

SPRITE_WINDOW is 0 in SETUP and mode 1. SPRITE-WINDOW-ON selects mode 3 while blank, initializes the eight absolute banks at SPRITE_CHR_NEXT ($7E70–$7E77) and maps HUD banks 0/1/2/3. SPRITE-WINDOW-OFF restores mode 1 while blank. The normal NMI writes all eight staged bank bytes immediately before an OAMREADY DMA in mode 3; neither the stage nor late path writes them. The loading OAM DMA must call SPRITE_CHR_SEND when using mode 3. INIT_SCREEN clears the vblank flag before its first NMI enable if NMI is off, avoiding a first DMA that would start late in the preceding vblank.

The optional windows argument to packFrames is {banks,slots,masks}, each one byte per frame from A9. Output is one 8 KiB bank with SFRM/mirrors before $CC00, absolute 1 KiB bank at $CC00, slot at $CD00, fixed mask at $CE00, and the existing acceleration pages. Bit 6 of $DD00 marks a streamed frame or fixed frame using slot 5/6, leaving the common fast path intact. No alternate bank data is necessary for this canonical-window policy. At most two loans (6 then 5) use the original pair indices, with slot bits changed in the emitted OAM only. Legacy packFrames without window metadata retains the old layout.

Begin a list with WINDOW_BEGIN, OAMNEXT=0. The caller orders priority pictures before loans and may protect fixed slots with WINDOW_RESERVE (A=mask). WINDOW_DRAW_FRAME (native A=frame, SPRX/SPRY/FACING set) accepts after testing the actual emitted pieces; it rolls back OAMNEXT on refusal. C indicates full OAM, A=0 indicates refusal. The caller retries the deferred picture next step after its higher-priority group. DRAW-OBJECTS rotates the generic pool and tries its first refused slot first next time. Window bookkeeping uses draw-phase scratch $D3/$D5/$D6/$DC/$DF/$E0/$E3 and the compiled WINDOW_DEFERRED byte; no hero/levels zero-page bytes. See build/engine/E10-ABI.md for levels integration.

Tests: forth/step.sh --windows and node player/test/step.js --windows; forth/mixed.sh --windows and node player/test/mixed.js --windows [--usual] [--raster-burst]. The generic geometric test ROMs preserve the old fixture pixels and opt into windows with the data byte $C528. The existing no-flag tests remain in legacy mode. forth/window-test.sh plus node player/test/windows.js checks the existing supplied frames in both orientations against legacy CHR, named multi-picture combinations, rejected/full OAM and retry order, including staged/late DMA retention. It generates the ledger for player/test/windows.lua. All four frame banks fit 8 KiB each, and the 128 KiB CHR header byte 5 is naturally $10 in tools/nes.js. External MesenCE commands are in build/engine/NEEDS-RUN.

Mixed fixture with committed equipment hero (4b826d9): mixed.sh keeps the hero source order, placing the equipment helper block H_GEAR_DISARM through the end of its block and H_FALL_DAMAGE_NATIVE through H_STUN_MOVE in fixed ROM after the VM. The main 16 KiB image is 16,021 bytes, E000 area 4,033, VM tail 3,076; no new bank switches. Both windowed and legacy tests build from the same committed hero and mobs. Latest windowed heavy/usual means 43,536/24,859, each +220 versus its current legacy control. Forced burst PPU margin 154 cycles.

## P2 E1 large cartridge

`forth/tools/nes.js --prg 1024 --ram 32 out.nes vm.bin forth.img chr.bin [data.bin]` opts into a 1 MiB PRG ROM (128 8 KiB banks) and 32 KiB volatile PRG-RAM (NES 2.0 byte 10 = $09). Omit the options for identical legacy output. `--prg 256` explicitly selects the normal data ROM; `--ram 8` explicitly selects legacy RAM. CHR is padded to the next power-of-two size up to 1 MiB. The extended data file keeps bank 2 at offset 0 and every bank n >= 4 at (n-3)*8192; banks 30/31 must have zero placeholders. Bank 30 still holds the optional prompt; bank 31 and final bank 127 mirror bank 3. PRG banks 0–31 retain the existing layout. The levels patch is build/engine/P2-E1-levels.patch.

`forth/cart-test.sh` and `node player/test/cart.js` verify every PRG bank, all 1024 1 KiB CHR banks including latched $5130 high bits, and four distinct 8 KiB RAM banks through $5113 and the $5116 RAM alias with $5113=0. The player already modeled these register widths, including real-time extended-attribute high bits, and now rejects ROM sizes beyond MMC5 capacity. The cartridge test uses only synthetic marker bytes. Source for mapper geometry: https://www.nesdev.org/wiki/MMC5. External test: player/test/cart.lua, command in build/engine/NEEDS-RUN.

## P2 E2 banked RAM access

PRG-RAM-C@ ( addr bank -- byte ), PRG-RAM-C! ( byte addr bank -- ), PRG-RAM@ ( addr bank -- cell ), PRG-RAM! ( cell addr bank -- ) access banks 0–3 of a 32 KiB cartridge. Address is a bank offset $0000–$1FFF or the equivalent CPU address $6000–$7FFF. Invalid ranges or bank numbers yield zero on read/no write; a cell fully inside the bank is required. The routines map the selected bank as RAM at C000 via $5116 and restore MAPPER_BANK after access; the always-visible $6000 bank and its NMI/IRQ data remain intact. Establish MAPPER_BANK normally through LEVEL-BANK or the existing bank selector. Fixed native code can call the same routines; all temporary ROM/RAM mappings must preserve the shared shadow, and interrupt hooks must map any data bank they use. No IRQ/NMI checks or cycles added to the legacy path. PTR is mainline scratch while executing these primitives.

forth/ram-test.sh and node player/test/ram-banks.js exercise 12,288 byte and word round trips, invalid inputs, edges, and simultaneous interrupts (72 NMIs, 123 IRQs in the RAM alias window in local tests). The hook verifies a bank-zero marker, maps a ROM bank, checks its marker and restores the alias. MesenCE command in NEEDS-RUN. Legacy level ROM still byte-identical.

## P2 E3 variable map heights

LEVEL-ROWS ( rows -- ok ) accepts 34 through 55 for width 42; sets cell dimensions and MAXX/MAXY/MAXLX/MAXLY during loading. Maximal KIND is 6000–6905, LOOK 6910–7215. Existing mine callers and per-step code are unchanged. For taller maps, forth/tools/large-light.js emits a light variant using bank 1 offset 0400–08B9 for static lighting and reclaimed bank-zero THINGS space for hot scratch (7220–7499). The proposed bank-1 things list and bank-2 object state relocation require generator/dispatcher integration; see build/engine/P2-E3-RAM.md. The four geometric map and light variants pass independent pixel references; MesenCE passed all four map and all four light runs.

## P2 E4 area CHR and data selection

AREA-SELECT ( area -- ok ) while blank selects level bank 2/72/73/74/75, validates the descriptor and restores the caller's C000 mapping. SETUP writes region 0/0/1/1/2 to $5130 once per load, and AREA-WINDOW-ON latches the selected sprite windows and HUD banks. The NMI uses the low byte of SPRITE_WINDOW for HUD $512B (3 or 255), at the original instruction cost. The existing high byte holds the region for SETUP. The legacy SPRITE-WINDOW-ON entry point initializes mine windows. The regional sprite base and first canonical loanable slot are initialized during setup. WINDOW_BEGIN restores slots 5/6 only after a loan. The old no-descriptor area-zero layout retains base 32 and frame banks 5–8.

Area data packing: forth/tools/area-data.js; descriptor C52A–C534 and optional packFrames window base. AREA-FRAME-BANK ( page -- selector ) restores the caller's mapping and returns zero for an invalid page. Cache frame selectors while loading. See build/engine/P2-E4-ABI.md and P2-E4-levels.patch for full layouts and dedicated frame page ranges (5–8, 64–71, 97–104, 105–112, 113–120), enforced by the area data packer. Geometric area fixture visits all five areas and returns to area zero; independent reference checks all 18 pictures, regional HUD, palette, sprite loans and fixed restoration. Same-source mixed control, heavy/usual mean cycles 43549/24872 before and 43544/24867 after; steady peaks 56725/32789 control and 56719/32783 after (see measured logs).

## P2 E5 optional surface palette and layering

Import water.fth and banked water-load.fth only for callers using the optional feature. WATER-PALETTE! ( index colorA colorB -- ok ) configures one non-universal background palette entry. WATER_TICK, called in vblank before audio, changes phase every eight pictures, defers while loading/dirty queue ≥32 bytes, and catches up on the next eligible vblank. The caller's optional hook should also defer when it has a HUD upload. The ordinary hook and logic-step paths carry no animation code. WATER-OFF disables it while retaining the last colour. OAM_LAYER (native A=0/$20, X=first emitted byte, Y=piece count) sets priority on only the accepted pieces, preserving flip and palette. See build/engine/P2-E5-water.md and P2-E5-levels.patch.

forth/water-test.sh + node player/test/water.js pass 99 geometric pictures (6,082,560 pixels), both sprite layers, eight-picture phase, busy deferral/catch-up and disable. Forced mixed full-queue probe at an update every eligible picture had final PPU write at cycle 2119, 152 cycles of margin and zero late PPU writes. Final MesenCE run passed all 99 pictures, including the busy deferral and catch-up.

## P2 E6a no additional fixed or internal RAM allocation

The area loader and size setup are in area-load.fth, optional water configuration in water-load.fth; place both in the loader bank. AREA_BYTE is a fixed helper only linked for area callers: it temporarily maps C000, reads one descriptor byte and restores the caller's bank. The regional entry point is AREA-WINDOW-ON; legacy SPRITE-WINDOW-ON retains its mine layout. The existing SPRITE_WINDOW word is reused (HUD bank low, region high). New state resides at 7E78-7E7E and 7E80-7E83 in PRG-RAM bank zero, preserving REGION 7E7F. See build/engine/P2-E6a-ABI.md and P2-E6a-levels.patch. Bank 30 in the larger cartridge is now copied after the large data file, preserving its code over the zero reserved placeholders.

Same-source private game-link pass with HEAD game sources and existing generated inputs: before/after both 16,356 bytes at 8000, 3,704 at E000, 2,410 after the VM and next variable 05FF. No full game ROM packed by this linker probe. Mixed windows heavy/usual before 43557/24881, after 43552/24876 mean cycles, steady peak 56741/32802 before and 56736/32798 after. Banked geometric loaders tested at all four heights, six area loads and 99 water pictures.

## P2 E6b 64 bytes of internal RAM

QUEUE occupies fixed bank-zero $7E84–$7EC3, initialized by its existing queue counters. It saves 64 console RAM bytes, with DIRTY now within one page. The game-specific linker patch (levels) places load-only COLD, SETUP and INIT_SCREEN after the VM in fixed PRG bank 3, preserving C000 data access. Identical-input private link: 516 main fixed bytes and 65 internal RAM bytes free. See build/engine/P2-E6b-RAM.md and P2-E6b-variables.tsv.

## P2 E7 collision broad phase

BLOCKS_REBUILD computes 16 row masks in $7EC4–$7ED3 for 128x64-pixel bins of block origins, validity $7ED4. Twelve or more blocks with coordinates below 1024 use the cached candidate test in DYN_NEAR_BOX after DYN_BOUNDS; smaller or out-of-range registries use the exact original scan. Empty bins reject without scanning individual blocks; a set bin still requires every original fine check. Slot ordering and dynamic contact semantics are unchanged. Tested 4,800 regular and 4,000 dynamic motion steps, wide-coordinate fallback and the 64-block case (4278→993 far-block motion cycles). The collision index reserves $7EC4–$7ED4.

P2 E7b shortens DYN_BOUNDS by calculating the signed minimum offset before adding the coordinate and using the carry of the unsigned maximum extent. Inclusive bounds and candidate order are unchanged. The three load-only words are placed in the fixed VM tail with bank 29 present. E7 game replay passed exact state comparisons with the committed collision grid. Late pictures with a burning or exploding bomb are accepted by DESIGN.md section 13.

## P2 E9 optional moving background

olmec-draw.fth provides packed 8x8 tile/ExRAM phase overlays with actual LOOK restoration and atomic bottom-IRQ attribute / NMI tile transfers. Preparation is banked at A000 in PRG bank 90, 1642 bytes. Bank zero reserves $7ED5–$7EDF and $7EEE–$7F37 (84 used, one spare). RAM bank 3 offsets $0000–$0FFF are reserved, including the relocated 14-byte state at $0F00–$0F0D. The optional IRQ vector is now $7F2D–$7F2E. The old engine and old map/physics entry points are unchanged. The private fixture linker splits the module and installs an optional atomic bottom-IRQ call, and verifies fixed-helper addresses. BG-BEGIN / BG-PART / BG-ARM split the transaction over the two pictures. See build/engine/P2-E9-handoff.md for the packed phase descriptor ABI, bank restore, budgets and restrictions.

Both 8- and 4-horizontal-phase geometric fixtures pass 735 consecutive two-picture steps, 1471 pixel-exact pictures each and an over-budget rejection. All 86 neighboring reserved bytes are guarded from BG-RESET through the last picture. The maximum compute workload is 44516 cycles across the halves, NMI 2323 including DMA, final PPU write 2149 of 2271. Sound and dynamic HUD not included. The alternate phase pack rounds odd horizontal anchors down one pixel and uses backdrop on partial edge tiles. MesenCE passes both E9b fixture variants (coordinator); application-specific art/game integration is handled separately.

## P2 E10 tall room map allocation

Use PRG-RAM bank 2 offsets 0000–0905 (KIND) and 0910–1215 (LOOK) for 42×55 rooms. Bank zero and existing object, creature, item, hero and queue addresses remain available. This supersedes the earlier proposed bank-2 state relocation in P2-E3-RAM.md. For rooms through 42 rows retain the current map layout and entry points. The fixed TALL_CELL_PTR / TALL_READ / TALL_WRITE ABI uses C000 aliases and restores the caller's mapper bank. TALL-CALL selects the generated renderer at A000 in PRG bank 90, alongside the E9 helper. It consumes an operation 0/1/2/3/4 for INIT_SCREEN/STREAM/PREPARE_DIRTY/CHANGE-CELL/PREPARE_STAGE_DIRTY. 84 fixed bytes (93 including RAM_ALIAS if needed), 1571 banked bytes and two CPU RAM bytes. See build/engine/P2-E10-handoff.md for complete overlap audit, loader/access ABI and game integration points.

sh forth/tall-room-test.sh; node player/test/tall-room.js [--baseline] [--short] [--atomic]. Both 55-row paths pass 600 regular / 885 atomic pictures, 110 edits each, with all 7680 bank-zero bytes from 6000–7DFF protected in the banked run. At 42 rows both paths pass 524/785 pictures with identical renderer bytes and measured cycles. No late pictures or invalid PPU/ExRAM writes. MesenCE queued.

## P2 E11 lighting through 42 rows

The unified opt-in room-light-test.sh build and forth/tools/room-light.js generator support 34, 38 and 42 rows. KIND, LOOK and the THINGS/object arrays retain the conventional bank-zero layout. During these rooms, PRG-RAM bank 2 offsets 0000–0CFF cache active LOOK and light-table ROM data, 1594–17FF hold the light workspace, 1800–180A the row summary and 18A4–1C3F the static bitmap. All 3309 other bank-2 bytes are guarded in the test. The E10 map remains valid for taller rooms, which must use their own non-lighting layout. LIGHT_LOAD_TABLES checks the supported height and copies under the loading curtain; LIGHT_ENTER / LIGHT_LEAVE map the work bank for mainline light and strip preparation, LIGHT_COMMIT_DIRTY handles late edits, and LIGHT_PUT maps/restores in NMI only for a nonempty queue. Full calling contract and memory map in build/engine/P2-E11-handoff.md.

Run sh forth/room-light-test.sh; node player/test/room-light.js 34 --baseline, then 34, 38 and 42 without --baseline. The three banked modes share one ROM. The 34-row full-step mean/max cycles improve 5070.23/19214 to 5054.72/19003. All three heights pass 591/605/617 complete pixel comparisons, the independent span/bitmap/queue model, lamp and flare transitions, moving hero, cell edits and all guards. MesenCE queued. The E10b generic tall room regular and atomic MesenCE runs passed (coordinator).

## P2 E12 combined tall map and moving background

Generate the area-specific renderer with `node forth/tools/tall-map.js OUT --overlay`. This variant caches the five active LOOK dictionary pages in PRG-RAM bank 2 offsets $1400–$18FF (CPU $D400–$D8FF). Run `5 TALL-CALL` under the loading curtain after LEVEL-BANK, before `0 TALL-CALL`, and repeat if the terrain dictionary changes. KIND and LOOK stay at bank-2 offsets $0000–$0905 and $0910–$1215. This cache overlaps the E11 lighting workspace, used only in rooms through 42 rows.

Both native helpers share PRG bank 90 at A000 (4398 bytes in the combined fixture). `forth/olmec-tall-test.sh` shows source order, the tall restoration aliases, and fixed wrapper/IRQ/NMI placement. The art descriptor ABI and bank-zero overlay/queue reservations are unchanged. No additional internal RAM is used for the combined renderer. TALL-CALL also has the native entry TALL_CALL for code callers with the same Forth stack arguments.

All cell edits use `kind look col row 3 TALL-CALL`. The tall dirty renderer suppresses quadrants hidden by the published overlay. Exposed parts of a partially hidden cell draw in stage, hidden parts restore from the current LOOK plane when uncovered. The caller drains up to two edits through 4 TALL-CALL, streams with CAMSTEP at most 8, splits BG-PART 40/112 around SEND_STAGE, clears QREADY after stage, arms and sends the commit. Call the usual terrain-change notifications for gameplay. One-column BG-ARM allows 156 PPU writes; final measured PPU write at 2204 of 2271 cycles. Keep dynamic HUD writes in stage and honor BG-ARM failure. Full calling sequence and memory/cycle table in build/engine/P2-E12-handoff.md.

Both geometric modes pass 751 steps, 1503 pictures, 92,344,320 pixels and 1502 edits each. Worst total step cycles, including IRQ/NMI and both edits/scroll, 44267 (eight horizontal phases) and 44273 (four phases), leaving 15293/15287 of 59560 cycles. No late pictures or invalid PPU/ExRAM writes. `node player/test/olmec-tall.js [--even]`; MesenCE commands queued.

P2 E13 retires the mixed and mixed-windows routine checks because their 16 KB fixed image no longer links with the current hero and creatures; player/test/game.js now measures the real load.

## P2 E14 playfield shake

`SHAKE ( n -- )` extends the remaining duration to at least n (0–255 logic steps). `SHAKE! ( n -- )` is the direct setter, including shortening and cancellation. Both use bank-zero $7F23–$7F26, spare bytes between the E12 row scratch and BG_TEMP. SETUP resets the counter, sign and offset and seeds its own 8-bit visual RNG. ADVANCE-CAMERA ticks it once; stage/commit and IRQ/NMI do not consume random numbers. The signed SHAKE_DELTA affects only SCROLL_REGS and sprite projection via native SHAKE_Y (A low, Y high). The logic camera, row/column ring indices and gameplay RNG remain independent.

For fine Y = CAMY & 7, the upper displacement is at most fine Y pixels. Regular mode can move down 8 pixels, atomic mode at most min(8, 9-fine Y), since its 27 maintained tile rows span 216 pixels and the visible playfield is 207. Both additionally stop at MAXY. The HUD and score room use their existing scroll paths. Rebuild foreground OAM for the same commit that publishes the shaken scroll. The game caller's sprite projection and fixed-word placement are supplied as patch-only hunks for the levels owner. See build/engine/P2-E14-handoff.md.
