\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
HEX
5FD CONSTANT OLMEC_KNEEL_FRAME
5FE CONSTANT OLMEC_KNEEL_CLOCK
5FF CONSTANT OLMEC_KNEEL_SLOT
CODE OLMEC_KNEELS
  sta OLMEC_KNEEL_FRAME
  .fast DRAW-WORSHIPPERS r3-olmec-kneel.fth lda OLMEC_SPRITE_FULL
  lsr a
  rts
worship_art:
  lda #L_WORSHIP_PAGE
  jmp RAM_ALIAS
choose_worshipper:
  tax
  rts
show_worshipper:
  jsr L_PUT_SLOT
  lda #0
  rol a
  sta OLMEC_SPRITE_FULL
  rts
END-CODE
CODE OLMEC_SPRITES
  lda MAPPER_BANK
  pha
  ldy #7
  jsr OLMEC_IN_TALL
  beq unchanged
  lda #1
  sta BG_FORCE
unchanged:
  lda #L_SPRITE_PAGE
  jsr RAM_ALIAS
  lda $7215
  pha
  jsr OLMEC_JEWEL
  jsr OLMEC_THROWN
  pla
  bcs full
  bpl full
  jsr OLMEC_KNEELS
full:
  pla
  jmp RAM_ALIAS
END-CODE
DECIMAL
