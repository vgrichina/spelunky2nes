\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod, not for sale. Terms in COPYING.txt.
DECIMAL
CODE OL_ITEM_BODY \ Y = first record on carry. IG_TMP keeps the normal block count.
  lda H_BLOCKCOUNT
  sec
  sbc LOOSE
  cmp #16
  bne ordinary
  lda LOOSE
  sta IG_TMP
  asl a
  asl a
  tay
  sec
  rts
ordinary: clc
  rts
END-CODE
CODE OL_ITEM_AXIS \ X = body record plus axis, Y = axis. Carry clear on overlap.
  lda IG_Y0,y           \ Last point on the perpendicular axis must reach the body.
  sec
  sbc H_BLOCKS,x
  sta IG_TMP+1
  lda IG_Y0+1,y
  sbc H_BLOCKS+1,x
  bne apart
  lda IG_TMP+1
  sbc BOXSIZE,y
  bcc done
  cmp #63
done: rts
apart: sec
  rts
END-CODE
CODE OL_ITEM_WAY \ IG_WAY: the last 16 records tile one solid 64-by-64 body.
  jsr OL_ITEM_BODY
  bcc done
  tya
  clc
  adc IG_ROW+1
  tax
  lda IG_COL            \ Relative position of the first pixel to test.
  sec
  sbc H_BLOCKS,x
  tay
  lda IG_COL+1
  sbc H_BLOCKS+1,x
  beq at_or_past
  cmp #255
  bne restore
  lda IG_ROW
  bne restore
  tya
  beq restore
  eor #255
  clc
  adc #1
  bne close
at_or_past: tya
  cmp #64
  bcc inside
  ldy IG_ROW
  beq restore
  sbc #63
  bne close
inside: lda #0
close: cmp IG_R
  bcs restore
  pha
  txa
  eor #2
  tax
  lda IG_ROW+1
  eor #2
  tay
  jsr OL_ITEM_AXIS
  bcs miss
  pla
  sta IG_R
  jmp restore
miss: pla
restore: ldx IG_ROW+1
done: rts
END-CODE
CODE OL_ITEM_INSIDE \ IG_INSIDE: carry if any part of the box overlaps the body.
  jsr OL_ITEM_BODY
  bcc done
  tya
  tax
  ldy #0
  jsr OL_ITEM_AXIS
  bcs apart
  inx
  inx
  ldy #2
  jsr OL_ITEM_AXIS
  bcc inside
apart: clc
  rts
inside: sec
done: rts
END-CODE
CODE OL_ITEM_POINT \ IG_MIDDLE: carry if the item's position is inside the body.
  jsr OL_ITEM_BODY
  bcc done
  lda OXL,x
  sec
  sbc H_BLOCKS,y
  sta IG_TMP+1
  lda OXH,x
  sbc H_BLOCKS+1,y
  bne apart
  lda IG_TMP+1
  cmp #64
  bcs apart
  lda OYL,x
  sec
  sbc H_BLOCKS+2,y
  sta IG_TMP+1
  lda OYH,x
  sbc H_BLOCKS+3,y
  bne apart
  lda IG_TMP+1
  cmp #64
  bcs apart
  sec
done: rts
apart: clc
  rts
END-CODE
CODE OL-ENCLOSED? ( -- f ) \ every face and its adjacent pixel lie inside Olmec
  stx XS
  jsr OL_ITEM_BODY
  bcc no
  sty IG_TMP+1
  ldx IG_SLOT
  jsr ITEM_BOX
  ldy IG_TMP+1
  ldx #0
axis: lda BOX,x
  sec
  sbc H_BLOCKS,y
  sta TEMP
  lda BOX+1,x
  sbc H_BLOCKS+1,y
  bne no
  lda TEMP
  beq no
  clc
  adc BOXSIZE,x
  bcs no
  cmp #64
  bcs no
  iny
  iny
  inx
  inx
  cpx #4
  bcc axis
  lda #7
  sta IG_CONTACT
  lda #0
  sta IG_CONTACT+1
  lda #1
  bne result
no: lda #0
result: ldx XS
  dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE OL-ENCLOSED-DONE ( -- ) \ the centre test in IG-LIFT is already known
  stx XS
  ldx IG_SLOT
  lda OVXL,x
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  ora OEXTRA,x
  bne done
  lda OSTATUS,x
  and #237
  ora #32
  sta OSTATUS,x
done: ldx XS
  rts
END-CODE
