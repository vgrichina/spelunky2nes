\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ These class 3 pieces follow the actors and effects, with the hill taking
\ turns when the scanline is full. The jetpack keeps its green sprite ink.
  ldy #0
  lda EN_SCENE
  cmp #1
  beq offers
  lda H_GEAR_LO
  and #HG_JET
  bne out
  ldy #32
offers:
  ldx EN_OI
  cpx #$E0
  bcs out
  sty EN_K
  lda TICKS
  and #7
  asl a
  asl a
  ora EN_K
  tay
  lda #8
  sta EN_M
copy:
  .rep 4
  lda EN_FIXUP_OAM,y
  sta OAM,x
  inx
  iny
  .end
  tya
  and #31
  ora EN_K
  tay
  dec EN_M
  bne copy
  stx EN_OI
out:
  rts
