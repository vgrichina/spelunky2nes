# Sound data

The NES cue scripts have been fitted to the supplied original recordings by worker sound. Source-recording references and their usage locations are in `INVENTORY.md`. The recordings are supplied by the user at build time and stay in ignored build output.

All timing uses NTSC frames (1789772.7272 CPU cycles per second / 29780.5 cycles per frame = about 60.0988 Hz). Logic at 30 steps per second can request sounds; sound playback runs every NES frame.

## Effects

`node compiler/sound.js sounds build/sound`

One editable `<name>.txt` per cue. `priority` is a decimal byte. Each row has the decimal tick count (1–255), followed by exactly five hexadecimal bytes in this order:

```
frames  $4000  $4002  $4003  $400C  $400E
```

Comments start with `#`. Each row describes register writes at its beginning and then holds those values for the specified number of frames. This is the six-byte run format of the earlier engine, with a zero byte terminating the effect. Write the `$400E` byte also to `$400F` when loading a step, as in that engine. Write `$4003` at the first step and subsequently only when its value changes, avoiding a reset of the pulse phase on a glide. The constant-volume and length-halt control bits are set in the authored cues. Before playback enable pulse 1 and noise in `$4015` and disable pulse 1 sweep (`$4001 = $08`). Set `$4000` and `$400C` to `$30` at termination.

`effects.bin` has a count byte, followed by `count` entries of three bytes (`offsetLo, offsetHi, priority`), then the concatenated effect scripts. Each offset is relative to the beginning of the file. ID zero means no request. ID 1 uses directory entry 0, and so on. This replaces the earlier single-byte offset table because 39 effects exceed 256 bytes.

`effects-later.bin` and `effects-later.json` hold the same 39 effects under the same IDs, then the 17 of the later areas, Olmec, the title and the ending (IDs 40-56). It is a whole effect bank for PRG bank 96, in the same format: the player only needs another bank number. With `build/sound-work/sound-player.patch` that number is the byte `EFFECT_BANK` (bank OR hex 80; `SOUND_INIT` sets 84 hex, the mines): change it only while no effect plays or waits. With the same patch `number EFFECT-STOP` silences that effect if it plays. In any case `number SACTIVE C@ =` asks whether it plays (true from the next NMI after `EFFECT`).

`effects.json` maps names to `{id, priority, frames, offset}`. IDs follow the explicit order in `compiler/sound-catalog.js` and are stable. Bigger priority wins when a cue interrupts another; equal priority may restart with the newest request. Low-priority footsteps must not cut off damage or an explosion. On completion clear the active priority. Use 16-bit pointers for offsets. All values are unsigned.

`compiler/sound-render.js` plays these register streams through `player/apu.js`, for comparison outside the NES.

## Songs

Agreed with worker sound in `build/sound-work/SONG-FORMAT.md`. One file per song, fitting one 8 KB PRG bank. All words are little-endian. The twelve rows play forward, one tick per NES frame.

| Offset | Content |
| --- | --- |
| 0 | Lowest MIDI note (`lo`, pitch 0) |
| 1 | DAC level in bits 0–6, written to `$4011` at start; bit 7 enables the optional drum row |
| 2–3 | Total frames |
| 4–5 | Loop frame |
| 6–77 | Twelve 6-byte records, each `start, loop, end` (file offsets; end is one past) |
| 78–83 | Optional thirteenth descriptor (`start, loop, end`), only when bit 7 of byte 1 is set |
| 78… / 84… | Encoded rows |

The four voices are MMC5 pulse 1, MMC5 pulse 2, triangle and pulse 2. Each has a pitch row, a loudness row and a bend row, in that order. A pitch step is two bytes: duration 1–255 then pitch 0–62 (63 rest) OR duty shifted left six. The loudness byte has volume 0–15 in its low nibble and an index into `1 2 3 4 5 6 8 10 12 16 20 24 32 48 64 128` in its high nibble. The bend byte has 16 plus a bend in sixteenths of a semitone in its low five bits and an index into `1 2 3 4 8 16 48 128` in its high three bits. Each row has the same total frame count and a step boundary at the loop frame; the end pointer wraps to its loop pointer.

