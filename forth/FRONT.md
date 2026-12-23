# Screens around the levels

## Title room (T1, in the game)

`forth/forth/title.fth`, all of it in PRG bank 87 ($D7 at $5116). Its reference is `reference/front.js`, checked line by line against oTitle, oFlare and the title room's other objects.

Build: `forth/title.sh` runs after the game's link (`GAME` its folder, `OUT` build/title) and writes title.nes, 1 MB PRG and 1 MB CHR, 32 KB PRG-RAM. `forth/tools/title-pack.js link` turns the game's symbols into constants, so the room calls the hero's code of the game and has no copy; `join` packs the screens.

| Place | What |
|---|---|
| PRG 81-84 | screens, three in a bank at 0, $900 and $1200: title, transition1-4, ending, ending2, ending3, scores, gameover, notice. Record: name table 0, ExRAM $400, 32 colours $800 |
| PRG 87 | the code; way in $DFFD |
| CHR 152-164, 165, 166, 191 | tiles of the screens; more tiles of the room; flare and sparks; letters |
| RAM 6600-680F | the room's own, only while it runs. It is wiped at the end: the levels take it as empty |
| RAM 7E00 (bank 0) | TUNNELS, see the next section |

`TITLE-ROOM ( start -- event )` in game-base.fth. start: 0 with the opening, 1 he comes out of SCORES, 2 he stands at the rope. event: 1 START, 2 SCORES, 3-5 shortcuts to levels 5, 9, 13, 6 up the rope (credits), 7 a test has set WISH. The data stack and MOBS_HOME are as before afterwards, the screen is off and the interrupt's hook is EVERY-PICTURE.

A step is two pictures. While a screen is written the picture is off, but the interrupt goes on with SOUND_TICK as its hook, so that neither time nor sound stops. The notice comes before this room: the licence asks for it. Its START and the way out of the room both go into the seed of the first cave.

Test: `node player/test/title.js doors | random | cold | picture`. Every step is compared with the reference, still pictures with the art.

## Room between two levels (T2)

`forth/forth/between.fth`, PRG bank 80 ($D0 at $5116), 7.6 of 8 KB. Its rules are `createTransition` in `reference/front.js`, checked against the GML of oTransition, oPDummy, oDamselKiss and oTunnelMan. `forth/title.sh` builds it together with the title room; `forth/forth/screens.fth` is what both use, `forth/forth/game-text.fth` (numbers, times) is also in bank 22.

`BETWEEN ( n -- )` in game-base.fth, after CURTAIN: `1` shows the room, still empty, for the level that HLEVEL names; then the game changes HLEVEL and makes the next level (one second); `2` is all that happens until the player goes on. MONEY, LIFE, TUNNELS and GIVENS may have changed then. The room is silent, as in the original.

| Place | What |
|---|---|
| CHR 179-180 | all sprites of the room in one set of 8 KB, made by `forth/tools/between-pack.js` from art's front-sprites |
| RAM 6600-680F | as in the title room. The generator uses 6600-66B5: meanwhile they are kept at 7D10-7D9F (the blocks' RAM, which BLOCKS-START sets) |
| RAM 7E00 (bank 0) | TUNNELS: how many are paid for, 0-3. The bits are those that the title room reads |
| RAM 7E01-7E03 | GIVENS: 0 he has not come yet, else dollars for the next tunnel + 1 |
| RAM 7E10-7E22 | XCOUNTS, of the level: scarabs, idols, skulls and the 16 kinds of killed without a place in KILLS. Order: `extra` in between-pack.js |

TUNNELS and GIVENS are kept in the battery, see below. Test: `node player/test/between.js walk | man | kinds | picture`: every step against the reference, then still pictures: art pixel by pixel, letters, sprites.

## Room of the scores and the battery (T3)

`forth/forth/scores.fth` with `save.fth` and `totals.fth`, PRG bank 85 ($D5 at $5116), 5.9 of 8 KB. Its rules are `createScores` and `updateBests` in `reference/front.js`, checked against the GML of oHighscores, oButtonHighscore and scrUpdateHighscores. `room.fth` is what this room and the title share: the hero in a room that is no level. `lines.fth` is what it shares with the room between the levels: lines of text, changed one a picture.

`SCORES ( n -- )` in game-base.fth, after CURTAIN except for 1: `0` the room, until he goes through its door; `1` at power-on, before the first new game: battery into RAM; `2` a lost game counts and is saved, before NEW-GAME wipes it; `3` a won one (for the ending, no one calls it yet).

| Place | What |
|---|---|
| CHR 164 | tiles of the room, made by `forth/tools/score-pack.js` from the original's pictures |
| RAM 6600-680F | the room's own, as in the title room |
| RAM 7E50-7E5E (bank 0) | BESTS: money 3 bytes, time in seconds, kills, saves, plays, deaths, wins, 2 bytes each |
| RAM 7E5F | NEWS: 1 money, 2 kills, 4 saves, 8 time is a new best. The title room wipes it |
| RAM 7E60-7E64 | KILLSUM, SAVESUM: of this game; SHORTCUT: it began at one, so its time does not count. NEW-GAME wipes them |
| RAM 7F00-7F18, 7F80-7F98 (bank 1) | the battery: two records |

A record: A5, 2, number (2), TUNNELS and GIVENS (4), BESTS (15), CRC-16/CCITT-FALSE of the 22 bytes after A5 (2). The older or broken one is overwritten: first its A5 goes, last it comes back, so a console that is switched off meanwhile keeps the other. $5113 switches the whole window with the interrupt's variables in it: bank 1 is there only right after WAIT-TICK, and the data go through the sprite page. With no good record all is 0.

The ROM says "battery" (`nes.js --battery`): NES 2.0 has 32 KB with a battery.

Test: `node player/test/scores.js walk | random | picture | bests | battery | cold`, with a number for another course. `cold`, here and in title.js, starts with 40 different contents of RAM: nothing clears 6000-7FFF at power-on, and no level has been there yet.
