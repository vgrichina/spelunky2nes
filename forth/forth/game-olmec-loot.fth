\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
HEX
: OL-GOLD
  7210 C@ IG_COL C! 7211 C@ IG_ROW C!
  L_GOLD OLMEC_GOLD_SIZE C@ + C@ IG_SIDE C! IG-GOLD-BRICK ;
CODE OL_ITEM_EMBEDDED \ stationary item inside the body, including all four adjacent faces
  lda OVXL,x
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  ora OEXTRA,x
  bne ordinary
  lda H_BLOCKCOUNT
  sec
  sbc LOOSE
  cmp #16
  bne ordinary
  jsr ITEM_BOX
  lda LOOSE
  asl a
  asl a
  tay
  ldx #0
axis: lda BOX,x
  sec
  sbc H_BLOCKS,y
  sta TEMP
  lda BOX+1,x
  sbc H_BLOCKS+1,y
  bne ordinary
  lda TEMP
  beq ordinary
  clc
  adc BOXSIZE,x
  bcs ordinary
  cmp #64
  bcs ordinary
  iny
  iny
  inx
  inx
  cpx #4
  bcc axis
  ldx IG_SLOT
  \ Same stationary contact and wall-rest state as IG-OUT and IG-LIFT.
  lda OSTATUS,x
  and #$ED
  ora #$20
  sta OSTATUS,x
  lda #0
  sta IG_CONTACT+1
  lda #7
  sta IG_CONTACT
  sec
  rts
ordinary: ldx IG_SLOT
  clc
  rts
END-CODE
DECIMAL
