# The engine in Forth: what was measured, and the plan

Numbers are emulator cycles from this repository. "Estimate" marks everything that was not measured. A game step may take 59,560 cycles.

## The rule

**A word does a whole task in one call**, for one creature or for many, whichever is measured to be faster. So the cost of calls does not count,
and a rule reads like a sentence. For creatures "one" is faster, see section 4.

## Result in short

- Spiders as a group behave exactly as before, but they are **slower at every count**. With task words in `jsr` lists: 1.9 times the
  cycles for one spider, 1.4 times for 16. The group code also needs more bytes and more source.
- So creatures stay one after the other, with a short `FAST:` rule for each kind on shared native words. That costs 1.05 to 1.15 times
  hand written code, and the rules are plain Forth.
- Large words are right. The walker in small VM words takes 12,152 cycles, in task words 4,452, as `FAST:` 527.
- `:` stays a list of `jsr` (`tools/cross.js`): 12 cycles a call. Address lists are for the prompt and for code that runs rarely.
- Loops over many are still worth trying where one element needs very little work and has its state in tables already: particles, timers, sprites.

## 1. Order

| | Order in one step |
|---|---|
| Original (GameMaker) | begin step, alarms, step, collisions, end step. Inside each: by kind of object, then by age |
| `reference/*.js` and the ROM | by age across all kinds (`MORDER`), each creature whole: move, decide, touch |

There is one stream of random numbers, and creatures change the hero. So the order can be seen.

| Way | Same as the reference? |
|---|---|
| All of one kind first | no: 16 of 60 test levels come apart, half of them within 36 steps |
| All move, then all decide and touch | no: 3 of 60 |
| The same, but not in steps with things that act on others | 2 of 60 still. In both one snake decides differently; the cause was not found |
| Neighbours of one kind in the order, none of another kind between them, random numbers drawn in the old order | **yes**, this is the prototype |

`forth/stitch/order.js 60 600` counts this in 36,000 steps. A step has 0 to 4 awake creatures in 93% of cases, and 77% of the runs of one
kind are one creature long. 92% of all steps have no awake spider, and none had more than 2. Groups are nearly always tiny.

## 2. What a call costs

`node forth/tools/vm-cost.js`

| | `:` as `jsr` list | address list, VM | VM with direct entry (trial) |
|---|---|---|---|
| Call of an empty Forth word | 12 | 143 | 145 |
| Call of an empty native word | 12 | 167 | 71 |
| Native word in another bank, bank not restored (`--bank`) | 37 | 192 | 96 |
| Native word in another bank and back (`IG_FAR`) | 97 | 252 | 156 |
| A number and `DROP` | 20 | 169 | 169 |
| `VAR @` and `DROP` | 24 | 268 | 268 |
| `@`, address on the stack | 36 | 99 | 99 |
| `7 VAR C!` | 28 | 285 | 285 |
| `+` | 30 | 93 | 93 |
| `=` | 25 | 88 | 88 |
| `DUP` | 20 | 83 | 83 |
| `IF`, jumps / goes on | 17 / 15 | 107 / 91 | 107 / 91 |
| `VAR @ 1 + VAR !` | 62 | 611 | 611 |
| One turn of `FOR NEXT` | 116 | 684 | 684 |

A native call from the VM is 167 because the dispatcher runs twice: 39 fetch the address, 27 enter it like a list, 60 fetch `NATIVE` and
jump through its table, 18 prepare the return, 23 come back.

The trial VM (`directVM` in `forth/stitch/vm.js`) reads a cell below 8000 as "machine code, at this address plus 8000". It is 18 bytes
longer. **Not put into the game**: words typed at the prompt live in RAM below 8000 and would be taken for machine code, so `FIND`, `EXECUTE`
and the prompt's compiler would have to change; and with `jsr` lists the game does not need it.

## 3. The walker, three ways

`node forth/stitch/tasks.js`, 60 random states each, results equal in all rows. Cycles for all creatures together.