At each frame the pitch in 32nds of a semitone is `u = (lo + pitch) * 32 + (bend - 16) * 2`. For pulses use period `round(1789772.7272 / (16 * frequency)) - 1`, triangle uses 32 in the denominator. Clamp the resulting timer to 0–2047. The cartridge packer calculates these timers before playback.

For a sounding pulse write control (duty OR `$30` OR loudness), low timer, and high timer OR 8 only when the high byte has changed. For a rest or zero volume write `$30` only. For the sounding triangle write `$4008=$FF`, `$400A=low` and `$400B=high|8` at a new pitch step, when it was off, or when high changed. For a rest write `$4008=$80`. At song start the high-byte caches are invalid.

The sound worker's `compiler/music.js` exports `decodeSong`, `renderSong` and `writes(song, frame)` for the source-note reference comparison. The engine applies any requested pause/fade after decoding, without altering the note stream. It omits unchanged control and timer writes, except that new triangle pitch steps still retrigger. MMC5 pulse 2 and APU pulse 2 start one frame after MMC5 pulse 1 and triangle, and retain that one-frame delay throughout each loop. `compiler/sound-render.js` implements this timing in `musicTickReference` and renders it through `renderMusicTick`.

### Song text

`compiler/music.js` describes the text at its head. A step is a quarter of a beat; `beat N` makes it a part N of a beat (ice: `beat 3`, triplets). A bar has as many steps as its lines, at most 32, the same for all its voices. `F#5~` is a plucked note: its loudness falls to 0.7 of what it was every `pluck N` frames (8 by default), but not below 2; the triangle ignores it. A song that is played once has a silent last bar and `loop` at that bar.

### Drum row (optional)

With byte 1 bit 7 set, append a thirteenth row descriptor immediately after the other twelve. The header is then 84 bytes. Its run encoding is two bytes per step: `frames` (1–255), `drum` (0–4). Every nonzero value triggers once when its step begins, even when the previous step had the same value. Zero means no trigger. Duration is the time to the next row step and does not stretch the drum sound. Like other rows, the drum row totals the song's frame count and has a step boundary at the loop frame. Existing 78-byte headers remain valid.

Fixed noise drum patterns are in `forth/forth/music.fth`, each entry a short sequence of `(frames, volume, period)` terminated by zero frames. IDs: 0 none, 1 kick, 2 snare, 3 hi-hat, 4 soft snare. The patterns are kick `[(2,12,12),(2,8,14),(2,4,15)]`, snare `[(1,15,4),(2,10,6),(2,5,8),(2,2,10)]`, hi-hat `[(1,8,2),(2,4,3),(1,2,4)]`, soft snare `[(1,9,4),(2,6,6),(2,3,8),(2,1,10)]`. A later trigger interrupts the preceding drum. If a sound effect currently uses noise, drop the new drum and cancel any playing drum; never save it for later. The other music channels are independent. A pulse-only effect can share the noise drum channel. Music fade subtracts from drum volume too.

### Cartridge song representation (player input)

`compiler/sound-bank.js` exports `packSong(sourceBuffer) -> Buffer`. The source note-file format above is unchanged. Packing combines the three rows of each pitched voice into one run of precomputed NES register data, so interrupt playback reads one voice ahead per tick and avoids pitch conversion. Each packed song must fit one PRG bank. The build reports an error if it exceeds 8,192 bytes.

| Offset | Content |
| --- | --- |
| 0 | `$53` packed song marker |
| 1 | Source DAC level and drum flag, unchanged |
| 2–5 | Total frames and loop frame, unchanged |
| 6–35 | Five 6-byte start/loop/end offset records: four pitched voices in the same order, then drums (zero if absent) |
| 36… | Packed voice runs and optional unchanged drum row |

Each pitched voice run is four bytes: frames 1–255, control (duty OR `$30` OR source volume, `$30` for silence), low timer, high timer (0–7). For the triangle the source volume gates `$4008` and bit 7 of the high timer byte marks a pitch retrigger at the start of that run. A loop boundary always has its own run. The packer coalesces otherwise identical adjacent frames. No period table is needed in the effect bank. `MUSIC_START` takes the bank number containing a packed song at `$C000`.
