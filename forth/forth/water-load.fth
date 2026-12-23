HEX
CODE WATER-PALETTE! ( index colorA colorB -- ok )
  lda 5,x
  ora 3,x
  ora 1,x
  bne invalid
  lda 4,x
  cmp #16
  bcs invalid
  and #3
  beq invalid       \ never change the universal background colour
  lda 2,x
  cmp #64
  bcs invalid
  lda 0,x
  cmp #64
  bcs invalid
  sta WATER_COLOR_B
  lda 2,x
  sta WATER_PALETTE+1
  lda 4,x
  sta WATER_PALETTE
  lda #$FF
  sta WATER_COLOR_B+1
  bne result
invalid: lda #0
result: inx
  inx
  inx
  inx
  sta 0,x
  sta 1,x
  rts
END-CODE
: WATER-OFF 0 WATER_PALETTE C! ;

DECIMAL
