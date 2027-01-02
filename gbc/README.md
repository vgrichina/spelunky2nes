# Game Boy Color toolbox

A small Forth for the Game Boy Color, and tools to change a program while it runs on a ModRetro Chromatic, over the USB cable, with stock firmware.
It is the groundwork for a Game Boy Color version of the Spelunky port. Two programs show how it is used:

- `examples/pong.fth`: Pong, with sound, sparks and a robot to play against
- `examples/tracker.fth`: a small music maker

| | |
|---|---|
| `sh build.sh pong` | builds `build/pong.gbc`; without a name, the same program as last time (needs RGBDS and Node) |
| `sh flash.sh pong` | builds it and writes it to the cartridge in the Chromatic, **replacing what is on it** |
| `sh repl.sh` | a Forth prompt for the running game; an empty line sends what changed in its source |
| `sh repl.sh --sound 'LINE'` | runs one line; the answer comes back as sound |
| `sh record.sh 5 out.wav`, `sh watch.sh 5 out.mkv` | record the Chromatic's USB sound or video |
| `sh speed.sh` | Pong: where the ball is in each picture |

The prompt is for a few lines at a time: it carries some 50 bytes a second, while `flash.sh` writes everything in about 3 seconds. It says so itself when a change is too long.
Live changes last until the power goes off; `flash.sh` keeps them.

## The link
- **To the game:** the Mac "presses" buttons through the firmware's serial console (`poke`), 4 bits a press. It listens for about 2 s after the port opens. See `forth/live.fth`.
- **Back, video:** the answer stands on the bottom line, and the Mac reads it from the USB video. The sound stays free.
- **Back, sound:** voices 1 and 2 are a modem, one on the left and one on the right, 4 bits in about 1 ms. The screen stays free.

Every line carries a number, so it never runs twice; lost parts are sent again.

## Needs
FlashGBX with Chromatic support in `flashgbx` here or `$FLASHGBX` (its Python also runs the prompt), ffmpeg, and the Swift compiler for the sound recorder.

## Where things are

- **The program** runs from the cartridge, up to 16 KB. Its words call each other through a table in RAM at C900, 3 bytes each: address and RAM bank.
- **Live changes:** the new version of a word goes into RAM and its place in the table then leads there. Code goes into RAM banks 1 to 6 at D000, 24 KB in all (bank 7 is the tracker's song); tables, and texts that a word passes on, go to CC00 to CFFF, which every bank can see. The VM changes banks on the way in and out of a word.
- **Old versions** give their room back at the next change. Only words that wait for messages (`LISTEN` and what calls it) and tables keep theirs until the cartridge is written.
- **Limit:** one definition of about 500 bytes in one go did not arrive. Keep words short, as Forth likes them. Calls from one RAM bank to another are written but not yet tested on the device.

## The tracker

`examples/tracker.fth` is a small music maker on the same base: 4 voices, 24 patterns of 16 steps, a song of up to 16 patterns.
`sh flash.sh tracker` puts it on the cartridge, `sh flash.sh pong` brings Pong back; `build.sh` and `repl.sh` go on with the last one.

| Buttons | |
| --- | --- |
| cross | move |
| A | put a note; held with UP, DOWN a half tone, with LEFT, RIGHT an octave |
| B | take the note away; held with UP, DOWN another sound, with LEFT, RIGHT another pattern, with A a stop |
| START | play this pattern, or stop |
| SELECT | from the notes to the show and back |
| SELECT held | START: play the song and watch it; LEFT, RIGHT: place in the song; UP, DOWN: its pattern; A slower, B faster |

Hold A, B or SELECT for a moment and the bottom line says what the cross does.
In the show, notes throw up bars in their voice's colour, low ones left and high ones right, and the kick shakes the picture. START stops and starts, LEFT and RIGHT go to another place in the song, A or B lead back.

Songs are in RAM bank 7 and are gone when the power goes off.
`python3 -I tools/illustrate.py` writes `build/tracker.html`, the source with pictures drawn from its own numbers.

Words in assembler stand in the same file, between `CODE NAME` and `END-CODE`. They can be changed in the running game too.

## Surf

`sh flash.sh surf` is a ride through the tracker's song. Each note comes down a road of three lanes as a block and arrives when it should sound: a caught one is heard, a missed one is not. Snares and crashes are red spikes to keep away from.
LEFT and RIGHT steer, START begins, SELECT leads to the notes and back, so any song made there can be ridden. `examples/surf.fth` begins with `INCLUDE tracker` and defines again only what is different.
