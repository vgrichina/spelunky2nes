\ Swap selected 8x16 pieces of the king and the yetis sharing his lower band.
  ldy #0
find:
  cpy KING_GROUPS_USED
  bcs exit
  lda KING_GROUPS,y
  bmi king
  iny
  bne find
king:
  asl a
  asl a
  tax
  lda OAM+12,x
  sta KING_WAIST
  ldy #0
  sty GPX
groups:
  lda KING_GROUPS,y
  bmi king_part
  asl a
  asl a
  sta TEMP
  tax
  lda OAM,x
  sec
  sbc KING_WAIST
  clc
  adc #15
  cmp #31
  bcs next
  ldx GPX
  lda TEMP
  bcc save
king_part:
  ldx GPX
  stx GI
  asl a
  asl a
save:
  sta KING_ITEMS,x
  inx
  stx GPX
next:
  iny
  cpy KING_GROUPS_USED
  bcc groups
  ldx GPX
  cpx #3
  bcc exit
  lda H_TIME
  lsr a
  lda GI
  rol a
  clc
  adc order_base-1,x
  tax
  lda order_lo,x
  sta PTR
  lda order_hi,x
  sta PTR+1
  ldy #0
pair:
  lda (PTR),y
  bmi exit
  jsr offset
  sta TEMP
  iny
  lda (PTR),y
  jsr offset
  tax
  iny
  sty KING_TEMP
  ldy TEMP
  .rep 4
    lda OAM+I,x
    pha
    lda OAM+I,y
    sta OAM+I,x
    pla
    sta OAM+I,y
  .end
  ldy KING_TEMP
  bne pair
exit:
  rts
offset:
  pha
  and #7
  tax
  pla
  lsr a
  and #28
  clc
  adc KING_ITEMS,x
  rts

ORDER_TABLES