| | 1: mean / most | 4: mean / most | 16: mean / most | bytes: rule + native |
|---|---|---|---|---|
| Small words, VM | 12152 / 16231 | 45852 / 53610 | 181018 / 194870 | 632 |
| Small words, `jsr` | 2106 / 3038 | 8018 / 9747 | 31666 / 34507 | 1221 |
| **`FAST:` rule for each** | **527 / 663** | **1803 / 2106** | **6904 / 7354** | **451** |
| Task words for each, VM | 4452 / 5256 | 15615 / 18338 | 60448 / 64247 | 347 + 361 |
| .. direct entry | 3938 / 4590 | 13622 / 15770 | 52494 / 55511 | 347 + 361 |
| .. direct entry, numbers in the list | 3515 / 3921 | 11984 / 13287 | 46038 / 48043 | 363 + 361 |
| Task words for each, `jsr` | 1012 / 1316 | 3679 / 4514 | 14384 / 15592 | 534 + 361 |
| Task words for each, `FAST:` | 674 / 868 | 2371 / 2791 | 9167 / 9803 | 235 + 361 |
| Task words for all, VM | 5321 / 5525 | 6750 / 7180 | 12460 / 13049 | 262 + 507 |
| .. direct entry | 3977 / 4181 | 5406 / 5836 | 11116 / 11705 | 262 + 507 |
| .. direct entry, numbers in the list | 2553 / 2757 | 3982 / 4412 | 9692 / 10281 | 283 + 507 |
| Task words for all, `jsr` | 1856 / 2060 | 3285 / 3715 | 8995 / 9584 | 364 + 507 |
| Task words for all, `FAST:` | 1175 / 1379 | 2604 / 3034 | 8314 / 8903 | 117 + 507 |

- Task words make the VM 2.7 times faster for one creature and 14.5 times for 16. That is why a rule must not be written in small VM words.
- Numbers that lie in the list behind the call save about 1,400 cycles of a rule with 8 such calls. In `jsr` lists a number costs 16 cycles, so
  this is only of use in the VM.
- The compiled rule for each creature still wins at 1, 4 and 16. A native word for a group pays for its list again in every phase.

## 4. The prototype: spiders

This was a trial and is no longer in the tree: commit 2ff99ca0, `forth/groups` and `player/test/groups.js`. Same start, 600 steps, and after each step every field of every creature, the
order and the random numbers are the same in all ways, also with the throttle on. `player/test/mobs.js 3 1` passes for the trials too. With `far` it
stops at "random numbers before spider": it reads the random numbers when a creature's turn comes, and a waiting spider draws later. Without this one
line (17 of the turns, none in a step with the throttle on) the trials pass 3 runs of `far`; the test itself was not changed. Each cell: mean / worst cycles of the spiders.

| Spiders | today | whole rule per phase | **task words, `jsr` list** | the same list, VM | small group words, `jsr` | the same, VM |
|---|---|---|---|---|---|---|
| 0 | 0 / 1259 | 19 / 1271 | 19 / 1271 | 19 / 1271 | 19 / 1271 | 19 / 1271 |
| 1 jumps | 896 / 2582 | 1315 / 3169 | **1739 / 3769** | 3705 / 6611 | 7532 / 12343 | 22626 / 34166 |
| 4 jump | 3279 / 6907 | 4462 / 8743 | **5063 / 9508** | 7905 / 12350 | 14112 / 19701 | 35935 / 41524 |
| 16 jump | 12050 / 23165 | 15786 / 29993 | **16405 / 31240** | 19247 / 34082 | 28494 / 47714 | 50317 / 69537 |
| 4, half hang | 3803 / 6420 | 5268 / 8270 | **5882 / 9119** | 8724 / 11961 | 15078 / 19198 | 36901 / 41021 |
| 16, half hang | 10524 / 19078 | 14609 / 24713 | **15201 / 25082** | 18043 / 27924 | 26074 / 36614 | 47897 / 58437 |

