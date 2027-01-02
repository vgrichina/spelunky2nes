\ PREPARE_DIRTY of the game: the engine's, which also puts a thing at rest into the picture as a tile and
\ gives the ground under it back. Levels with light use the engine's own, in the light bank.
  stx XS
  lda #0
  sta QREADY
  lda QCOUNT
  bne work
  lda REST_RASTER
  cmp #2
  beq work
  jmp done
work:
  lda #4
  sta ROWLEFT
  lda STAGE_DIRTY
  bne twocells
  lda PEND
  and #$0A
  beq restore
twocells: lda #2
  sta ROWLEFT
restore: lda REST_RASTER
  cmp #2
  beq departing
  cmp #1
  bne ordinary
  \ $68CB belongs to the temple's trap table outside an active mine overlay.
  lda #0
  sta REST_CACHE_WARM
ordinary:
  jmp cell
departing:
  lda #0
  sta REST_RASTER
  lda REST_LOOK_PTR
  sta PTR
  lda REST_LOOK_PTR+1
  sta PTR+1
  ldy #0
  lda (PTR),y
  cmp REST_UNDER+16
  bne fresh
  lda REST_CACHE_WARM
  bne cached
  lda REST_UNDER+0
  sta DIRTY+0
  lda REST_UNDER+1
  sta DIRTY+1
  lda REST_UNDER+2
  sta DIRTY+2
  lda REST_UNDER+3
  sta DIRTY+3
  lda REST_UNDER+4
  sta DIRTY+4
  lda REST_UNDER+5
  sta DIRTY+5
  lda REST_UNDER+6
  sta DIRTY+6
  lda REST_UNDER+7
  sta DIRTY+7
  lda REST_UNDER+8
  sta DIRTY+8
  lda REST_UNDER+9
  sta DIRTY+9
  lda REST_UNDER+10
  sta DIRTY+10
  lda REST_UNDER+11
  sta DIRTY+11
  lda REST_UNDER+12
  sta DIRTY+12
  lda REST_UNDER+13
  sta DIRTY+13
  lda REST_UNDER+14
  sta DIRTY+14
  lda REST_UNDER+15
  sta DIRTY+15
cached: lda #16
  sta QREADY
  jmp next
fresh:
  lda REST_TILE_COL
  sta QX
  lda REST_TILE_ROW
  and #$FE
  sta QY
  jmp first
cell: ldy QHEAD
  lda QUEUE,y
  asl a
  sta QX
  iny
  lda QUEUE,y
  asl a
  sta QY
  iny
  tya
  and #63
  sta QHEAD
  dec QCOUNT
first: lda #0
  sta QINDEX
loop: lda QINDEX
  and #1
  clc
  adc QX
  sta WCOL
  sec
  sbc CTILE
  beq skip
  cmp #33
  bcs skip
  lda QINDEX
  lsr a
  clc
  adc QY
  sta WROW
  sec
  sbc RTILE
  cmp #30
  bcs skip
  jsr FETCH_TILE
  ldx QREADY
  lda WROW
  jsr MOD30
  pha
  lsr a
  lsr a
  lsr a
  sta DIRTY,x
  pla
  asl a
  asl a
  asl a
  asl a
  asl a
  sta TEMP
  lda WCOL
  and #31
  ora TEMP
  sta DIRTY+1,x
  lda TILE
  sta DIRTY+2,x
  lda EXBYTE
  sta DIRTY+3,x
  lda REST_RASTER
  cmp #1
  bne ground
  lda WROW
  ora #1
  cmp REST_TILE_ROW
  bne ground
  lda WCOL
  and #$FE
  cmp REST_TILE_COL
  bne ground
  lda REST_TILE_READY
  bne paint
  lda QINDEX
  asl a
  asl a
  tay
  lda DIRTY,x
  sta REST_UNDER,y
  lda DIRTY+1,x
  sta REST_UNDER+1,y
  lda DIRTY+2,x
  sta REST_UNDER+2,y
  lda DIRTY+3,x
  sta REST_UNDER+3,y
  lda QINDEX
  cmp #3
  bne paint
  lda #1
  sta REST_TILE_READY
paint: ldy QINDEX
  lda REST_TILE_IDS,y
  sta DIRTY+2,x
  lda REST_TILE_ATTR
  sta DIRTY+3,x
ground: inx
  inx
  inx
  inx
  stx QREADY
skip: inc QINDEX
  lda QINDEX
  cmp #4
  beq next
  jmp loop
next: dec ROWLEFT
  beq done
  lda QCOUNT
  bne more
  jmp done
more: jmp cell
done: ldx XS
  rts
