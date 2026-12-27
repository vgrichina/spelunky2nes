\ Bank-local quadrant decoder for the City and Ice Caves, copied to the dark-level work bank.
\ Both entry points preserve X and the LOOK in Y.
  jmp stream
  jmp relight

\ The scroll renderer needs the tile and the full ExRAM byte.
stream:
  sty QTMP
  tya
  sec
  sbc CITY_FIRST
  cmp #30
  bcs wall
  asl a
  asl a
  sta TILE
  lda WROW
  and #1
  asl a
  ora TILE
  sta TILE
  lda WCOL
  and #1
  ora TILE
  tay
  lda CITY_ATTR,y
  sta EXBYTE
  lda CITY_TILES,y
  ldy QTMP
  rts
wall:
  lda WCOL
  and #7
  sta TILE
  lda WROW
  and #7
  asl a
  asl a
  asl a
  ora TILE
  tay
  lda $DD40,y
  sta EXBYTE
  lda $DD00,y
  ldy QTMP
  rts

\ Light restores the tile only; the strip renderer already wrote ExRAM.
relight:
  and #7
  sta L_TEST_X
  tya
  sec
  sbc CITY_FIRST
  cmp #30
  bcs relief
  asl a
  asl a
  tay
  lda L_TEST_X
  and #1
  sta L_TEST_X
  lda L_Y
  and #1
  asl a
  ora L_TEST_X
  sta L_TEST_X
  tya
  ora L_TEST_X
  tay
  lda CITY_TILES,y
  ldy L_TEST_Y
  rts
relief:
  lda L_Y
  and #7
  asl a
  asl a
  asl a
  ora L_TEST_X
  tay
  lda $DD00,y
  ldy L_TEST_Y
  rts