The whole step is 456 cycles more (mean of the step without spiders).

| | today | whole rule per phase | task words, `jsr` | task words, VM | small, `jsr` | small, VM |
|---|---|---|---|---|---|---|
| Bytes more than today, all banks | 0 | 473 | 876 | 809 | 2037 | 1279 |
| .. of them in bank 15 | 0 | -260 | -260 | -260 | -260 | -260 |
| Source lines, without comments | 16 | 210 | 310 | 310 | 442 | 442 |

The images contain some 30 bytes that only the trial needs. Of the lines, 175 are moving and touching (`spiders.fth`), which all ways share.

Why groups lose: a creature is 650 to 900 cycles of real work, mostly walls and the hero. The list, the place, the distance and what it
touched must be stored and read again in each phase, 230 to 300 cycles for each spider. The one loop saved costs about 30. More spiders do not help,
because the extra cost is per spider.

## 5. Stage 2: whole steps as rules

The caveman, snake, bat, both spiders, the skeleton and its bones are now whole rules: move, decide, touch. A rule is a colon word in
`forth/stitch`; its `CODE` word is one `.fast` line, which compiles it as `FAST:` would (`forth/DIALECT.md`).
Cycles a step: mean / worst, `player/test/mobs.js 3 1`, the same turns before and after; from the frog on `player/test/area-mobs.js 8 1`, alien and yeti with `ice` behind it. Lines are without empty lines and comments.

| | cycles before | after | bytes before | after | lines before: assembly + Forth | after: Forth |
|---|---|---|---|---|---|---|
| Caveman | 944 / 4642 | 946 / 4641 | 337 | 337 | 150 + 0 | 29 |
| Snake | 927 / 1959 | 923 / 1945 | 249 | 255 | 29 + 12 | 17 |
| Bat | 935 / 2251 | 937 / 2255 | 245 | 239 | 11 + 10 | 11 |
| Spider, hangs | 389 / 1157 | 394 / 1163 | 116 | 115 | 31 + 16 for both | 22 for both |
| Spider, jumps | 1209 / 2448 | 1208 / 2447 | 248 | 239 | 14 | |
| Bones | 282 / 1085 | 287 / 1105 | 164 | 179 | 77 + 0 | 21 for both |
| Skeleton | 1053 / 1814 | 1087 / 1835 | 113 | 123 | 52 + 0 | |
| Frog, fire frog | 1215 / 3597 | 1224 / 3598 | 358 for all three | 355 | 158 + 0 | 26 for all three |
| Zombie | 1276 / 3214 | 1287 / 3238 | | | | |
| Alien | 752 / 4520 | 753 / 4525 | 172 | 175 | 77 + 0 | 7, and 8 shared |
| Yeti | 1021 / 5257 | 1062 / 5338 | 613 | 671 | 258 + 0 | 57, 24 of them now shared with the hawkman |
| Man trap | 575 / 5609 | 585 / 5642 | 510 | 371, and 195 in copies of the yeti's words | 235 + 0 | 26, and the same 8 |
| Monkey | 854 / 6971 | 848 / 6843 | 1244 | 1396 | 537 + 0 | 86, and 50 of assembly |
| Hawkman, `8 1 temple olmec` | 1065 / 6370 | 1100 / 6427 | 813 | 887 | 328 + 0 | 42, and 24 shared with the yeti |
| Vampire | 739 / 4434 | 758 / 4491 | 8144 (all of bank 43) | 8186 | 516 + 0 | 78, and 45 of assembly |

The hanging spider is 5 cycles slower (1.3%, with `2 1 far` 1.7%): three bytes less for the question whether something solid is in it. No rule is more than that slower.

Free bytes in bank 15: 143 in the mines' build (before 133), **47 in the game** (37), 17 in the areas' test build (7). Bank 16 is unchanged: 139, 320, 2.

