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
LIST: AREA-COMMIT ( area sprite-base -- ok )
  SPRITE_BASE !  AREA_CANDIDATE C@ DATA_BANK C!
  DUP 2 U< IF 0 ELSE DUP 4 U< IF 1 ELSE 2 THEN THEN
  DUP CHR_REGION C!  SPRITE_WINDOW 1+ C!
  DUP 2 U< IF 0 ELSE FC THEN CHR_REGION 1+ C!
  AREA_NUMBER C!  -1 ;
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

LIST: AREA-FRAME-BANK ( page -- selector )
  DUP 8 U< 0= IF DROP 0 EXIT THEN
  DATA_BANK C@ 0 AREA-DESCRIPTOR 0= IF
    DUP 4 U< IF 85 + ELSE DROP 0 THEN EXIT
  THEN
  DUP DATA_BANK C@ 1 AREA-DESCRIPTOR U< 0= IF DROP 0 EXIT THEN
  3 + DATA_BANK C@ SWAP AREA-DESCRIPTOR
  DUP 80 U< IF 80 OR ELSE DROP 0 THEN ;

\ All current large maps are 42 cells wide. Set both camera limits from the
\ actual height while loading, without touching the per-step renderer.
LIST: LEVEL-ROWS ( rows -- ok )
  DUP 22 U< IF DROP 0 EXIT THEN
  DUP 38 U< 0= IF DROP 0 EXIT THEN
  2A COLS C! DUP ROWS C! DUP MOTION_ROWS C!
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
