\ Ordered sprite-window test: host-supplied frame numbers and positions.
HEX
VARIABLE WD_GO
VARIABLE WD_RELEASE
VARIABLE WD_STAGED
VARIABLE WD_DONE
VARIABLE WD_COUNT
VARIABLE WD_RESERVE
VARIABLE WD_INDEX
VARIABLE WD_POS
38 BUFFER WD_LIST \ eight records: mapper bank, frame, x/y words, facing
8 BUFFER WD_ACCEPT

CODE WD_MAP
  ldy #0
loop:
  .rep 6
  lda $C600+I*256,y
  sta KIND+I*256,y
  lda $CC00+I*256,y
  sta LOOK+I*256,y
  .end
  iny
  bne loop
  rts
END-CODE
CODE WD_DRAW
  stx XS
  jsr WINDOW_BEGIN
  lda WD_RESERVE
  jsr WINDOW_RESERVE
  lda #0
  sta OAMNEXT
  sta WD_INDEX
  sta WD_POS
  .rep 8
  sta WD_ACCEPT+I
  .end
loop: lda WD_INDEX
  cmp WD_COUNT
  bcs hide
  ldx WD_POS
  lda WD_LIST,x
  sta MAPPER_BANK
  sta $5116
  lda WD_LIST+2,x
  sta SPRX
  lda WD_LIST+3,x
  sta SPRX+1
  lda WD_LIST+4,x
  sta SPRY
  lda WD_LIST+5,x
  sta SPRY+1
  lda WD_LIST+6,x
  sta FACING
  lda WD_LIST+1,x
  jsr WINDOW_DRAW_FRAME
  ldy WD_INDEX
  sta WD_ACCEPT,y
  bcs full
  inc WD_INDEX
  lda WD_POS
  clc
  adc #7
  sta WD_POS
  bne loop
hide: ldx OAMNEXT
  jsr HIDE_REMAINDER
full: jsr SELECT_DATA
  lda #1
  sta OAMREADY
  ldx XS
  rts
END-CODE
: WD-WAIT BEGIN READY C@ 0= UNTIL ;
: MAIN
  COLD 2A COLS C! 22 ROWS C! 22 MOTION_ROWS C! 1A0 MAXX ! 150 MAXY !
  82 LEVEL-BANK WD_MAP SETUP SPRITE-WINDOW-ON TEST_HUD INIT_SCREEN WD-WAIT
  1 ATOMIC !
  BEGIN
    WD_GO C@ IF
      WD_GO C@ 2 = IF DRAW-OBJECTS ELSE WD_DRAW THEN
      40 READY C! WD-WAIT 1 WD_STAGED C!
      BEGIN WD_RELEASE C@ UNTIL
      80 READY C! WD-WAIT
      0 WD_STAGED C! 0 WD_GO C! 1 WD_DONE +!
    THEN
  AGAIN ;
DECIMAL