- The task words are the routines that were there, with a name in `world-nes.fth`. No second copy was made. For all: `LOOK-AROUND` (`MLOAD`),
  `MOVES` (`MSTEPS`), `FALLS` (`MFALL`), `STUCK?` (`MCENTRE`), `SQUASHED?` (`MCRUSHED`), `MEETS-BLOCKS` (`MFEET`), `FIND-HERO` (`MDIST`),
  `TOUCH-HERO`, `MMEET`. For the caveman, in bank 16: `MSTAND MLANDS MTURN MSPEED MSLOW MREACH MPAUSE MLOOKOUT MHUMAN MSTUNNED`.
- Counting down a timer and setting state and time are 2 to 4 instructions, so as `FAST:` they are pasted: a call would be slower and hardly shorter.
- The snake does not call `MTURN`: it is not in bank 15, and for one user there a copy would cost bytes and 12 cycles.
- To fit, the compiler learned four things that all rules use: one copy of a way out that is written twice, choosing one of two values by the
  carry, bit 6 by a shift, no branch over a branch.
- `SOLID?` at x+8 and three heights (caveman, hanging spider, `MCRUSHED`) is still there three times. One routine for all would be about 4 bytes (estimate) longer than
  `MCRUSHED`, and that is in bank 17 too, which has 3 bytes free in the areas' test build.

### Yeti king and tomb lord: one rule?

**Yes, one text for both, with the differences as words.** Judged from the source only, nothing was built.

- 156 instructions and labels are the same and in the same order: of 204 of the king (`AKING`, 475 bytes) and 236 of the lord (`ALORD`, 545 bytes).
  In `reference/` stand, walk, turn, attack, the push out of walls, the pictures and the touch are the same too.
- Different, so each has its own word: the attack (ice comes loose / a fly a step, and one lord waits for another); what is left behind; the lord's lava and
  water; the state 98 that magma gives him; pay for a stomp (the lord uses `ASTOMP_CREDIT` and makes bones); lengths of the pictures.
- Different places for the same thing: the king has `AYA`, `AYB` and the number of hits in the high half of `APIC`, the lord a record `AR0 AR1 AR2`. The
  shared text needs names (`REST`, `PICTURE-TIME`) that each file declares. This is the main work.
- They are in different banks (48 and 51), so one text saves about 150 source lines and **no ROM**, unless both move to one bank. Bank 48 has about
  1,700 bytes free, but the lord also needs his flies and searches there. Estimate, same speed. Risk: middle, as the draws must stay in order.

## 6. Task-sized native words

Rule: a word earns its place by three users or by a measured gain. Prefer words that take nothing from the stack and work on the creature
`THIS`. `C` is a byte. Same name and meaning on both consoles; the text is per console.

Users are from the list of repeated code and from reading, not a full count.

