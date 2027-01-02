\ Geometric regional CHR test; host selects area and sprite group.
HEX
VARIABLE AD_AREA
VARIABLE AD_GO
VARIABLE AD_DONE
VARIABLE AD_RESULT
VARIABLE AD_FLAGS
VARIABLE AD_PAGE
VARIABLE AD_FIRST_BANK
VARIABLE AD_BANK
VARIABLE AD_BAD_PAGE
VARIABLE AD_GROUP
VARIABLE AD_X
VARIABLE AD_FRAME
VARIABLE AD_LAST
CODE AD_COPY ( source dest -- ) \ six pages
  ldy #1
keep: lda PTR,y
  pha
  lda DEST,y
  pha
  dey
  bpl keep
  lda 0,x
  sta DEST
  lda 1,x
  sta DEST+1
  lda 2,x
  sta PTR
  lda 3,x
  sta PTR+1
  ldy #0
  lda #6
page: pha
byte: lda (PTR),y
  sta (DEST),y
  iny
  bne byte
  inc PTR+1
  inc DEST+1
  pla
  sec
  sbc #1
  bne page
restore: pla
  sta DEST,y
  pla
  sta PTR,y
  iny
  cpy #2
  bcc restore
  inx
  inx
  inx
  inx
  rts
END-CODE
LIST: AD_MAP C600 KIND AD_COPY CC00 LOOK AD_COPY ;
CODE AD_DRAW_START
  stx XS
  jsr WINDOW_BEGIN
  lda #0
  sta OAMNEXT
  sta FACING
  sta SPRX+1
  sta SPRY+1
  lda #48
  sta AD_X
  lda #72
  sta SPRY
  lda AD_BANK
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE
CODE AD_DRAW_FRAME
  lda AD_X
  sta SPRX
  lda AD_FRAME
  jsr WINDOW_DRAW_FRAME
  ldx XS
  rts
END-CODE
CODE AD_DRAW_END
  ldx OAMNEXT
  jsr HIDE_REMAINDER
  jsr SELECT_DATA
  lda #1
  sta OAMREADY
  ldx XS
  rts
END-CODE
LIST: AD_DRAW
  AD_DRAW_START
  AD_GROUP C@ IF 4 6 ELSE 0 4 THEN AD_LAST C! AD_FRAME C!
  BEGIN
    AD_DRAW_FRAME
    AD_FRAME C@ 1+ AD_FRAME C!
    AD_X C@ 20 + AD_X C!
    AD_FRAME C@ AD_LAST C@ U< 0=
  UNTIL
  AD_DRAW_END ;
: AD-WAIT BEGIN READY C@ 0= UNTIL ;
LIST: AD-LOAD
  0 LOADMASK ! 1 LOADING ! WAIT-TICK WAIT-TICK
  AD_AREA @ AREA-SELECT DUP AD_RESULT !
  IF
    22 LEVEL-ROWS DROP
    DATA_BANK C@ LEVEL-BANK
    C550 C@ AD_FLAGS !
    AD_MAP SETUP AREA-WINDOW-ON
    0 AREA-FRAME-BANK AD_FIRST_BANK !
    AD_PAGE @ AREA-FRAME-BANK AD_BANK !
    8 AREA-FRAME-BANK AD_BAD_PAGE !
    TEST_HUD INIT_SCREEN
  ELSE DATA_BANK C@ LEVEL-BANK
  THEN
  0 LOADING ! AD-WAIT ;
: MAIN
  COLD 82 LEVEL-BANK HOME 1 LOADING ! NMI-ON
  BEGIN
    AD_GO @ IF
      AD_GO @ 1 = IF AD-LOAD ELSE AD_DRAW 1 READY C! AD-WAIT THEN
      0 AD_GO ! 1 AD_DONE +!
    THEN
  AGAIN ;
DECIMAL
