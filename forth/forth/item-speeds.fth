\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod, not for sale. Terms in COPYING.txt.
\ The speed of a thing after a touch, in every level. Bank 124, called by IG-SPEEDS of item-wake.fth
DECIMAL
ITEM_VX CONSTANT VX_LO  ITEM_VX 1 + CONSTANT VX_HI
ITEM_VY CONSTANT VY_LO  ITEM_VY 1 + CONSTANT VY_HI
CODE SPEEDS_SCALE \ times A / Y; X = 0: across, 2: down
  sta ITEM_SIGN
  sty ITEM_DIVISOR
  lda ITEM_VX,x
  sta ITEM_VALUE
  lda ITEM_VX+1,x
  sta ITEM_VALUE+1
  lda #$92             \ OL_SCALE_CONTACT
  ldy #$F9
  jsr IG_FAR
  lda ITEM_VALUE
  sta ITEM_VX,x
  lda ITEM_VALUE+1
  sta ITEM_VX+1,x
  rts
END-CODE
CODE X_HALF
  ldx #0
  lda #1
  ldy #2
  jmp SPEEDS_SCALE
END-CODE
CODE X_SLOWS
  ldx #0
  lda #3
  ldy #10
  jmp SPEEDS_SCALE
END-CODE
CODE Y_HALF
  ldx #2
  lda #1
  ldy #2
  jmp SPEEDS_SCALE
END-CODE
CODE Y_FIFTHS
  ldx #2
  lda #4
  ldy #5
  jmp SPEEDS_SCALE
END-CODE
CODE SPEEDS_FALL \ gravity, 8 pixels a step at most
  lda ITEM_VY
  clc
  adc ITEM_GRAVITY
  sta ITEM_VY
  lda ITEM_VY+1
  adc ITEM_GRAVITY+1
  bmi fall
  cmp #8
  bcc fall
  lda #0
  sta ITEM_VY
  lda #8
fall: sta ITEM_VY+1
  rts
END-CODE
CODE TOUCH_SPEEDS
  txa
  pha
  ldx IG_SLOT
  .rep 2
  lda OVXL+I*64,x
  sta ITEM_VX+I
  lda OVYL+I*64,x
  sta ITEM_VY+I
  .end
  .fast TOUCH-SPEEDS speeds.fth jmp out   \ the rule: forth/stitch/speeds.fth
out: ldx IG_SLOT
  .rep 2
  lda ITEM_VX+I
  sta OVXL+I*64,x
  lda ITEM_VY+I
  sta OVYL+I*64,x
  .end
  pla
  tax
  rts
END-CODE
