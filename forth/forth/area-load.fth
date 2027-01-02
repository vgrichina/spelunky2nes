HEX
\ Area data bank descriptor: $C52A sprite base, $C52B page count,
\ $C52C area number, $C52D..$C534 frame PRG banks (unmasked).
\ These loading words can execute in a switched PRG bank: AREA_BYTE
\ alone temporarily maps the data bank and restores the loader bank.
CODE AREA-DESCRIPTOR ( bank offset -- byte )
  ldy 0,x
  lda 2,x
  jsr AREA_BYTE
  inx
  inx
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE AREA-COMMIT ( area sprite-base -- ok )
  lda 0,x
  sta SPRITE_BASE
  lda #0
  sta SPRITE_BASE+1
  lda AREA_CANDIDATE
  sta DATA_BANK
  ldy 2,x
  lda regions,y
  sta CHR_REGION
  sta SPRITE_WINDOW+1
  lda hud,y
  sta CHR_REGION+1
  sty AREA_NUMBER
  inx
  inx
  lda #$FF
  sta 0,x
  sta 1,x
  rts
regions: .byte 0 0 1 1 2
hud: .byte 0 0 252 252 252
END-CODE
LIST: AREA-SELECT ( area -- ok )
  DUP 5 U< 0= IF DROP 0 EXIT THEN
  DUP IF DUP C7 + ELSE 82 THEN
  DUP AREA_CANDIDATE C! 0 AREA-DESCRIPTOR
  DUP 0= IF
    DROP DUP IF DROP 0 EXIT THEN 20
  ELSE
    DUP F9 U< 0= IF 2DROP 0 EXIT THEN
    AREA_CANDIDATE C@ 1 AREA-DESCRIPTOR
    DUP 0= SWAP 9 U< 0= OR IF 2DROP 0 EXIT THEN
    OVER AREA_CANDIDATE C@ 2 AREA-DESCRIPTOR
    = 0= IF 2DROP 0 EXIT THEN
  THEN
  AREA-COMMIT ;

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
LIST: LEVEL-ROWS ( rows -- ok )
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
