\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-start.fth: a new level's altar, things and creatures, before its first picture. In bank 27.
HEX
LIST: ALTAR-START \ a level has one altar at most
  KIND PTR !  0 GX C!  0 GY C!
  BEGIN
    PTR @ C@ K_ALTAR = IF GX C@ ALTARCOL C! GY C@ ALTARROW C! EXIT THEN
    1 PTR +!  1 GX C@ + GX C!
    GX C@ 2A = IF 0 GX C!  1 GY C@ + GY C! THEN
    GY C@ ROWS C@ =
  UNTIL ;

LIST: KNOWN-ONLY \ leave things without rules as part of the background
  THINGS PTR !
  0 BEGIN
    PTR @ C@ DUP 0= IF 2DROP EXIT THEN
    DUP IT_CRYSTALSKULL = IF DROP IT_GOLDIDOL DUP PTR @ C! THEN
    ['] WAKES 2 + + C@ 0= IF DUP CREATED + 1 SWAP C! THEN
    4 PTR +!
    1+ DUP A0 =
  UNTIL DROP ;

LIST: BAG-IN
  BOMBS C@ IG_BOMBS C!  ROPES C@ IG_ROPES C!
  MONEY @ IG_MONEY !  MONEY_TOP C@ IG_MONEY_HI C!
  FF HELDWAS C!  FF LOADED C!  20 IG_PREV C! ;

LIST: SHOP-EXIT ( cell -- pixel ) 10 * 8 + ;

LIST: SHOP-IN
  HLEVEL C@ IG_LEVEL C!  WANTED C@ IG_THIEF C!
  HSTATE C@ 10 AND IF 1 ELSE 0 THEN IG_MURDER C!
  HEND C@ SHOP-EXIT MEXITX !
  HEND 1+ C@ SHOP-EXIT MEXITX 2 + !
  MEXITX 3 + C@ TEMP C! ;
CODE GRASP ( slot -- ) \ into his hands
  ldy 0,x
  sty HELD
  sty HELDWAS
  lda #0
  sta HELD+1
  lda #1
  sta OHOLDER,y
  lda OTYPE,y
  cmp #IT_BOW          \ the arrows that came with it are taken
  bne m
  lda #1
  sta OFRAME,y
m: inx
  inx
  rts
END-CODE
LIST: CARRY-IN
  CARRY C@ DUP IF
    H_X @ H_Y @ 0 0 IG-TRY-NEW DUP -1 = IF DROP ELSE GRASP THEN
    0 CARRY C!
  ELSE DROP THEN
  0 BALLS C! KALI_SEEN C@ 1 > IF BALL-NEW THEN ; \ list the ball after what he holds
CODE REST_CELL_FLAGS ( x y -- kind flags )
  lda 0,x
  ldy 1,x
  jsr PIXEL_CELL
  sta GTMP
  lda 2,x
  ldy 3,x
  jsr PIXEL_CELL
  ldy GTMP
  jsr CELLFLAGS
  sta 0,x
  sty 2,x
  lda #0
  sta 1,x
  sta 3,x
  rts
END-CODE

CODE REST_PROFILE ( slot -- )
  txa
  pha
  lda 0,x
  tax
  jsr IG_PROFILE_OFFSET
  pla
  tax
  inx
  inx
  rts
END-CODE

LIST: REST-X ( slot -- pixel ) DUP OXH + C@ 100 * SWAP OXL + C@ OR ;
LIST: REST-Y ( slot -- pixel ) DUP OYH + C@ 100 * SWAP OYL + C@ OR ;

LIST: REST-ITEM ( slot -- )
  DUP OTYPE + C@ 0= IF DROP EXIT THEN
  DUP OFL + C@ 12 AND 10 = 0= IF DROP EXIT THEN
  DUP DUP REST-X SWAP REST-Y REST_CELL_FLAGS 1 AND IF 2DROP EXIT THEN
  OVER OFL + DUP C@ DF AND SWAP C!
  31 U< 0= IF DROP EXIT THEN
  DUP OSTATUS + C@ 2 AND IF DROP EXIT THEN
  DUP REST_PROFILE
  DUP REST-Y ITEM_OFFSET 1+ C@ DUP 80 AND IF 100 - THEN + OVER OHEIGHT + C@ +
  DUP GTMP C! DUP F AND IF 2DROP EXIT THEN
  OVER REST-X SWAP REST_CELL_FLAGS 1 AND IF DROP 11 SWAP OSTATUS + C! ELSE 2DROP THEN ;

LIST: LIE-STILL
  40 FOR R@ 1- REST-ITEM NEXT
  1 IG_REST_TODO C!  2 IG_BLAST_BUDGET C!
  0 IG_END 1+ C!  0 IG_PRESSED C! ;

LIST: NO-QUEUE
  0 QCOUNT C!  0 QHEAD C!  0 QTAIL C!  0 IG_SEEN C! ;

LIST: SETTLE
  LIE-STILL
  BEGIN IG_REST_TODO C@ WHILE IG-REST-BACKGROUND NO-QUEUE REPEAT ;
DECIMAL
