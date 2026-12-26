\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
HEX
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
  jsr OLMEC_JEWEL
  jsr OLMEC_THROWN
  pla
  jmp RAM_ALIAS
END-CODE
DECIMAL
