HEX
\ Area data bank descriptor: $C52A sprite base, $C52B page count,
\ $C52C area number, $C52D..$C534 frame PRG banks (unmasked).
\ These loading words can execute in a switched PRG bank: AREA_BYTE
\ alone temporarily maps the data bank and restores the loader bank.
CODE AREA-SELECT ( area -- ok )
  lda 1,x
  bne invalid
  lda 0,x
  cmp #5
  bcs invalid
  tay
  lda banks,y
  sta AREA_CANDIDATE
  ldy #0
  jsr AREA_BYTE
  beq legacy
  cmp #249
  bcs invalid
  pha
  lda AREA_CANDIDATE
  ldy #1
  jsr AREA_BYTE
  beq discard
  cmp #9
  bcs discard
  lda AREA_CANDIDATE
  ldy #2
  jsr AREA_BYTE
  cmp 0,x
  bne discard
  pla
  bne chosen
legacy: lda 0,x
  bne invalid
  lda #32
chosen: sta SPRITE_BASE
  lda #0
  sta SPRITE_BASE+1
  lda AREA_CANDIDATE
  sta DATA_BANK
  ldy 0,x
  lda regions,y
  sta CHR_REGION
  sta SPRITE_WINDOW+1
  lda hud,y
  sta CHR_REGION+1
  sty AREA_NUMBER
  lda #$FF
  bne result
discard: pla
invalid: lda #0
result: sta 0,x
  sta 1,x
  rts
banks: .byte $82 $C8 $C9 $CA $CB
regions: .byte 0 0 1 1 2
hud: .byte 0 0 252 252 252
END-CODE
CODE AREA-FRAME-BANK ( page -- selector )
  lda 1,x
  bne invalid
  lda 0,x
  cmp #8
  bcs invalid
  lda DATA_BANK
  ldy #0
  jsr AREA_BYTE
  beq legacy
  lda DATA_BANK
  ldy #1
  jsr AREA_BYTE
  cmp 0,x
  beq invalid
  bcc invalid
  lda 0,x
  clc
  adc #3
  tay
  lda DATA_BANK
  jsr AREA_BYTE
  bmi invalid
  ora #$80
  bne result
legacy: lda 0,x
  cmp #4
  bcs invalid
  clc
  adc #$85
  bne result
invalid: lda #0
result: sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE

\ All current large maps are 42 cells wide. Set both camera limits from the
\ actual height while loading, without touching the per-step renderer.
: LEVEL-ROWS ( rows -- ok )
  DUP 22 U< IF DROP 0 EXIT THEN
  DUP 38 U< 0= IF DROP 0 EXIT THEN
  2A COLS C! DUP ROWS C!
  10 * DUP CF - MAXY ! F0 - MAXLY !
  1A0 MAXX ! 160 MAXLX ! -1 ;


CODE AREA-WINDOW-ON \ rendering off, after SETUP and AREA-SELECT
  lda #3
  sta $5101
  lda #0
  sta WINDOW_DEFERRED
  sta SPRITE_BASE+1
  ldy SPRITE_BASE
  .rep 5
  sty SPRITE_CHR_NEXT+I
  sty $5120+I
  iny
  .end
  sty SPRITE_FIXED
  sty SPRITE_CHR_NEXT+5
  sty $5125
  iny
  sty SPRITE_CHR_NEXT+6
  sty $5126
  iny
  sty SPRITE_CHR_NEXT+7
  sty $5127
  ldy CHR_REGION+1
  .rep 3
  sty $5128+I
  iny
  .end
  sty $512B
  sty SPRITE_WINDOW
  rts
END-CODE
DECIMAL
