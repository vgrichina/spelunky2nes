# stitch: one Forth source for the NES and the Game Boy Color

Compiles creature rules for both processors: the snake, the bat, the spider that hangs and jumps, the caveman, the skeleton, frog and zombie. `tools/cross.js`
calls it while building, for a line `.fast WORD file.fth rts` in a CODE word, as in `forth/forth/mobs.fth`, and for words that start
with `FAST:`, see `forth/DIALECT.md`. No generated code is kept.

## The dictionary

| Layer | File | What is in it |
|---|---|---|
| 1. Arithmetic and memory, one short assembly text per processor | `words.fth` | `MIN MAX CLAMP CABS TOPBIT SIDE YES COLUMN NEAR? TOP2BITS +! -!`, each with its meaning in plain Forth |
| 2. What a creature can ask and do, one file per console | `world-nes.fth`; the Game Boy's `world-gbc.fth` is in that project | `STATUS TIMER FACING ROLL BELOW 1-IN-100? BUMPED? LOOK-DOWN FLOOR-LEFT? FLOOR-RIGHT? WALL-LEFT? WALL-RIGHT? X-SPEED! STAND`; whole tasks `LOOK-AROUND MOVES FALLS STUCK? SQUASHED? MEETS-BLOCKS FIND-HERO TOUCH-HERO`; for bat and spiders `Y-SPEED! CEILING? ON-FLOOR? HERO-WITHIN? HERO-NEAR? FLY-TO-HERO BECOMES` and more |
| 3. The rules, shared | `snake.fth bat.fth spider.fth caveman.fth skeleton.fth hopper.fth alien.fth yeti.fth mantrap.fth monkey.fth hawkman.fth vampire.fth`, and `brothers.fth` for yeti, hawkman and vampire | `SNAKE BAT SPIDER-HANGS SPIDER CAVEMAN BONES SKELETON HOPPER ALIEN YETI MAN-TRAP MONKEY MONKEY-TOUCH HAWKMAN VAMPIRE VAMPIRE-TOUCH`, each a whole step |

Movement, collision, distances, the way to the hero and touching him stay in assembly on each console: the rules decide, the
routines measure and act.

After changing a rule: `sh forth/mobs.sh`, then `node player/test/mobs.js`.

Words are pasted into their callers. The data stack exists only while compiling: each entry is a number, a field or an
unfinished expression, and code is written where the value is used. So `STATE C@ 0= IF` becomes `lda STATE,x` and `bne`.

## Language

The same Forth as everywhere, on one page: `forth/DIALECT.md`.

## Compilers compared

- **in the VM**: the word as a list of addresses, run by the VM at F000 (NES only).
- **cross.js**: `tools/cross.js`, an ordinary colon word of the game. It pastes whole opcodes and keeps the stack. `vm.js` runs both.
- **first**: `compile(.., { better: false })`. No stack at run time.
- **improved**: the default. Also turns comparisons round, carries into a high byte with a branch, keeps results in the
  accumulator after THEN, removes dead code, joins ways that end alike, makes the last call a jump, and uses HRAM when the Game Boy runs out of registers.

The creature falls, waits, walks, turns at walls and touches the hero: `walker.fth` in plain Forth, `walker-prims.fth` with the
words of `words.fth`. Cycles are averages over random states (Game Boy: machine cycles), without the wall lookup itself.

| | NES cycles | bytes | to by hand | Game Boy cycles | bytes | to by hand |
|---|---|---|---|---|---|---|
| in the VM | 9862 | - | 52x | - | - | - |
| cross.js | 1753 | - | 9.3x | - | - | - |
| first | 254 | 359 | 1.36x | 191 | 288 | 1.34x |
| improved | 231 | 335 | 1.23x | 181 | 277 | 1.27x |
| improved, with prims | 197 | 314 | 1.05x | 160 | 256 | 1.13x |
| by hand | 188 | 306 | 1 | 142 | 218 | 1 |

"By hand" uses the same `NEAR?` trick.

`node forth/stitch/test.js [steps] [seed]` compares them all with a plain model, checks that every instruction ran, checks sizes
with the real assemblers, and runs random programs in all of them: in the VM, through cross.js, and through stitch for both
processors. The results must be equal. Cycles of the first two come from the emulator, the others from `sim.js`.

## Limits

- Measured in the game by `player/test/mobs.js`, 90 runs, cycles a step, by hand and shared: bat 838 and 866, spider 1280 and 1296,
  hanging spider 452 and 452, the longest step at most 1.1% longer. Bank 15 is 5 bytes shorter than with bat and spiders by hand.
- An expression can still need more registers than the Game Boy has, and then stops with an error. The improved compiler met
  none in 4000 random programs, the first one about one in six.
- NES: page crossings are not counted. Everything is pasted, so a large word used twice is there twice.
