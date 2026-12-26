\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
HEX
: OL-GOLD
  7210 C@ IG_COL C! 7211 C@ IG_ROW C!
  L_GOLD OLMEC_GOLD_SIZE C@ + C@ IG_SIDE C! IG-GOLD-BRICK ;
CODE OL_GOLD_SUPPORTED \ A stationary gold chunk only uses the floor contact.
  ldx IG_SLOT
  lda OTYPE,x
  cmp #IT_GOLDCHUNK
  bne outside
  lda LOOSE
  asl a
  asl a
  tay
  lda OXL,x
  sec
  sbc H_BLOCKS,y
  sta TEMP
  lda OXH,x
  sbc H_BLOCKS+1,y
  bne outside
  lda TEMP
  cmp #64
  bcs outside
  lda OYL,x
  sec
  sbc H_BLOCKS+2,y
  sta TEMP
  lda OYH,x
  sbc H_BLOCKS+3,y
  bne outside
  lda TEMP
  cmp #64
  bcc support
outside: clc
  rts
  \ Inside the body with a supported lower face is enough to stay put.
support: lda BOX+2
  clc
  adc BOXSIZE+2
  sta IG_Y0
  lda BOX+3
  adc #0
  sta IG_Y0+1
  lda IG_Y0
  sec
  sbc H_BLOCKS+2,y
  sta TEMP
  lda IG_Y0+1
  sbc H_BLOCKS+3,y
  bne terrain
  lda TEMP
  cmp #64
  bcc held
terrain: lda IG_Y0
  ldy IG_Y0+1
  jsr PIXEL_CELL
  sta IG_ROW
  lda BOX
  ldy BOX+1
  jsr PIXEL_CELL
  sta IG_COL
  ldy IG_ROW
  jsr SOLID_AT
  bne held
  lda BOXSIZE
  sec
  sbc #1
  clc
  adc BOX
  pha
  lda BOX+1
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  cmp IG_COL
  beq free
  ldy IG_ROW
  jsr SOLID_AT
  beq free
held: sec
  rts
free: clc
  rts
END-CODE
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
  bne edge
  lda TEMP
  beq edge
  clc
  adc BOXSIZE,x
  bcs edge
  cmp #64
  bcs edge
  iny
  iny
  inx
  inx
  cpx #4
  bcc axis
  jmp held
edge: jsr OL_GOLD_SUPPORTED
  bcc ordinary
held: ldx IG_SLOT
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
