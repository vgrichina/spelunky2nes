\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Bank 89 has a tile plane and a ready-to-write ExRAM plane for each phase.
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
  lda BG_COLS_LEFT
  cmp #9
  bne clipped
  lda BG_COL
  and #31
  cmp #24
  bcs clipped
  ora BG_ROW_LO
  tax
  ldy #0
  \ Full rows inside a nametable have nine consecutive physical addresses.
  .rep 9
  txa
  sta BG_RECORDS+I
  lda (PTR),y
  sta BG_RECORD_TILES+I
  lda (DEST),y
  sta BG_RECORD_ATTRS+I
  inx
  iny
  .end
  sty BG_ROW_COUNT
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
