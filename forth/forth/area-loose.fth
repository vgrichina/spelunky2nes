\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-loose.fth: only in the game, just before the creatures' turn. Needs IG_FAR, the hero's names and the falling blocks of bank 125.
DECIMAL
39 CONSTANT K_ICE
HEX
CODE ICE-LOOSE \ the ice that a yell has loosened becomes blocks: bank 125's door $DFFD does it for H_C, H_R, carry set. While the queue of changed cells is full
\ a cell waits; with 32 blocks, beside the idol's boulder or if it is no ice any more it is taken off the list: loosen() of reference/area-ice.js
  lda $7F46            \ ALOOSEN of area-king.fth
  beq none
  txa
  pha
  ldx #0
each: cpx $7F46       \ in the order of the yell: the first ones get the last free blocks
  bcs done
  lda $7F47,x
  sta H_C
  lda $7F4B,x
  sta H_R
  lda $7FFF            \ BL_ON
  bne out
  lda H_BLOCKCOUNT
  cmp #32
  bcs out
  lda #$FD
  ldy #$FC
  jsr IG_FAR
  bcs made
  jsr ice
  bne out
  inx                  \ it is still ice: next step again
  bne each
made: lda #1
  sta $70D9            \ MDIRTY
out: txa               \ the later ones move down
  tay
down: lda $7F48,y
  sta $7F47,y
  lda $7F4C,y
  sta $7F4B,y
  iny
  cpy $7F46
  bcc down
  dec $7F46
  jmp each
done: pla
  tax
none: rts
ice: lda #0            \ KIND + 42 * row + column: zero set if K_ICE
  sta $11
  lda H_R
  asl a
  asl a
  adc H_R              \ 5 * row, at most 190
  asl a
  rol $11
  asl a
  rol $11              \ 20 *
  adc H_R
  bcc i1
  inc $11
  clc
i1: asl a
  rol $11              \ 42 *
  adc H_C
  sta $10
  lda $11
  adc #>KIND
  sta $11
  ldy #0
  lda ($10),y
  cmp #K_ICE
  rts
END-CODE
DECIMAL
