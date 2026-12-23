\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-rock.fth: the boulder's words on the fixed side, after mobs-call.fth. Its code is in PRG bank 24: mobs-boulder.fth.
\ A new level, after HERO-INIT: BOULDER-OFF. The idol's head: x y BOULDER-MAKE. Every step, after MOBS-STEP: BOULDER-STEP.
\ A blast or an altar: BOULDER-END. It is drawn 28 x 32 about BOULDER (x, y) with the speed at BOULDER 4 + (x, y; 8.8).
\ Its body is the last four of H_BLOCKS: the code that lets push blocks fall, be pushed or be drawn stops BOULDER_ON (0 or 4) before the end.
\ BOULDER_BREAK and BOULDER_DROP hold the addresses of native code: a wall breaks, 7210 = column, 7211 = row; a push block is crushed,
\ 7210 = 4 * its number, and has to leave the list. The game has item-altar.fth in place of this file. Both may use all registers, but keep 00-3B and the bank at C000. They must be set.
HEX
VARIABLE BOULDER_ON
0E BUFFER BOULDER      \ x, y, speed x, y, rolling, moved
BOULDER 0A + CONSTANT BOULDER_BREAK
BOULDER 0C + CONSTANT BOULDER_DROP
CODE BOULDER_CALL \ Y = low byte of the jump at the bank's end
  sty $3A
  lda #$DF
  sta $3B
  ldy #13
in: lda BOULDER,y
  sta $20,y
  dey
  bpl in
  lda $06CE
  pha
  lda #$98
  jsr MOBS_BANK
  jsr go
  pla
  jsr MOBS_BANK
  ldy #9
out: lda $20,y
  sta BOULDER,y
  dey
  bpl out
  rts
go: jmp ($003A)
END-CODE
CODE BOULDER_STEP
  txa
  pha
  ldy #$F7
  jsr BOULDER_CALL
  pla
  tax
  rts
END-CODE
CODE BOULDER_START
  txa
  pha
  ldy #$FA
  jsr BOULDER_CALL
  pla
  tax
  rts
END-CODE
CODE BOULDER_CHANGED \ the hero and the creatures look again
  lda #1
  sta MDIRTY
  sta H_DIRTY
  sta H_NEAR_DIRTY
  sta H_COL_DIRTY
  lda #0
  sta H_WIN_SAFE
  rts
END-CODE
: BOULDER-OFF 0 BOULDER_ON ! ;
: BOULDER-STEP BOULDER_ON @ IF BOULDER_STEP BOULDER 9 + C@ IF BLOCKS-REBUILD THEN THEN ;
: BOULDER-MAKE ( x y -- ) \ one at a time
  BOULDER_ON @ IF 2DROP EXIT THEN
  BOULDER 2 + ! BOULDER ! 4 BOULDER_ON ! BOULDER_START BLOCKS-REBUILD BOULDER_CHANGED ;
: BOULDER-END BOULDER_ON @ IF H_BLOCKCOUNT C@ 4 - H_BLOCKCOUNT C! BOULDER-OFF BLOCKS-REBUILD BOULDER_CHANGED THEN ;
DECIMAL
