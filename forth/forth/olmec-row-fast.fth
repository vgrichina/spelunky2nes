\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod. Not for sale. Terms: COPYING.txt.
\ Runs in the same ROM bank as the phase planes. PTR and DEST point to
\ those planes. The transfer instructions were set up by BG_RESET_IMPL.
\ A is the first physical address of a run of BG_COLS_LEFT tiles.
CODE BG_FAST_ROW
  sta BG_RUN_START
  lda BG_COUNT
  clc
  adc BG_COLS_LEFT
  cmp #113
  bcc room
  lda #1
  sta BG_ERR
  rts
room: sta BG_COUNT
  lda #3
  sta $5115
  lda $AF00
  sta QADDR
  lda $AF01
  sec
  sbc #$20
  sta QADDR+1
  lda $AF02
  sta TABLEB
  lda $AF03
  sec
  sbc #$20
  sta TABLEB+1
  lda BG_ROW_HI
  ora #$5C
  sta BG_RECORD_HIGH
  lda BG_ROW_HI
  ora #$20
  ldy #1
  sta (TABLEB),y
  ldy #3
  lda #6
  sta (TABLEB),y
  ldy #6
  lda BG_RUN_START
  sta (TABLEB),y
  ldy #8
  lda #6
  sta (TABLEB),y
  lda BG_RUN_START
  clc
  adc BG_COLS_LEFT
  tax
  dex
  ldy BG_COLS_LEFT
  lda lows-1,y
  sta BG_TEMP
  lda highs-1,y
  sta BG_TEMP+1
  jmp (BG_TEMP)
records:
  \ The programs write right to left, with five instruction bytes per tile.
  .rep 9
  ldy #8-I
  lda (DEST),y
  ldy #41-I*5
  sta (QADDR),y
  txa
  ldy #43-I*5
  sta (QADDR),y
  iny
  lda BG_RECORD_HIGH
  sta (QADDR),y
  ldy #8-I
  lda (PTR),y
  ldy #51-I*5
  sta (TABLEB),y
  ldy #53-I*5
  lda #7
  sta (TABLEB),y
  dex
  .end
  ldy BG_COLS_LEFT
  lda lengths-1,y
  clc
  adc QADDR
  sta $AF00
  lda QADDR+1
  adc #$20
  sta $AF01
  lda lengths-1,y
  clc
  adc #10
  adc TABLEB
  sta $AF02
  lda TABLEB+1
  adc #$20
  sta $AF03
  lda #2
  clc
  adc BG_COLS_LEFT
  adc BG_WRITES
  sta BG_WRITES
  lda #$DA
  sta $5115
  rts
lows:
  \ Each unrolled record is 34 bytes. Enter at the first tile of this run.
  .rep 9
  .byte <records+272-I*34
  .end
highs:
  .rep 9
  .byte >records+272-I*34
  .end
lengths:
  .rep 9
  .byte 5+I*5
  .end
END-CODE
