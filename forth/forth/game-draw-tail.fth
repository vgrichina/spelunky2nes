\ Fixed code shared by game-draw.fth and the still screens in game-levels.fth.
HEX
CODE HIDE_OAM_TAIL \ X is the first unused OAM byte, a multiple of 32; 0 hides all 64 sprites
eight: lda #$F8
  .rep 8
  sta OAM+I*4,x
  .end
  txa
  clc
  adc #$20
  tax
  bne eight
  lda #1
  sta OAMREADY
  ldx XSAVE
  rts
END-CODE
DECIMAL