| Word | Stack | Does | Users now, what it replaces |
|---|---|---|---|
| `RANDOM16` | `-- u` | next random number | `GB_ROLL`, `TR_ROLL`, `ARMS-SHOOT`, `IG_RANDOM_NEXT` are 4 copies |
| `BELOW` | `C -- C` | random 0 to n-1 | `MROLLN`, 3 copies of `IG_ROLL_REG` |
| `CELL@` | `x y -- C` | kind of one map cell | `FETCH_TILE`, 5 copies |
| `AROUND` | `--` | the 4 by 4 cells round `THIS`, kept until it leaves its cell | `MLOAD` and its copies in 6 creature banks |
| `MOVE` | `--` | speed to place, stops at walls, says which sides it touched | `MMOVE`, `AMOVE`, item and trap movers |
| `FALL` | `C --` | gravity with a limit | `MFALL`, items, hero, bits |
| `TURN-AT-WALL` | `--` | turns round at walls and edges | snake, caveman and other walkers |
| `TICK` | `-- f` | timer one less, true at 0 | nearly every creature, trap and item |
| `BECOME` | `C C --` | state and timer | the same |
| `TO-HERO` | `--` | distance, sides, direction | `MDIST`, `MGHOST` and `MDIRECTION` are 2 copies |
| `HERO-NEAR?` | `C -- f` | less than n away | `MREACHES`, `MWITHIN`, trap triggers |
| `OVERLAP?` | `-- f` | box of `THIS` against the hero | `MOVERLAP`, items, hero box in 4 places |
| `TOUCH-HERO` | `--` | stomp or hurt | `MTOUCH` and copies in creature banks |
| `HITS` | `C --` | blast, whip and shots against the list | `ARMS-NEAREST`, `IG-NEXT-BLAST`, `-WHIP`, `-PICK`: 5 list walks |
| `SPAWN` `REMOVE` | `C --`, `--` | a slot and the order | creatures, items, bits |
| `EACH` | `list rule --` | a loop with `THIS` = each slot | item walks, `THINK-ALL` |
| `MOVE-BITS` | `--` | all particles: speed, gravity, time | the loops of the particle files |
| `SPRITES` | `--` | sprite list from the tables | drawing, menus, title, ending |
| `FILL` `COPY` | `a n C --`, `a b n --` | memory | `FILL` has 4 copies in the generators |
| `UNPACK` | `a b --` | packed level, picture, text | 6 `*_MAP` loaders |
| `STRIP` | `--` | one row or column of the map for the screen | `LOAD_ROW` / `LOAD_ROW2`, `LOAD_COL` / `LOAD_COL2` |
| `VRAM-QUEUE` | `a n --` | for the next blank | all that change the screen |
| `IN-BANK` | `xt C --` | call and back | `IG_FAR`, 3 `*_HOOK`, `WITH-BANK` |
| `*` | `u u -- u` | hardware on the MMC5, a table on the Game Boy | generators, speeds |
| `SOUND` | `C --` | starts a sound | all |

That is 27 words. With the VM's 24 and `CLAMP CABS MIN MAX TOPBIT` and so on it stays under 65. `tasks.fth` shows the size: 7 task words for one
creature take 361 bytes. Repeated runs of 8 or more instructions are 4,342 of the engine's instructions (5.2%).

## 7. Marking words, one compiler

| Written | Becomes | Cycles, by hand = 1 |
|---|---|---|
| `: NAME ;` | list of `jsr`, stack work pasted | 9 with small words; with task words 2 times `FAST:` |
| `: NAME ;` in a file given with `--threaded` | list of addresses | 52 with small words |
| `FAST: NAME ;` | machine code by `forth/stitch` | 1.05 to 1.25 |
| `CODE NAME` | assembly | 1 |

Done: one dialect for all (`forth/DIALECT.md`), checked with random programs. `cross.js` calls `forth/stitch`, so the snake, bat and spider code in
`mobs.fth` is made by the build and no longer pasted in. The ROM is the same byte for byte.

`forth/stitch` cannot replace `cross.js` yet. Of 208 colon words in the game only 12 (299 bytes) could be `FAST:` as they are. About 100 call
assembly words whose stack effect is not declared (`PRIM`), 50 call each other too deep, 31 work out addresses, the rest use `>R` or `UM*`. Order
of work: declare `PRIM` for the task words, then change words to `FAST:` one at a time where they cost time.

## 8. Changing a word between `:` and `FAST:` in the running game

- `node tools/live.js NAME fast FILE.fth WORD` and `slow FILE.fth WORD` compile the same source on the computer and replace the word. `cycles WORD`
  compares, `undo` goes back. Measured: `H_DOWN?` 108 as `:`, 29 as `FAST:`; `H_GROUND?` 98 and 67.
- It works because every caller does `jsr` to one place, and that place gets a jump. A release pays nothing.
- Never: interrupt code (45 words), `MAIN`, words that were pasted into others, words under 3 bytes.
- Room: 8 KB of cartridge ROM in the emulator, no console RAM. **But today a new word must not be longer than the old one**: the way into that
  bank needs 50 to 70 bytes that are always visible, and the dev build has 8 in a row. To do: keep 64 bytes free for one shared gate in
  the dev build. The fixed part is full, so one word has to move into a bank for it.
