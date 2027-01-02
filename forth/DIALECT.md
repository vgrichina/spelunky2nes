# One Forth

The same source runs in the VM, through `tools/cross.js`, and through `forth/stitch` on the NES and the Game Boy, with the same
results. `node forth/stitch/test.js` checks this with random programs.

| Written as | Becomes | Time, by hand = 1 |
|---|---|---|
| `: NAME .. ;` in a file given with `--threaded` | a list of addresses for the VM, as at the prompt | 52 |
| `LIST: NAME .. ;` | the same list for one word, in any file | 52 |
| `: NAME .. ;` | machine code that keeps the stack (`tools/cross.js`) | 9 |
| `: NAME .. ;` in `forth/stitch/*.fth`, taken by a line `.fast NAME file.fth rts` | machine code without a stack | 1.00 to 1.15 |
| `FAST: NAME .. ;` | the same, for a word that stands between others | 1.05 to 1.25, called from other Forth 1.15 |
| `CODE NAME .. END-CODE` | assembly, one text per console | 1 |

### How a rule gets into the game

The creatures' rules are ordinary colon definitions in `forth/stitch`: `skeleton.fth` has `: SKELETON .. ;`. No line there says `FAST:`,
as the same file is also for the Game Boy. The bank's own file takes a rule in with one line in a `CODE` word:

    CODE MSKELETON
      .fast SKELETON skeleton.fth rts
    END-CODE

`tools/cross.js` puts the machine code of `SKELETON` there, with all words it uses pasted in; what follows the file name is the way out,
`rts` or `jmp THERE`. The rule may use `words.fth`, `world-nes.fth` and its own file.

`FAST:` in front of a definition does the same for a word in any other file. The game's files have none yet: the compiler's tests
use it, and `fast NAME` at the live prompt turns a running `:` word into one. "FAST" below means both ways.

## Values

- A cell is 16 bits. True is -1, false is 0. Everything that is not 0 counts as true.
- `C@` gives 0 to 255. `C!` stores the low byte. `@ ! +!` are for cells.
- There are no other words for bytes. The compiler sees by itself where a byte is enough: before `C!`, and where a value cannot
  be more than 255. If a sum must wrap at 256 before it is compared, write `255 AND`.
- `C>S` gives a byte its sign: `SPEED C@ C>S 0<`. A plain `C@` is never negative.
- `AND OR XOR` work on bits. `4 2 AND` is false. So a word whose name ends in `?` gives -1 or 0: end it with `0<>` if it reads bits.
- Numbers: decimal, `HEX`, `DECIMAL`, and `$1F` in any base.

## Words

- Stack: `DUP DROP SWAP OVER ROT NIP 2DUP 2DROP`
- Numbers: `+ - 1+ 1- NEGATE INVERT AND OR XOR MIN MAX = U< 0= 0<> 0< C>S`
- Memory: `@ ! +! -! C@ C!`
- Control: `IF ELSE THEN BEGIN UNTIL WHILE REPEAT EXIT`
- From `stitch/words.fth`: `CLAMP CABS TOPBIT TOP2BITS SIDE YES COLUMN NEAR?`. `INLINE` gives such a word its text per processor;
  only stitch reads it. The colon definition beside it says what the word does.

## Things a creature has

| Declaration | Meaning |
|---|---|
| `BFIELD NAME`, `WFIELD NAME` | a byte or cell of creature number `THIS`. NES: arrays, `NAME` or `NAME_L` and `NAME_H` are constants |
| `RFIELD NAME` | a byte of the creature's record, levels 5 to 16. NES: an array by `AREC`, the number of the record; Game Boy: the same as `BFIELD` |
| `BVAR NAME`, `WVAR NAME` | a byte or cell in memory: the place with that name, or a new one |
| `PAIR NAME LO HI` | two bytes next to each other as a cell |
| `PRIM NAME args-result` | a routine in assembly. `W B`: to P0, P1 ..; `A`: accumulator; `Y`: register Y. Result: `A` or `B` a byte, `T C N` a truth value |
| `CALLED NAME` | FAST does not paste this word, it calls it. A rule with such words must end in `rts` or `jmp` |
| `CALLED? NAME` | the same for a word that leaves one truth value, for a check that several places share: `jsr` and a branch at each. The stack must be empty before it, so write `A? IF B? IF`, not `A? B? AND` |

A `PRIM` that gives a truth value is a question. FAST may skip it when the answer cannot matter, so it must change nothing that
is used after a false answer.

## Only outside FAST

`>R R> R@ FOR NEXT AGAIN * UM* < > EXECUTE ['] S" COMPILE RECURSE`, addresses that are worked out (`@` and `!` must follow a
name), and `MIN MAX CLAMP CABS ..` on values over 255. Each is an error while compiling, not a wrong result.
A `FAST:` word pastes in the words it uses. It may take up to 4 cells from the stack and leave some. It may use the words of `stitch/words.fth`,
`stitch/world-nes.fth`, files named with `FAST-WORDS file`, and FAST words before it in the same file.
A `.fast` line knows the same files: `area-ice.fth` and `area-hawk.fth` name `brothers.fth`, which their two rules share.

A FAST word may use names of other files: one followed by `C@` or `C!` is a byte, by `@ ! +! -!` a cell, else its number counts. Names of
the files above come first. Without creature fields and calls it keeps its values on the data stack, so it needs no page zero.

## What was different before

| | VM and cross.js | stitch | Now |
|---|---|---|---|
| Words for bytes | none | `C+ C- CAND COR CXOR C= CU< CMIN CMAX CNEGATE +C! -C!` | ordinary words; the compiler finds the bytes |
| Both and either | `AND OR` | `&& \|\|` | `AND OR`; the second side is skipped where it cannot matter |
| Truth | -1 | 1, or processor flags | -1 |
| `$1F` | no | yes | yes, also at the prompt |
| Number base | `HEX DECIMAL` | decimal only | both |
| `0<> XOR INVERT C>S` | missing | some | everywhere |
| `BFIELD WFIELD BVAR WVAR PAIR PRIM` | missing, `now.js` rewrote the text | yes | everywhere; `now.js` is gone |
| `INLINE CALLED CALLED?` | missing | yes | accepted; no effect outside stitch |

## Running on from one `CODE` word into the next

It works only if both words are used somewhere (a release build leaves out the others) and nothing needs A in between: the header
before each word is the bytes `05 00`, which the 6502 runs as `ora $00`. A, N and Z change; X, Y, carry and V stay.

Assembler can call a `:` or `LIST:` word with `jsr NAME` or `jmp NAME` if its name has only letters, digits and `_`. X is the data stack pointer there, as in every call of Forth; A and Y do not survive.

In the creature banks a rule keeps unfinished values in `MSX`, `MP` and `MP+1`. The linker leaves out those that the rule itself names, also under
another name (`TI` is `MSX`). It does not see what the routines it calls do with them: a `PRIM` that changes one must say so in its comment.

`n LSHIFT` and `n RSHIFT` shift a cell by 0 to 15 bits. In FAST words the count must be a number in the text; then a byte stays in A, and before `NAME C!`
or `255 AND` only the low byte is worked out. So a cell number is `X @ 4 RSHIFT`; no helper in assembler is needed.
