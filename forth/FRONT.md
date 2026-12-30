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

`BETWEEN ( n -- )` in game-base.fth, after CURTAIN: `1` shows the room for the level that HLEVEL names. From then on the room lives in the interrupt (`BT-TURNS`, a step every second picture), while the game changes HLEVEL and makes the next level; `2` waits until the player goes on. If he presses before the level is there, the room stands still until it is. MONEY, LIFE, TUNNELS and GIVENS may have changed then. The room is silent, as in the original.

| Place | What |
|---|---|
| CHR 179-180 | all sprites of the room in one set of 8 KB, made by `forth/tools/between-pack.js` from art's front-sprites |
| RAM 7AD0-7B9F, 7BA8-7BF6, 7C08-7C67, 7D10-7DB2 | the room's own (`between-ram.fth`): the hero's and the blocks' in a level, where no generator writes. What he wears, 7BA0-7BA5, stays |
| Zero page 22-37 | data stack of the steps and the digits. PTR, DEST, XS, PAD and F0-F5 belong to the generator: `BT_ASIDE` and `BT_BACK` keep them |
| RAM 7E00 (bank 0) | TUNNELS: how many are paid for, 0-3. The bits are those that the title room reads |
| RAM 7E01-7E03 | GIVENS: 0 he has not come yet, else dollars for the next tunnel + 1 |
| RAM 7E10-7E22 | XCOUNTS, of the level: scarabs, idols, skulls and the 16 kinds of killed without a place in KILLS. Order: `extra` in between-pack.js |

What runs in the interrupt must not touch the multiplier nor the generator's RAM. It puts $5115 back to $81, and $5116 to what the shadow at 06CE says. The generators read nothing that the room changes. Test for all this: `node player/test/between-gen.js`: levels made under the room against levels made without it.

TUNNELS and GIVENS are kept in the battery, see below. Test: `node player/test/between.js walk | man | kinds | picture`: every step against the reference, then still pictures: art pixel by pixel, letters, sprites.

## Room of the scores and the battery (T3)

`forth/forth/scores.fth` with `save.fth` and `totals.fth`, PRG bank 85 ($D5 at $5116), 5.9 of 8 KB. Its rules are `createScores` and `updateBests` in `reference/front.js`, checked against the GML of oHighscores, oButtonHighscore and scrUpdateHighscores. `room.fth` is what this room and the title share: the hero in a room that is no level. `lines.fth` is what it shares with the room between the levels: lines of text, changed one a picture.

`SCORES ( n -- )` in game-base.fth, after CURTAIN except for 1: `0` the room, until he goes through its door; `1` at power-on, before the first new game: battery into RAM; `2` a lost game counts and is saved, before NEW-GAME wipes it; `3` a won one, after ENDING.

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

## Ending and credits (T4)

`forth/forth/ending.fth`, PRG bank 86 ($D6 at $5116), full but for 50 bytes: the temple, the volcano, the desert with the count. `credits.fth`, bank 62 ($BE), 3.5 KB: by day with the caravan, by night with the moon. `ending-base.fth` is compiled into both. Their rules are `createEnding` and `createCredits` in `reference/front.js`, checked against the GML of oEnd, oEnd2, oEnd3, oPDummy, oPDummy2, oLavaSpray, oBigTreasure, oVolcanoFlame, oCredits1, oCredits2, oCamel and oCaravan.

`ENDING ( -- )` in game-base.fth, after CURTAIN: until he goes on after YOU SHALL BE REMEMBERED AS A HERO. MONEY has grown by 50000; time, kills and saves of the last level are in the sums, and what they came from is 0. `CREDITS ( n -- )`: `0` by day, `1` by night. Order: ENDING, `3 SCORES` (so that the game is kept before the credits), `0 CREDITS`, then a new game and the room of the scores. `5 WISH !` does all of it: that is for Olmec's exit. The title room's event 6 leads to `1 CREDITS` and back.

| Place | What |
|---|---|
| PRG 63 | pictures' tables, mapped at A000 while they are read; made by `forth/tools/ending-pack.js` |
| PRG 60, 61 | songs: victory, credits |
| PRG 96 | all 56 effects. EFFECT_BANK is $E0 during the ending and as before afterwards; it changes only when no effect plays |
| CHR 181-187 | sprites (2 banks), letters with two grounds, the temple (2), large letters, fountain |
| CHR 188 | must stay empty: the first tiles of the temple's top line come from it |
| RAM 6000-65FF | all that moves, strips for the interrupt, the interrupt's hook at 6100: the blocks' RAM, which a new level fills again |
| RAM 65A4 | EN_HER: the credits need to know whether a damsel was saved, after `3 SCORES` has emptied the sum |

The temple is 640 wide; it is drawn into one name table as a ring, a column every 8 steps. The credits have both name tables side by side and two splits, polled with $5204: sky, hills, ground.

Test: `node player/test/ending.js whole | keys | night | picture`, with a number for another course: every step, song and effect against the reference, two pictures for each step, still pictures against the art, letters, sprites. `whole` goes on to the title room.

The page of `player/build.js` keeps the battery in the browser's localStorage, for each ROM its own (`player/page.js`; test: `player/test/page-battery.js`).
