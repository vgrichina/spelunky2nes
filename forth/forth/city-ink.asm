\ City Bank. The NMI calls it while XOC_INK is not zero, just before the OAM DMA
\ that takes the matching list. X holds the interrupted bank. The authored sprite
\ row is restored for any list that does not borrow it, including on leaving view
\ of the carving.
  lda XOC_INK
  and #1
  beq restore
  lda #$80
  cmp XOC_INK
  sta XOC_INK
  bcc done              \ both bits were set; the PPU already has our inks
  lda #XOC_GLINT
  pha
  lda #XOC_BLUE
  bne publish
restore:
  sta XOC_INK
  lda #XOC_ORIGINAL_GLINT
  pha
  lda #XOC_ORIGINAL_BLUE
publish:
  pha
  lda #$3F
  sta $2006
  lda #$16
  sta $2006
  pla
  sta $2007
  pla
  sta $2007
  lda #$3F
  sta $2006
  lda #0
  sta $2006
  sta $2006
  sta $2006
done: rts
