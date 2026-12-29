# Live Forth on the NES

Build once with `sh forth/game.sh --work --dev`. It writes
`build/mines-dev.nes` and its host symbol map. Start as many named sessions as
you need. Each runs until stopped or idle for an hour.

```sh
node tools/live.js start mine
node tools/live.js list
node tools/live.js mine pause
node tools/live.js mine 'level 7 1'
node tools/live.js mine 'HP @ .'
node tools/live.js mine 'pad RIGHT+A 3'
node tools/live.js mine 'shot build/live/mine.png'
```

Forth runs between steps and uses decimal until `HEX`. `resume` runs
continuously. `put 120 119` moves the hero. `peek HP` reads a cell and
`poke HP 8` writes one. `NAME@BANK` selects a PRG bank explicitly.

## Look at a creature

```sh
node tools/live.js mine 'spawn bat 160 160'  # returns a slot, e.g. 63
node tools/live.js mine 'peek OBJ 63'
node tools/live.js mine 'peek OYL 63'
node tools/live.js mine 'watch OYL 63'
node tools/live.js mine 'run 6'
```

A watch stops after the instruction that changed the byte and reports its
word, bank and address. Run again to finish the interrupted step. A watch
armed during continuous play reports its hit with the next command.

## Change jump height and replay

```sh
cat > build/live/spring.fth <<'FORTH'
CODE H_GEAR_SPRING
  lda H_AY+1
  sec
  sbc #1
  sta H_AY+1
  rts
END-CODE
FORTH
node tools/live.js mine 'level 7 1'
node tools/live.js mine 'run 1'
node tools/live.js mine 'give spring'
node tools/live.js mine 'save before-jump'
node tools/live.js mine 'pad A 1'
node tools/live.js mine 'H_VY @ .'
node tools/live.js mine 'load before-jump'
node tools/live.js mine use build/live/spring.fth H_GEAR_SPRING
node tools/live.js mine 'pad A 1'
node tools/live.js mine 'H_VY @ .'
node tools/live.js mine undo
```

`use FILE.fth WORD...` accepts stitched Forth and CODE definitions. Keep their
calling conventions. Use named references for relocatable calls. NMI and IRQ
code, inlined words, and MAIN cannot be replaced. Saves include installed code.

`fast FILE.fth WORD...` and `slow FILE.fth WORD...` compile the same colon
definition as `FAST:` or as `:` and replace the word; compare with `cycles WORD`.
The word must keep its stack effect. In today's dev build the new code must fit
into the place of the old one: there is no room left for the way into the patch
bank. `slow` cannot use words that the release leaves out, such as `0<>`.

## Find a differing step and time a word

```sh
node tools/live.js mine 'level 7 1'
node tools/live.js mine 'save clean'
node tools/live.js mine 'ref 3'
node tools/live.js mine 'load clean'
node tools/live.js mine 'ref'
node tools/live.js mine 'poke HP 8'
node tools/live.js mine 'run 1'
node tools/live.js mine 'cycles CAMERA'
```

`ref` compares hero state, inventory and terrain through level 15 with the
JavaScript replay. It pauses at the first mismatch. `ref off` ends comparison.
`cycles` restores the machine after timing. Forth expressions include prompt
overhead. When finished, run `node tools/live.js stop mine`.
