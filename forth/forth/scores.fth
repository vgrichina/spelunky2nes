\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ scores.fth: the room of the scores (oHighscores, oButtonHighscore, oPushBlock, the hero of room.fth), 30 steps a second. The rules are createScores
\ in reference/front.js, player/test/scores.js compares. A bank of its own, 85, with save.fth: forth/title.sh. Pictures: forth/tools/score-pack.js.
\ SCORES-MAIN ( n -- ), door at DFFD. The caller has called CURTAIN. START_BANK is mapped again at the end.
\   0 the room, until he leaves it or a test has set WISH    1 the battery into RAM    2 a game is over: he died    3 he won
HEX
HIDE
6600 CONSTANT SC_EVENT   \ 1 he goes, 2 a test has set WISH
6602 CONSTANT SC_COUNTER \ steps until the button works
6603 CONSTANT SC_SHAKE
6604 CONSTANT SC_ODD
6605 CONSTANT SC_SCROLL
6606 CONSTANT SC_EXIT    \ steps in the door
6616 CONSTANT SC_BX      \ where the block was
6619 CONSTANT SC_SEED
661A CONSTANT SC_CHANGE  \ going through the Damsel's door
66D0 CONSTANT SC_DIRTY   \ 30 lines
6700 CONSTANT SC_PAL     \ copy of SC_SENDPAL

\ --- the picture ---
CODE SC_SENDPAL \ runs in RAM in vblank. Y is zero on entry and return.
  sty TL_PALGO
  lda #$3F
  sta $2006
  sty $2006
l: lda TL_NOW,y
  sta $2007
  iny
  cpy #32
  bne l
  ldy #0
  rts
END-CODE
CODE SC_HOOK \ runs at TL_NMI
  lda TL_OAM
  beq nosprites
  lda #0
  sta TL_OAM
  sta $5130            \ the hero's tiles are in the first quarter of CHR, the room in the third
  jsr A_SPRITE_CHR_SEND
  lda #2
  sta $5130
  lda #TL_SPRITES
  sta $5127
  lda #SC_TILES4+3     \ the last one written counts for the first tiles of line 0
  sta $512B
  lda #0
  sta $2003
  lda #2
  sta $4014
nosprites: ldy #0
  sty OAMREADY
  bit $2002
  lda TL_PALGO
  beq nopal
  jsr SC_PAL
  beq noline
nopal: lda TL_ROWGO
  beq noline
  jsr LN_SENDS
  ldy #0
noline: lda #$3F
  sta $2006
  sty $2006
  sty $2006
  sty $2006
  sty $2005
  lda SC_SCROLL
  sta $2005
  jmp A_EVERY_PICTURE
