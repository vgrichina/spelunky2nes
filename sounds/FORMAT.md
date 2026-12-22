# Sound data

The cues are original NES sound designs. Source-recording references and their usage locations are in `INVENTORY.md`. The recordings are supplied by the user at build time and stay in ignored build output.

All timing uses NTSC frames (1789772.7272 CPU cycles per second / 29780.5 cycles per frame = about 60.0988 Hz). Logic at 30 steps per second can request sounds; sound playback runs every NES frame.

## Effects

`node compiler/sound.js sounds build/sound`

One editable `<name>.txt` per cue. `priority` is a decimal byte. Each row has the decimal tick count (1–255), followed by exactly five hexadecimal bytes in this order:

```
frames  $4000  $4002  $4003  $400C  $400E
```

Comments start with `#`. Each row describes register writes at its beginning and then holds those values for the specified number of frames. This is the six-byte run format of the earlier engine, with a zero byte terminating the effect. Write the `$400E` byte also to `$400F` when loading a step, as in that engine. Write `$4003` at the first step and subsequently only when its value changes, avoiding a reset of the pulse phase on a glide. The constant-volume and length-halt control bits are set in the authored cues. Before playback enable pulse 1 and noise in `$4015` and disable pulse 1 sweep (`$4001 = $08`). Set `$4000` and `$400C` to `$30` at termination.

`effects.bin` has a count byte, followed by `count` entries of three bytes (`offsetLo, offsetHi, priority`), then the concatenated effect scripts. Each offset is relative to the beginning of the file. ID zero means no request. ID 1 uses directory entry 0, and so on. This replaces the earlier single-byte offset table because 39 effects exceed 256 bytes.

`effects.json` maps names to `{id, priority, frames, offset}`. IDs follow the explicit order in `compiler/sound-catalog.js` and are stable. Bigger priority wins when a cue interrupts another; equal priority may restart with the newest request. Low-priority footsteps must not cut off damage or an explosion. On completion clear the active priority. Use 16-bit pointers for offsets. All values are unsigned.

`compiler/sound-render.js` plays these register streams through `player/apu.js`, for comparison outside the NES.

## Songs

Agreed with worker sound in `build/sound-work/SONG-FORMAT.md`. One file per song, fitting one 8 KB PRG bank. All words are little-endian. The twelve rows play forward, one tick per NES frame.

| Offset | Content |
| --- | --- |
| 0 | Lowest MIDI note (`lo`, pitch 0) |
| 1 | DAC level written to `$4011` at start |
| 2–3 | Total frames |
| 4–5 | Loop frame |
| 6–77 | Twelve 6-byte records, each `start, loop, end` (file offsets; end is one past) |
| 78… | Encoded rows |

The four voices are MMC5 pulse 1, MMC5 pulse 2, triangle and pulse 2. Each has a pitch row, a loudness row and a bend row, in that order. A pitch step is two bytes: duration 1–255 then pitch 0–62 (63 rest) OR duty shifted left six. The loudness byte has volume 0–15 in its low nibble and an index into `1 2 3 4 5 6 8 10 12 16 20 24 32 48 64 128` in its high nibble. The bend byte has 16 plus a bend in sixteenths of a semitone in its low five bits and an index into `1 2 3 4 8 16 48 128` in its high three bits. Each row has the same total frame count and a step boundary at the loop frame; the end pointer wraps to its loop pointer.

At each frame the pitch in 32nds of a semitone is `u = (lo + pitch) * 32 + (bend - 16) * 2`. For pulses use period `round(1789772.7272 / (16 * frequency)) - 1`, triangle uses 32 in the denominator, equivalent to the pulse table one octave higher. The engine uses a table of even `u` values, since bend is in sixteenths.

For a sounding pulse write control (duty OR `$30` OR loudness), low timer, and high timer OR 8 only when the high byte has changed. For a rest or zero volume write `$30` only. For the sounding triangle write `$4008=$FF`, `$400A=low` and `$400B=high|8` at a new pitch step, when it was off, or when high changed. For a rest write `$4008=$80`. At song start the high-byte caches are invalid.

The sound worker's `compiler/music.js` exports `decodeSong`, `renderSong` and `writes(song, frame)` for the reference comparison. The engine applies any requested pause/fade after decoding, without altering the song stream.
