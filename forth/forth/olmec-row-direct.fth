\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Bank 89 has a tile plane and a ready-to-write ExRAM plane for each phase.
CODE BG_ROW_VISIBLE
  lda BG_ROW
  sta WROW
  lsr a
  cmp ROWS
  bcs no
  lda WROW
  sec
  sbc RTILE
  cmp #30
  bcs no
  tya
  pha
  ldy WROW
  lda low,y
  sta BG_ROW_LO
  lda high,y
  sta BG_ROW_HI
  pla
  tay
  sec
  rts
no: clc
  rts
\ The room is 55 cells tall. Each table covers four 30-tile rings.
low:
  .rep 4
  .byte 0 32 64 96 128 160 192 224 0 32 64 96 128 160 192 224 0 32 64 96 128 160 192 224 0 32 64 96 128 160
  .end
high:
  .rep 4
  .byte 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 2 2 2 2 2 2 2 2 3 3 3 3 3 3
  .end
END-CODE
CODE BG_ROW_POINTERS
  lda BG_ENTRY
  clc
  adc BG_INDEX
  sta BG_TEMP
  lda BG_ENTRY+1
  adc #0
  sta BG_TEMP+1
  lda BG_TEMP
  clc
  adc BG_TILE_BASE
  sta PTR
  lda BG_TEMP+1
  adc BG_TILE_BASE+1
  sta PTR+1
  lda BG_TEMP
  clc
  adc BG_INDEX_BASE
  sta DEST
  lda BG_TEMP+1
  adc BG_INDEX_BASE+1
  sta DEST+1
  rts
END-CODE
CODE BG_READ_TILE_RECORD \ A streamed column touching an otherwise still body.
  ldx BG_ROW_COUNT
  lda BG_COL
  and #31
  ora BG_ROW_LO
  sta BG_RECORDS,x
  ldy BG_INDEX
  lda (PTR),y
  sta BG_RECORD_TILES,x
  lda (DEST),y
  sta BG_RECORD_ATTRS,x
  inc BG_ROW_COUNT
  rts
END-CODE
CODE BG_READ_PHASE_ROW
  lda BG_COL
  and #31
  tax
  clc
  adc BG_COLS_LEFT
  cmp #33
  bcs clipped
  txa
  ora BG_ROW_LO
  jsr BG_FAST_ROW
  lda #0
  sta BG_ROW_COUNT     \ the contiguous run is already in the programs
  rts
clipped: ldy #0
next: tya
  clc
  adc BG_COL
  and #31
  ora BG_ROW_LO
  sta BG_RECORDS,y
  lda (PTR),y
  sta BG_RECORD_TILES,y
  lda (DEST),y
  sta BG_RECORD_ATTRS,y
  iny
  cpy BG_COLS_LEFT
  bcc next
  sty BG_ROW_COUNT
  rts
END-CODE
