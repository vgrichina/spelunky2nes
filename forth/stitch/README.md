# stitch: one Forth source for the NES and the Game Boy Color

Compiles creature rules for both processors. First user: the snake (`snake.fth`), whose NES code `port.js` writes into
`forth/forth/mobs.fth`. The normal build reads that result, not this folder.

## The dictionary

| Layer | File | What is in it |
|---|---|---|
| 1. Arithmetic and memory, one short assembly text per processor | `words.fth` | `CMIN CMAX CLAMP CABS CNEGATE TOPBIT SIDE YES COLUMN NEAR? +C! -C!` |
| 2. What a creature can ask and do, one file per console | `world-nes.fth`; the Game Boy's `world-gbc.fth` is in that project | `STATUS TIMER FACING ROLL BELOW 1-IN-100? BUMPED? LOOK-DOWN FLOOR-LEFT? FLOOR-RIGHT? WALL-LEFT? WALL-RIGHT? X-SPEED! STAND` |
| 3. The rules, shared | `snake.fth` | `SNAKE` |

Movement, collision and touching the hero stay in assembly on each console.

After changing a rule: `node forth/stitch/port.js --write`, then `sh forth/mobs.sh`, then `node player/test/mobs.js`.
Without `--write`, `port.js` only checks that `mobs.fth` is up to date.

Words are pasted into their callers. The data stack exists only while compiling: each entry is a number, a field or an
unfinished expression, and code is written where the value is used. So `STATE C@ 0= IF` becomes `lda STATE,x` and `bne`.

## Language

- `BFIELD` / `WFIELD name`: a byte or word of the current object. NES: tables indexed by X. Game Boy: one record at HL.
- `BVAR` / `WVAR name`: a byte or word in fast memory (page zero, HRAM).
- `PRIM name WW-B`: a routine in assembly. Arguments go to P0, P1 ..; the result comes back in A.
- Bytes: `C@ C! C+ C- CAND COR CXOR C= CU<`. Words: `@ ! + - AND OR = U<`. Also `C>S 0= 0< && || DUP DROP SWAP OVER`.
- `IF ELSE THEN BEGIN UNTIL WHILE REPEAT EXIT`. `&&` and `||` skip the second test when the first decides.
- Fields and variables have no address at run time: `@` and `!` must directly follow a name.

- `INLINE name arguments-result`: a small word in assembly, pasted in place, with one text per processor. See `words.fth`.

## Compilers compared

- **released**: `tools/cross.js`, which the game uses (NES only). It pastes whole opcodes and keeps the stack (`now.js` runs it).
- **first**: `compile(.., { better: false })`. No stack at run time.
- **improved**: the default. Also turns comparisons round, carries into a high byte with a branch, keeps results in the
  accumulator after THEN, removes dead code, and uses HRAM when the Game Boy runs out of registers.

The creature falls, waits, walks, turns at walls and touches the hero: `walker.fth` in plain Forth, `walker-prims.fth` with the
words of `words.fth`. Cycles are averages over random states (Game Boy: machine cycles), without the wall lookup itself.

| | NES cycles | bytes | to by hand | Game Boy cycles | bytes | to by hand |
|---|---|---|---|---|---|---|
| released | 2239 | 1327 | 11.8x | - | - | - |
| first | 257 | 359 | 1.36x | 192 | 288 | 1.34x |
| improved | 234 | 338 | 1.24x | 183 | 277 | 1.28x |
| first or improved, with prims | 200 | 315 | 1.06x | 162 | 256 | 1.13x |
| by hand | 189 | 306 | 1 | 143 | 218 | 1 |

With the prims both compilers write the same instructions for this creature. "By hand" uses the same `NEAR?` trick.

`node forth/stitch/test.js [steps] [seed]` compares them all with a plain model, checks that every instruction ran (not for the
released compiler), checks sizes with the real assemblers, and tries random programs with both compilers. The cycle counts come
from `sim.js` and `now.js`, not from an emulator.

## Limits

- One trial creature was measured by `test.js`, and the snake in the game: about 936 cycles a step on average, 927 to 929
  by hand without the rule for a snake that is shut in. With that rule the bank is 5 bytes longer than by hand. Other creatures may differ.
- An expression can still need more registers than the Game Boy has, and then stops with an error. The improved compiler met
  none in 4000 random programs, the first one about one in six.
- NES: page crossings are not counted. Everything is pasted, so a large word used twice is there twice.
- The released compiler was given 16-bit cells and fields whose address is worked out each time, its usual way of writing.