END-CODE
: SC_COPIES
  ['] SC_HOOK 2 + TL_NMI 70 TL_COPY
  ['] SC_SENDPAL 2 + SC_PAL ['] SC_HOOK ['] SC_SENDPAL - TL_COPY
  LN_COPIES ;
: SC_COLOURS ( darkness -- ) TL_TUNNEL_BODY FF TL_LEVEL C! TL_DARK ;
: SC_TILES  SC_TILES4 TL-ROOM-TILES ;

\ --- the room as the hero's code sees it: 16 x 15 cells, as scoresMap in front.js ---
CODE SC_MAP_ROWS
  .byte $FF $FF $FF $FF $8F $FF $8F $FF $CF $FF $8F $FF $9F $FF $8F $FF
  .byte $CF $FF $8F $FF $9F $FF $8F $FF $E0 $0F $FF $FF $FF $FF
END-CODE
: SC_MAP
  ['] SC_MAP_ROWS 2 + TL-MAP-CELLS
  K_PUSHBLOCK KIND C5 + C! 0 OTYPE C! 0 7FFF C! TL_STILL ;
: SC_DOOR ( -- door ) \ 1 title, 2 changing room
  0
  H_X C@ 10 - 10 U< IF
    H_Y C@ B0 - 10 U< IF DROP 18 H_X C! 1 THEN
  ELSE
    PRIZE_ALL C@ 3 = NEWDOWN C@ 8 AND 0<> AND
    H_X C@ 30 - 10 U< AND H_Y C@ 90 - 10 U< AND IF DROP 38 H_X C! 2 THEN
  THEN DUP GTMP C! ;

\ --- lines ---
CODE SC_MARK ( first last -- ) \ to be written again: every second one from the first on
  ldy 2,x
l: lda #1
  sta SC_DIRTY,y
  iny
  iny
  tya
  cmp 0,x
  bcc l
  beq l
  inx
  inx
  inx
  inx
  rts
END-CODE
CODE SC_FIRST ( -- line ) \ the first one to be written, no longer to be written then; FF none, or the last is still on its way
  dex
  dex
  ldy #$FF
  sty 0,x
  iny
  sty 1,x
  lda TL_ROWGO
  bne out
l: lda SC_DIRTY,y
  bne found
  iny
  cpy #30
  bne l
out: rts
found: lda #0
  sta SC_DIRTY,y
  sty 0,x
  rts
END-CODE
: SC-WRITE  SC_FIRST DUP FF = IF DROP ELSE SC-LINE 1 TL_ROWGO C! THEN ;

\ --- steps ---
: SC_CLEAR
  0 SC_EVENT 20 TL_FILL 0 SC_DIRTY 20 TL_FILL
  0 TL_OAM C! 0 TL_ROWGO C! TICKS C@ 1 OR SC_SEED C! ;
BESTS 5 + CONSTANT BEST_KILLS
BESTS 7 + CONSTANT BEST_SAVES
SC_PRIZES 2 + CONSTANT CUP_KILLS
SC_PRIZES 3 + CONSTANT CUP_SAVES
: SC-MONEY-AT-LEAST? ( low high -- f )
  BESTS 2 + C@ 2DUP = IF 2DROP BESTS @ ELSE ROT DROP THEN SWAP U< 0= ;
: CUP_MONEY
  D40 3 SC-MONEY-AT-LEAST? IF 3 ELSE
    86A0 1 SC-MONEY-AT-LEAST? IF 2 ELSE
      C350 0 SC-MONEY-AT-LEAST? IF 1 ELSE 0 THEN
    THEN
  THEN SC_PRIZES C! ;
: CUP_TIME
  BESTS 3 + @ DUP IF
    DUP 259 U< IF DROP 3 ELSE DUP 2D1 U< IF DROP 2 ELSE 3C0 U< 1 AND THEN THEN
  THEN SC_PRIZES 1+ C! ;
: SC-CUP ( count bronze silver gold -- cup )
  >R >R 2DUP U< IF R> R> 2DROP 2DROP 0 EXIT THEN
  DROP
  DUP R> U< IF R> 2DROP 1 EXIT THEN
  R> U< IF 2 ELSE 3 THEN ;
: SC_SAVE_CUP  BEST_SAVES @ 4 6 8 SC-CUP CUP_SAVES C! ;
: SC-RECORD-CUPS
  BEST_KILLS @ 50 64 78 SC-CUP CUP_KILLS C! SC_SAVE_CUP ;
: SC_GIVE  CUP_MONEY CUP_TIME SC-RECORD-CUPS ;
CODE SC_SHAKES \ oHighscores 3_0: every second step 1-8 lines up
  .fast SCORES-SHAKE screens-scores.fth rts
END-CODE
: SC_ON ( -- f )  H_BLOCKS C@ A3 - 1B U< 1 AND ;
: SC_PRESSED ( -- f )
  0 SC_PRIZES ! 0 CUP_KILLS !
  SC_COUNTER C@ DUP IF 1- DUP SC_COUNTER C! THEN 1 = 1 AND ;
: SC-BUTTON \ oButtonHighscore 3_0
  SC_ON DUP SC_PUSHED C@ = 0= IF
    DUP SC_PUSHED C! 1 19 SC_MARK 4 18 SC_MARK
    DUP IF 14 SC_COUNTER C! 1A EFFECT THEN
  THEN
  IF SC_PRESSED IF SV_NONE SV-SAVE 3C SC_SHAKE C! 21 EFFECT 4 14 SC_MARK THEN THEN ;
: SC_SHOWS ( -- mask )
  H_Y C@ DUP 9C U< IF
    DUP 40 U< IF DROP 2 ELSE DUP 60 U< IF DROP 4 ELSE
      80 U< IF 8 ELSE PRIZE_ALL C@ 3 = IF 80 ELSE 10 THEN THEN
    THEN THEN
  ELSE
    DROP BESTS D + @ IF 21 ELSE 1 THEN
    SC_PUSHED C@ 0= H_BLOCKS C@ 71 U< 0= AND IF 40 OR THEN
  THEN DUP GTMP C! ;
: SC-SHOWS \ lines that say something else now
  SC_SHOWS DUP SC_MASK C@ 2DUP = IF 2DROP DROP ELSE
    2DUP 40 AND SWAP 40 AND = 0= IF 1B 1B SC_MARK THEN
    2DUP 9F AND SWAP 9F AND = 0= IF 4 14 SC_MARK THEN
    20 AND SWAP 20 AND = 0= IF C C SC_MARK THEN
    SC_MASK C! THEN ;
: SC-STEP
  SC_SHAKES SC-BUTTON
  SC_EXIT C@ IF
    TL-CLOCK SC_EXIT C@ 1 + DUP SC_EXIT C! 1F > IF
      SC_CHANGE C@ 2 = IF 1 TL-CHANGE -1 H_FACE ! 0 SC_EXIT C! ELSE 1 SC_EVENT C! THEN
    THEN
  ELSE
    TL-MOVE  H_BLOCKS @ SC_BX @ = 0= IF H_BLOCKS @ SC_BX ! HERO-DIRTY THEN
    TL-UP? DUP IF DROP SC_DOOR THEN DUP SC_CHANGE C! IF TL-IN 1 SC_EXIT C! ELSE TL-WHIP THEN TL-NOISE
  THEN
  SC-SHOWS SC_EXIT C@ IF SC_CHANGE C@ 1 = IF SC_EXIT C@ TL_FADE_OUT THEN ELSE TL-FADE-IN THEN ;
CODE SC_BLOCK \ behind the hero's sprites; all of them can go
  stx XSAVE
  ldx OAMNEXT
  lda #200             \ 192 + 24 - CAMY, less 1, as the console shows sprites one line lower
  clc
  adc #16
  sbc CAMY
  sta OAM,x
  sta OAM+4,x
  lda #$CF
  sta OAM+1,x
  lda #$D1
  sta OAM+5,x
  lda #2
  sta OAM+2,x
  sta OAM+6,x
  lda H_BLOCKS
  sta OAM+3,x
  clc
  adc #8
  sta OAM+7,x
  ldx XSAVE
  lda #1
  sta TL_OAM
  rts
END-CODE
: SC-DRAW
  X_ANIMATE COLD_BANK WITH-BANK  0 OAMREADY C! X_DRAW_SPRITES LEVEL-DATA WITH-BANK SC_BLOCK ;
SHOW
: SC-LEAVE
  0 LOADMASK ! WAIT-TICK WAIT-TICK
  A_EVERY_PICTURE 2 - NMI-HOOK! 0 MODE C! 0 H_BLOCKCOUNT C! POOL-INIT ;
: SCORE-ROOM ( darkness -- )
  TL_FRESH SC_CLEAR SC_COPIES 0 LOADMASK ! WAIT-TICK TL_OFF 0 OAMREADY C!
  POOL-INIT SPRITE-WINDOW-ON SC_TILES
  SC_MAP 18 B8 X_HERO_INIT START_BANK WITH-BANK TL-CLOCK  H_BLOCKS @ SC_BX !
  SC_GIVE SC_SHOWS SC_MASK C!
  SC_RECORD DUP LN_FROM SCREEN_LOAD SC_COLOURS  4 BEGIN DUP SC-LINE LN_NOW 1 + DUP 1C = UNTIL DROP
  TL_ON  FF IN C! PADS TL_EDGES
  BEGIN
    SC-DRAW SC-WRITE LN_HALF SC-WRITE TL_REST
    X_TAKE_PAD COLD_BANK WITH-BANK TL_EDGES
    SC-STEP
    WISH @ IF 2 SC_EVENT C! THEN
  SC_EVENT C@ UNTIL
  SC-LEAVE ;
LIST: SCORES-MAIN ( n -- )
  SCORES_BANK MOBS_HOME C!
  DUP 5 = IF DROP 3 SCORE-ROOM ELSE
  DUP 4 = IF DROP SV-SAVE ELSE
  DUP IF 1 - DUP IF 1 - SV-ENDS ELSE DROP SV-LOAD THEN ELSE DROP 0 SCORE-ROOM THEN THEN THEN
  TL_WIPE START_BANK MOBS_HOME C! ;
: MAIN HOME SCORES-MAIN ; \ only for tools/cross.js
DECIMAL
