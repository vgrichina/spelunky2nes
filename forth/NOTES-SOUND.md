# NES sound player

## Engine integration

Compile `forth/forth/sound.fth` followed by `forth/forth/music.fth` before the engine's NMI definition. Both files must run in fixed PRG space. The standalone build uses the ordinary fixed $8000–$BFFF code area; `--high` is also available if space permits.

Call `SOUND_INIT` and `MUSIC_INIT` with NMI disabled, before starting display interrupts. `SOUND_INIT` maps data bank 2 at $C000, disables APU frame IRQ, enables the APU pulse/triangle/noise and MMC5 pulse channels, and silences the controls. `MUSIC_INIT` initializes timer shadows and music state. Both preserve the data stack.

Add `jsr SOUND_TICK` to the engine NMI, once per NES frame, after the PPU updates and before restoring A, X and Y. Its caller must save all three registers. The tick uses no Forth data-stack cells or VM scratch. It restores the main code's $C000 mapping. Other interrupts must leave the sound memory and bank mapping intact. Engine's NMI file remains owned by worker engine.

Main code must use `SOUND_BANK ( bank -- )` or the same two-store sequence when changing $5116: store `bank | $80` to `SOUND_BANK_SHADOW` first, then to $5116. Since the MMC5 bank register cannot be read back, this shadow lets NMI restore the correct mapping even if the interrupt lands between the two stores. In the existing level engine the normal bank is 2.

| Word | Stack effect and behavior |
| --- | --- |
| `SOUND_INIT` | `( -- )` initialize effects/APU, select bank 2 |
| `MUSIC_INIT` | `( -- )` initialize music and timer shadows |
| `SOUND_BANK` | `( bank -- )` update the main $C000 mapping and shadow |
| `EFFECT` | `( number -- )` queue an effect ID (zero ignored); highest pending priority wins, latest wins ties; lower priority cannot replace an active effect |
| `MUSIC_START` | `( bank -- )` prepare the initial and lookahead runs in main code and publish playback state; bank must contain a packed song at $C000 |
| `MUSIC_STOP` | `( -- )` silence music and cancel drums on the next tick |
| `MUSIC_PAUSE` | `( flag -- )` nonzero pauses and mutes without advancing; zero resumes |
| `MUSIC_FADE` | `( frames-per-step -- )` 1–254 ticks per one-unit attenuation step, up to 15; zero cancels fade. Triangle volume is a gate; drums and pulses attenuate in 1-unit steps. |
| `SOUND_TICK` | Native NMI subroutine. Effects, music and drums once per frame. |

The first frame starts MMC5 pulse 1 and triangle; MMC5 pulse 2 and APU pulse 2 consistently lag one frame, including after loop wrap. A rotating lookahead scheduler fetches one pitched voice's upcoming run per tick, prioritizing the earliest missing run; the short drum row has its own lookahead. Main initialization also primes the first runs to avoid heavy first-frame decoding. When a register byte is unchanged no music write is emitted, with the triangle retrigger exception. A noise-using effect suppresses any drum on that tick and cancels its remainder. The independent reference mirrors these rules.

## PRG data

- Bank 4 ($84 in $5116): `effects.bin` at $C000. Maximum 8 KB. It contains the offset and priority directory followed by register streams.
- Demo bank 5: diagnostic scale. Demo banks 6 and 7: cave and title, if present. Each starts at $C000, is at most 8 KB, and may be banked independently. Reserve two production song banks with worker engine; these have no fixed bank number in the player.
- `compiler/sound-bank.js` exports `packSong(sourceBuffer)`. Pack each source `cave.bin`/`title.bin` before including it in the ROM. Its four hardware-ready rows and optional drum row preserve the source note timing, volume, timer rounding and loop metadata. Do not map the unmodified source-note file as a song. No period table or extra table bank is required. See `sounds/FORMAT.md` for both binary layouts.
- The standalone `forth/sound.sh` packs bank 2 (effect name list), bank 4 (effects), bank 5 (test scale), bank 6 (cave) and bank 7 (title) into `build/gen/forth/sound-data.bin`; `sound-banks.json` lists the exact sizes. The current effects are 3,607 bytes; packed scale 234, cave 3,832 and title 4,136 bytes, versus source song sizes 282, 2,842 and 2,804 bytes.

## Memory

Sound uses only the engine's reserved zero page and CPU RAM. No PRG-RAM allocation or mapper multiplier use.

| Range | Use |
| --- | --- |
| $80–$83 | four channel control register shadows |
| $84–$87 | four timer low register shadows |
| $88–$8B | four timer high register shadows |
| $8C–$8D | main effect-directory pointer, also used by standalone demo while NMI is off |
| $8E–$8F | shared sound data pointer; NMI saves/restores during main song initialization |
| $0680–$06C5 | five current/prefetched row pointers, ends, loops, durations and control/timer values |
| $06C6–$06CD | two additional starting runs for the earlier-starting voices |
| $06CE–$06D9 | bank shadow, effect request/priority/current position, phase and noise ownership |
| $06DA–$06F8 | music control, fade, voice prefetch, drum state and scratch (including intentional gaps) |
| $06F9–$06FD | two extra initial drum events and main init guard |
| $06FE | drum fade change flag |
| $06FF | free within reservation |

The sound subsystem's reservation totals 16 zero-page bytes and 128 ordinary CPU RAM bytes. The demo's additional variables use compiler-assigned RAM and are not part of the game player.

## Measurements

`forth/sound.sh` followed by `node player/test/sound.js` validates 39 effects, 863 effect frames, and 3,606 music frames per song including concurrent effects, loop boundaries, the independent JS reference, drum priority, pause, fade, restart and bank restore. Values from `build/gen/p3-final-test.log`, including the sound call's JSR cycles:

| Test | Maximum tick | Worst adjacent pair | Mean tick |
| --- | ---: | ---: | ---: |
| Diagnostic scale with drums | 1665 | 2969 | 708.8 |
| Cave | 1350 | 2193 | 565.2 |
| Title | 1530 | 2696 | 588.4 |

The coordinator's MesenCE test matched 11,684 sound ticks, max tick 1,665, max adjacent pair 2,969, mean 576 and no uninitialized reads (exit 0, `build/gen/RAN`). All measured adjacent pairs fit the 3,000-cycle-per-step budget. An individual diagnostic tick can exceed 1,500. The two real songs in this measurement do not yet have the optional drum row. The diagnostic scale covers drums, including simultaneous trigger, effect sharing, cancellation, fade, and loop. Remeasure when the sound worker supplies new drum-enabled songs or effect scripts.

The standalone demo lists effect IDs with names, D-pad selects, A plays, B toggles the test song, Select pauses and Start fades. Its rendered screen was inspected. Browser comparison uses the same player reference with a shared NES gain defaulting to 3×. Chrome page load passed according to `build/gen/RAN`; subjective listening is left to the user.
