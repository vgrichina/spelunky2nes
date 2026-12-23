# Screens around the levels

## Title room (T1, in the game)

`forth/forth/title.fth`, all of it in PRG bank 87 ($D7 at $5116). Its reference is `reference/front.js`, checked line by line against oTitle, oFlare and the title room's other objects.

Build: `forth/title.sh` runs after the game's link (`GAME` its folder, `OUT` build/title) and writes title.nes, 1 MB PRG and 1 MB CHR, 32 KB PRG-RAM. `forth/tools/title-pack.js link` turns the game's symbols into constants, so the room calls the hero's code of the game and has no copy; `join` packs the screens.

| Place | What |
|---|---|
| PRG 81-86 | screens, 4 KB each, two in a bank: title, transition1-4, ending, ending2, ending3, scores, gameover, notice. Record: name table 0, ExRAM $400, 32 colours $800 |
| PRG 87 | the code; way in $DFFD |
| CHR 152-164, 165, 166, 191 | tiles of the screens; more tiles of the room; flare and sparks; letters |
| RAM 6600-680F | the room's own, only while it runs. It is wiped at the end: the levels take it as empty |
| RAM 7E00 (bank 0) | TUNNELS, see the next section |

`TITLE-ROOM ( start -- event )` in game-base.fth. start: 0 with the opening, 1 he comes out of SCORES, 2 he stands at the rope. event: 1 START, 2 SCORES, 3-5 shortcuts to levels 5, 9, 13, 6 up the rope (credits), 7 a test has set WISH. The data stack and MOBS_HOME are as before afterwards, the screen is off and the interrupt's hook is EVERY-PICTURE.

A step is two pictures. While a screen is written the picture is off, but the interrupt goes on with SOUND_TICK as its hook, so that neither time nor sound stops. The notice comes before this room: the licence asks for it. Its START and the way out of the room both go into the seed of the first cave.

Test: `node player/test/title.js doors | random | picture`. Every step is compared with the reference, still pictures with the art.

## Room between two levels (T2)

`forth/forth/between.fth`, PRG bank 80 ($D0 at $5116), 7.6 of 8 KB. Its rules are `createTransition` in `reference/front.js`, checked against the GML of oTransition, oPDummy, oDamselKiss and oTunnelMan. `forth/title.sh` builds it together with the title room; `forth/forth/screens.fth` is what both use, `forth/forth/game-text.fth` (numbers, times) is also in bank 22.

`BETWEEN ( n -- )` in game-base.fth, after CURTAIN: `1` shows the room, still empty, for the level that HLEVEL names; then the game changes HLEVEL and makes the next level (one second); `2` is all that happens until the player goes on. MONEY, LIFE, TUNNELS and GIVENS may have changed then. The room is silent, as in the original.

