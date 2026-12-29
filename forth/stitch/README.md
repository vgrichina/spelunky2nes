# stitch: one Forth source for the NES and the Game Boy Color

Compiles creature rules for both processors: the snake, the bat, and the spider that hangs and jumps. `port.js` writes their NES
code into `forth/forth/mobs.fth`. The normal build reads that result, not this folder.

## The dictionary

| Layer | File | What is in it |
|---|---|---|
| 1. Arithmetic and memory, one short assembly text per processor | `words.fth` | `CMIN CMAX CLAMP CABS CNEGATE TOPBIT SIDE YES COLUMN NEAR? TOP2BITS +C! -C!` |
| 2. What a creature can ask and do, one file per console | `world-nes.fth`; the Game Boy's `world-gbc.fth` is in that project | `STATUS TIMER FACING ROLL BELOW 1-IN-100? BUMPED? LOOK-DOWN FLOOR-LEFT? FLOOR-RIGHT? WALL-LEFT? WALL-RIGHT? X-SPEED! STAND`; for bat and spiders `Y-SPEED! CEILING? ON-FLOOR? HERO-WITHIN? HERO-NEAR? FLY-TO-HERO BECOMES` and more |
| 3. The rules, shared | `snake.fth bat.fth spider.fth` | `SNAKE BAT SPIDER-HANGS SPIDER` |

Movement, collision, distances, the way to the hero and touching him stay in assembly on each console: the rules decide, the
routines measure and act.

After changing a rule: `node forth/stitch/port.js --write`, then `sh forth/mobs.sh`, then `node player/test/mobs.js`.
Without `--write`, `port.js` only checks that `mobs.fth` is up to date.

Words are pasted into their callers. The data stack exists only while compiling: each entry is a number, a field or an
unfinished expression, and code is written where the value is used. So `STATE C@ 0= IF` becomes `lda STATE,x` and `bne`.

## Language

- `BFIELD` / `WFIELD name`: a byte or word of the current object. NES: tables indexed by X. Game Boy: one record at HL.
- `BVAR` / `WVAR name`: a byte or word in fast memory (page zero, HRAM).
- `PRIM name WW-B`: a routine in assembly. `W` and `B` arguments go to P0, P1 .., `A` to the accumulator, `Y` (NES
  only) to the register Y; the result comes back in A. The result `T C N` is an answer as a flag instead: true when A is not 0
  (its last instruction set the flags), when the carry is set, or when it is clear. Such a routine is called where the answer is
  tested, and not at all when `&&` or `||` has decided before.
- `CALLED name`: that word is not pasted but called, for one that is used twice. The stack must be empty at the call.
- `PAIR name LO HI`: two byte fields or variables that lie apart, as one word.
- Bytes: `C@ C! C+ C- CAND COR CXOR C= CU<`. Words: `@ ! + - AND OR = U<`. Also `C>S 0= 0< && || DUP DROP SWAP OVER`.
- `IF ELSE THEN BEGIN UNTIL WHILE REPEAT EXIT`. `&&` and `||` skip the second test when the first decides.
- Fields and variables have no address at run time: `@` and `!` must directly follow a name.

- `INLINE name arguments-result`: a small word in assembly, pasted in place, with one text per processor. See `words.fth`.

## Compilers compared

- **released**: `tools/cross.js`, which the game uses (NES only). It pastes whole opcodes and keeps the stack (`now.js` runs it).
- **first**: `compile(.., { better: false })`. No stack at run time.
- **improved**: the default. Also turns comparisons round, carries into a high byte with a branch, keeps results in the
  accumulator after THEN, removes dead code, joins ways that end alike, makes the last call a jump, and uses HRAM when the Game Boy runs out of registers.

The creature falls, waits, walks, turns at walls and touches the hero: `walker.fth` in plain Forth, `walker-prims.fth` with the
words of `words.fth`. Cycles are averages over random states (Game Boy: machine cycles), without the wall lookup itself.

| | NES cycles | bytes | to by hand | Game Boy cycles | bytes | to by hand |
|---|---|---|---|---|---|---|
| released | 2239 | 1327 | 11.8x | - | - | - |
| first | 257 | 359 | 1.36x | 192 | 288 | 1.34x |
| improved | 234 | 335 | 1.24x | 183 | 277 | 1.28x |
| improved, with prims | 199 | 314 | 1.05x | 162 | 256 | 1.13x |
| by hand | 189 | 306 | 1 | 143 | 218 | 1 |

"By hand" uses the same `NEAR?` trick.

`node forth/stitch/test.js [steps] [seed]` compares them all with a plain model, checks that every instruction ran (not for the
released compiler), checks sizes with the real assemblers, and tries random programs with both compilers. The cycle counts come
from `sim.js` and `now.js`, not from an emulator.

## Limits

- Measured in the game by `player/test/mobs.js`, 90 runs, cycles a step, by hand and shared: bat 838 and 866, spider 1280 and 1296,
  hanging spider 452 and 452, the longest step at most 1.1% longer. Bank 15 is 5 bytes shorter than with bat and spiders by hand.
- An expression can still need more registers than the Game Boy has, and then stops with an error. The improved compiler met
  none in 4000 random programs, the first one about one in six.
- NES: page crossings are not counted. Everything is pasted, so a large word used twice is there twice.
- The released compiler was given 16-bit cells and fields whose address is worked out each time, its usual way of writing.