- To do: in dev builds do not paste `INLINE` and small `FAST:` words into group and task words, but call them, so that they can be replaced too.

## 9. Everything else

Lines now: assembly / Forth. Speed and size are **estimates**, except where a measurement above is named.

| Subsystem | Lines now | Target | Speed | Size | Risk | Order |
|---|---|---|---|---|---|---|
| Shared words of section 6 | in all | native | same | -2 to -4% of code | low | 1 |
| Creatures, with shops' keepers | about 23200 / 515 | `FAST:` rule each, on native `MOVE`, `TOUCH-HERO`, `AROUND` | 1.00 to 1.15 (measured for 5) | same to -10% | middle: exact random order | 2, one kind at a time |
| Items | 9442 / 1013 | `FAST:` rule each, `EACH` for list walks; use and buy in `:` | 1.1 | -10% | middle | 3 |
| Traps | 1485 / 31 | `FAST:` | 1.1 | same | low | 3 |
| Particles | 3571 / 52 | native loop `MOVE-BITS`, `:` to start them | same or better | -20% | low; measure a group first | 4 |
| Hero | 6857 / 338 | states in `FAST:`, box and walls native | 1.15 | same | high: feel | 6 |
| Olmec | 7076 / 438 | `FAST:` for his parts, `:` for the scenes | 1.15 | -10% | middle | 7 |
| Level generators | 6178 / 416 | `:` in `jsr` lists, `FILL`, room copy and edges native | 2 to 3, only between levels | -20% | middle: same levels | 5 |
| Shops, talk | in creatures and items | `:` | not noticed | -20% | low | 5 |
| Menus, title, scores | 1208 / 187 | `:`; address lists where bytes are short | not noticed | -30% | low | 5 |
| Ending | 4010 / 275 | `:` for scenes, native pictures | not noticed | -20% | low | 7 |
| Drawing, sprites | 6652 / 339 | native loops, tables made by the build | same | -5% | high: 9,000 to 12,500 a step now | 8 |
| Scrolling, screen | 1795 / 213 | native | same | same | high | not |
| Sound | 1102 / 109 | native driver, `:` to start | same | same | low | not |

**Stays native:** interrupt code and all that writes to the screen in the blank (4,000 cycles, exact timing); the sound driver (runs in the
interrupt); map look-up, moving with walls, the overlap of boxes, the sprite list and the particle loop (inner loops, where one cycle counts 20
to 200 times a step); random numbers and multiplication (hardware); bank changes.

After every row: the reference tests of that subsystem and the ROM's cycles for a full cave. A rule that is more than 1.15 times today's stays as it is.

## 10. Later: codes of one byte

For code that runs rarely. Counted in the source of the 224 colon words that are in the game: 6,204 words and numbers, 2,381 of them calls. Estimates:

| Form | Bytes |
|---|---|
| `jsr` and pasted stack work, now | 47,000 |
| Addresses, 2 bytes each | 15,500 |
| 1 byte for the VM's 24 words and the 100 most used, 2 for the others and for small numbers | 10,200 |

- It is **slower** than `jsr`, not faster: 12 cycles against at least 45 (estimate) to fetch, look up and jump. It only saves bytes.
- The calls are spread out: the 32 most used words are 760 of 2,381 calls. The gain is in `@ ! C@ C! DUP IF` and numbers, which are pasted now with 8 to
  23 bytes each. Address lists already give 80% of the gain and exist: `--threaded`. Try them on menus, title and shops first.
- Game Boy: `rst` is a call of 1 byte and 4 machine cycles; `call` has 3 bytes and 6. There are 8 places. Candidates: number, `@`, `C@`, `!`, `C!`,
  `IF`, `IN-BANK`, `CELL@`. There is no Game Boy build of the engine yet, only the compiler's tests.