| Place | What |
|---|---|
| CHR 175-176 | all sprites of the room in one set of 8 KB, made by `forth/tools/between-pack.js` from art's front-sprites |
| RAM 6600-680F | as in the title room. The generator uses 6600-66B5: meanwhile they are kept at 7D10-7D9F (the blocks' RAM, which BLOCKS-START sets) |
| RAM 7E00 (bank 0) | TUNNELS: how many are paid for, 0-3. The bits are those that the title room reads |
| RAM 7E01-7E03 | GIVENS: 0 he has not come yet, else dollars for the next tunnel + 1 |
| RAM 7E10-7E22 | XCOUNTS, of the level: scarabs, idols, skulls and the 16 kinds of killed without a place in KILLS. Order: `extra` in between-pack.js |

Not in the battery yet (T3). Test: `node player/test/between.js walk | man | kinds | picture`: every step against the reference, then still pictures: art pixel by pixel, letters, sprites.

## Neutral menu (F1-F4, not in the game)

What follows describes the `front-*.fth` files for bank 80 of their own test cartridge, a stand-in with its own fixtures. T3 takes over its battery journal; what T3 and T4 replace goes then.

### Module ABI (F1)

Bank 80 ($D0 at $5116) contains native entry jumps at $DFE0, $DFE3, $DFE6, $DFE9. No production code in the fixed banks. Screen records occupy banks 81–86, two 4 KB records per bank. The standalone build exports bank 80 and a fixture data file. `forth/tools/front-pack.js` encodes a caller-supplied screen descriptor with two 960-byte tile/attribute planes, 32 palette colours, CHR region, and up to 32 field rectangles. Demo packs and font are generated geometric fixtures with their own text and artwork.

| Entry | Native input | Result |
|---|---|---|
| DFE0 FR_LOAD | A = pack number | carry set on valid load |
| DFE3 FR_TEXT_FIELD | A = field index, $600E..6019 ASCII 32–95 | carry set on write |
| DFE6 FR_NUMBER_FIELD | A = field index, $6006..6009 u32 LE | carry set on write; right aligned, overflow `#` |
| DFE9 FR_SAMPLE_PAD | none | $601A pad held, $601B pressed edges |

A/X/Y and flags are scratch except documented return carry. Caller saves its Forth data-stack pointer. Game must be halted and bank 0 of PRG-RAM selected. Screen code disables NMI and mapper IRQ, owns PPU setup, and waits for vblank on loads/writes. It maps a pack temporarily at A000, restores PRG bank 1 there before return. Caller restores C000 bank and mapper shadow. Uses $6000–601F (KIND while halted), and the existing engine PTR/DEST at $A7–A8, $AD–AE. Game reinitializes map and PPU after return. No allocations below $0600.

Record offsets $000 = nametable (960 + 64 padding), $400 = ExRAM (960 + 64 padding), $800 = palette, $820 = CHR high, $821 = field count, $822 = four bytes per field (PPU address LE, width 1–12, ExRAM byte). CHR/font is supplied separately in the selected region. Field text uses the ASCII tile range. Field rectangles must fit the visible nametable and be disjoint. The build's generated `FR_SCREEN_COUNT` must match the number of records. The encoder normalizes the four mirrored sprite palette entries to their background aliases.

### F2 flow entries

| Entry | Input | Result |
|---|---|---|
| DFEC FR_BEGIN | A = 0 boot/welcome, 1 camp, 2 stage report, 3 run ended | carry set on success |
| DFEF FR_TICK | none | A = 0 screen continues, 1 start run, 2 continue run |

`FR_BEGIN` clears the return event and samples held pads to avoid accepting a previous screen's button. `FR_TICK` polls one frame, and may use additional vblanks for field updates. A/START accepts, UP/DOWN chooses camp row, B leaves records or skips report count-up, SELECT contributes available resources when report counters finish. `FR_EVENT` ($601F) remains nonzero until another FR_BEGIN. On a camp screen, $601A has the current held directions; an embedding title scene can use its own existing avatar module with that input. The fixture camp is a two-row menu.

Before report entry, set $6021 area index (0..3), $6022..6031 four u32 values (time, finds, hits, total), $6032..6037 three u16 resource balances, $6038 selected resource index (0..2), $6039..603A u16 cumulative contribution cost. $603B..6042 four area contribution counters. Cost and balance arithmetic is unsigned and bounded; read $6032..6037 after the return event. Resource type and cost are caller-configured. $6043 dirty marker. Scratch extends through $607D; $6052..6079 contains five eight-byte scores (three initials, reserved, u32 total). Caller supplies total in $602E..6031 for run-ended entry. Save game state needed past the screen outside this scratch region or in a different PRG-RAM bank.

### F3 save entries

| Entry | Input | Result |
|---|---|---|
| DFF2 FR_NV_LOAD | halted, bank 0 | carry set if a valid copy restored; defaults otherwise |
| DFF5 FR_NV_SAVE | current records, access and lifetime | carry set after commit |
| DFF8 FR_ADD_STATS | FR_STATS = four unsigned deltas | adds with saturation, saves, carry set |
| DFFB FR_INSERT_SCORE | FR_NAME (6095..6097) and FR_STATS+12 score | carry set for inserted and saved score |

Every external FR_BEGIN restores the journal because the gameplay map may have reused front-end RAM. A contribution saves immediately. Embedding game calls FR_ADD_STATS once per completed stats transaction (four counters, e.g. time/finds/hits/runs); FR_INSERT_SCORE once per finished run. Stable descending scores, equal scores retain prior ordering, zero score ignored, initials sanitized to uppercase alphanumeric or dash. Lifetime counters at 6085..6094. The stats transaction and score insertion are separate explicit calls, so opening a panel cannot count a run twice. Journal scratch 607E..6099 plus the existing CPU OAM page $0200..02FF (sprites off, DMA stopped). No new low RAM.

Battery bank 1, $7F00..7FFF, copies $7F00 and $7F80. Each 128-byte record: marker A5 at offset 0, schema 1 at offset 1, modulo-u16 sequence at 2, 40-byte scores at 4, eight-byte access contribution counters at 44, sixteen-byte lifetime totals at 52, reserved zero through 125, little-endian CRC-16/CCITT-FALSE at 126 (bytes 1..125). Write inactive marker 0, all 127 bytes, then marker A5. Select valid newest copy by modular difference 1..32767; choose first if tied. A fresh/invalid journal defaults to zero totals and blank initials. No write to active copy during commit. Front harness header is NES2, battery bit set, PRG-NVRAM 32 KB ($90 at byte 10). Only the bank-1 tail is persistent schema; game resets its ordinary work regions as needed. NES2 size fields cannot express 24 KB volatile + 8 KB nonvolatile, so the header advertises all 32 KB as nonvolatile.

### F4 timing and integration

FR_BEGIN reason 4 starts the independent sequence. FR_TICK returns 3 when complete or cancelled with B. A/START advances one panel, edge-triggered. FR_END_INDEX at 609A, visible-frame countdown at 609B..609C, cue mailbox at 609D (clear after processing: 1 opening, 2 closing, 3 stop). See FRONT-TIMING.md for the four configurable durations. The standalone harness plays its own two short pulse motifs; production selects its own music. Load/field updates may take additional frames; the movie duration counts the sequence tick calls, and the caller handles cue/audio during its screen loop. On game return, reinitialize PPU rendering, mapper region, map and OAM as on any newly generated level.

Native vectors at DFE0..DFFD remain unchanged. Forth-native entries at DFC0..DFD8 contain a NATIVE cell followed by JMP, suitable for a caller's bank-switch-and-EXECUTE word. All preserve the Forth data stack according to these signatures:

| XT in bank 80 | Stack effect |
|---|---|
| DFC0 | ( reason -- ok ) |
| DFC5 | ( -- event ) |
| DFCA | ( -- ok ), restore battery |
| DFCF | ( -- ), add stats and save |
| DFD4 | ( -- ok ), insert score |

The wrapper uses 609E for saved DSP. Actual Forth EXECUTE and wrapper stack effects tested in the standalone cartridge. Bank 80 code is 2,668 bytes before entry tables. Fixed code is solely the standalone demo harness and its VM. Production bank-switch bridge can reuse the game's existing WITH-LEVEL implementation (factor WITH-BANK). The accompanying optional FRONT-INTEGRATION.patch shows boot, level report, game-over and explicit successful-run sequence entry, plus the shared bank bridge. `git apply --check` passes against the current worker sources. Patch is not applied or linked. Its sample policy leaves contribution cost zero and uses default initials; an embedding game configures resource charges, applies balance deltas to its own game state, and supplies appropriate cue/song bank IDs. Existing avatar movement can be connected by the embedding title scene using FR_PAD with its hero module; the independent fixture camp remains a menu.

Build handoff: `sh forth/front.sh` produces build/hero/front/front-80.bin and records in front-data.bin (bank n>=4 at (n-3)*8192, screen record offset additionally (id&1)*4096). Copy only banks 80..86 into the 1 MB PRG image's data layout. CHR fixtures occupy 152..175 and 191; they are independent test assets and would replace any other content in those banks, so choose the matching CHR and records as a set. Use the NES2 32 KB NVRAM header described above. The game-specific generated art and sound packs are separate. The standalone build gives relocated MesenCE symbol labels and a full-picture ledger for player/test/front.lua (see NEEDS-RUN).
