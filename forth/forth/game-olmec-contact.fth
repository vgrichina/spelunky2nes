\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod, not for sale. Terms in COPYING.txt.
DECIMAL
CODE OL_SCALE_CONTACT \ Far call to the scaler. X is the velocity axis.
  lda ITEM_SIGN
  ldy ITEM_DIVISOR
  jsr ITEM_SCALE
  sta ITEM_VALUE
  sty ITEM_VALUE+1
  rts
END-CODE

CODE OL_CONTACT_PIXELS \ The low bytes consumed by IG_OUT; ITEM_PIXELS keeps X.
  .rep 4
  dex
  .end
  ldy IG_SLOT
  lda OVXL,y
  pha
  lda OVXH,y
  tay
  pla
  jsr ITEM_PIXELS
  sta 2,x
  ldy IG_SLOT
  lda OVYL,y
  pha
  lda OVYH,y
  tay
  pla
  jsr ITEM_PIXELS
  sta 0,x
  rts
END-CODE
