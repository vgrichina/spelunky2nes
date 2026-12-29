# stitch: one Forth source for the NES and the Game Boy Color

A trial compiler, not used by the released game: nothing in the normal build reads this folder.

Words are pasted into their callers. The data stack exists only while compiling: each entry is a number, a field or an
unfinished expression, and code is written where the value is used. So `STATE C@ 0= IF` becomes `lda STATE,x` and `bne`.

## Language

- `BFIELD` / `WFIELD name`: a byte or word of the current object. NES: tables indexed by X. Game Boy: one record at HL.
- `BVAR` / `WVAR name`: a byte or word in fast memory (page zero, HRAM).
- `PRIM name WW-B`: a routine in assembly. Arguments go to P0, P1 ..; the result comes back in A.
- Bytes: `C@ C! C+ C- CAND COR CXOR C= CU<`. Words: `@ ! + - AND OR = U<`. Also `C>S 0= 0< && || DUP DROP SWAP OVER`.
- `IF ELSE THEN BEGIN UNTIL WHILE REPEAT EXIT`. `&&` and `||` skip the second test when the first decides.
- Fields and variables have no address at run time: `@` and `!` must directly follow a name.

## Result

`walker.fth` falls, waits, walks, turns at walls and touches the hero. Cycles are the processor's own (Game Boy: machine
cycles), averaged over random states, with the wall lookup itself not counted.

| | compiled | by hand | time | size |
|---|---|---|---|---|
| NES | 257 cycles, 359 bytes | 198 cycles, 312 bytes | 1.30x | 1.15x |
| Game Boy | 192 cycles, 288 bytes | 145 cycles, 220 bytes | 1.33x | 1.31x |

`node forth/stitch/test.js [steps] [seed]` compares all four with a plain model, checks that every instruction ran, checks
sizes with the real assemblers, and tries random programs. The cycle counts come from `sim.js`, not from an emulator.

## Limits

- Game Boy: only B C D E hold unfinished values. An expression that needs more stops with an error; this happened to
  about one in five of the random programs, which are denser than game code. Spilling to HRAM is the fix.
- NES: page crossings are not counted. Everything is pasted, so a large word used twice is there twice.
- No comparison with the present `tools/cross.js` was measured.
