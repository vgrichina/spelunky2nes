\ gen-rules.fth: rules that the mines and levels 5-15 share, after the words for their cells (gen-cells.fth, gen-areas.fth).
\ A bank gets only those it needs. Names in the comments (scrTreasureGen ...) are scripts of Spelunky, (c) 2008, 2009
\ Derek Yu and Mossmouth, LLC.
FAST-WORDS ../forth/gen-words.fth
HEX
PATH 4 - CONSTANT PATH_ABOVE
PATH5 10 - CONSTANT PATH_FIFTH  \ rooms 16-19
DECIMAL
\ Scratch bytes under the names they have in a rule. No routine that the rule calls changes them.
TK CONSTANT LINK      \ of a chain
TL CONSTANT WHAT      \ type of a thing
TW CONSTANT ODDS
TL CONSTANT GEMODDS
TL CONSTANT SPOT      \ number of a room
TW CONSTANT FOUND
TW CONSTANT WALLTYPE  \ 0 or 3, of WALL_LOOK

\ --- rooms ---
FAST: OPENROOM \ before the first cell of room RMX, RMY
  RMX C@ DUP DUP + DUP + + DUP + DUP COL C!  10 + COLEND C!
  RMY C@ DUP + DUP + DUP + 1+ ROW C!  255 CELLNR C!  AIM
  RMY C@ DUP + DUP + RMX C@ +  DUP 16 U< IF PATH OF ELSE PATH_FIFTH OF THEN PTYPE C! ;
CODE NEXTCELL \ carry set: the room is done
  inc CELLNR
  lda CELLNR
  cmp #80
  bcs out
  lda COL
  cmp COLEND
  bcs row
  jsr STEP
  clc
out: rts
row: sbc #9
  sta COL
  inc ROW
  lda #ROWSTEP
  jsr SHIFT
  clc
  rts
END-CODE

FAST: IS? ( letter -- f ) LETTER? ;
: CENTRE   COL C@ CC C!  ROW C@ CR C! ;     \ of AT-CELL
CODE DOORAT \ Y = 0 entrance, 4 exit: where it is
  lda COL
  sta HSTART,y
  lda ROW
  sta HSTART+1,y
  lda RMX
  sta HSTART+2,y
  lda RMY
  sta HSTART+3,y
  rts
END-CODE
CODE RUBBLE \ a block breaks: 12 rolls for places that nobody sees
  ldy #12
l: jsr RANDOM
  dey
  bne l
  rts
END-CODE

\ --- walls: create events of oBrick, oLush, oTemple, oDark, oIce ---
FAST: GEM  ( type -- ) 4 SELF MARK  PUT ;
FAST: GEM? ( -- f ) GEMODDS C@ 1+ GEMODDS C!  GEMODDS C@ CHANCE ;   \ with the next odds
FAST: INSIDE \ gold in the wall, or a gem
  RANDOM
  GOLD WINS    IF WALLTYPE C@ 1+  WALL_LOOK OF SELF LOOK! EXIT THEN
  GOLDBIG WINS IF WALLTYPE C@ 2 + WALL_LOOK OF SELF LOOK! EXIT THEN
  ROW C@ BOTTOM C@ U< 0= IF EXIT THEN
  WALLTYPE C@ WALL_ODDS OF 1- GEMODDS C!
  GEM? IF T_sapphireBigCenter GEM EXIT THEN
  GEM? IF T_emeraldBigCenter  GEM EXIT THEN
  GEM? IF T_rubyBigCenter     GEM EXIT THEN
  GEM? IF 19 BELOW BURIED OF PUT THEN ;

\ --- inhabitants: scrTreasureGen, for one solid block ---
FAST: BONES  IN8 CHANCE IF T_fakeBones PUTABOVE EXIT THEN  T_bones PUTABOVE  T_skull PUTABOVE ;
PRIM BONES -
FAST: LINKS \ of the chain tables, from LINK on: the first that wins goes above the block
  BEGIN  LINK C@ CHAIN_ODDS OF ODDS C!  ODDS C@ 255 = 0= WHILE
    ODDS C@ 127 U< 0= IF ODDS C@ 127 AND BOFF C@ + ODDS C! THEN
    LINK C@ CHAIN_THING OF WHAT C!
    WHAT C@ T_damsel = DAMSEL C@ 0<> AND 0= IF
      ODDS C@ CHANCE IF
        WHAT C@ T_bones = IF BONES EXIT THEN
        WHAT C@ T_damsel = 0= IF WHAT C@ PUTABOVE EXIT THEN
        ABV MARKS 128 AND 0= IF T_damsel DAMSEL C!  T_damsel PUTABOVE EXIT THEN   \ she is not left in water
      THEN
    THEN
    LINK C@ 1+ LINK C!
  REPEAT ;


\ --- the doors: 5x5 cells around them carry nothing ---
FAST: FLARES \ a dark level starts with a box of them
  DARK C@ 0= IF EXIT THEN
  HSTART C@ COL C!  HSTARTROW C@ ROW C!  AIM
  LEFT OPEN? IF COL C@ 1- COL C! ELSE RIGHT OPEN? IF COL C@ 1+ COL C! THEN THEN
  T_flareCrate PUT ;
FAST: GUARD \ after a theft or murder
  HSTATE C@ $30 AND 0= IF EXIT THEN
  HEND C@ COL C!  HENDROW C@ ROW C!  8 EXTRA C!  T_shopkeeper PUT ;

\ --- the end ---
CODE TAKE \ the next thing of the old list: TK = type, COL, ROW, EXTRA. Carry set: there is none
  lda SRCP
  cmp VEC
  bne go
  lda SRCP+1
  cmp VEC+1
  beq out
go: ldy #3
  lda (SRCP),y
  sta EXTRA
  dey
  lda (SRCP),y
  sta ROW
  dey
  lda (SRCP),y
  sta COL
  dey
  lda (SRCP),y
  sta TK
  clc
  lda SRCP
  adc #4
  sta SRCP
  bcc out
  inc SRCP+1
  clc
out: rts
END-CODE
PRIM TAKE -N
FAST: SIFT \ the list without what is outside, and without treasure in what nothing breaks
  LISTP @ VEC !  GLIST LISTP !  GLIST SRCP !
  BEGIN TAKE WHILE
    COL C@ 42 U< IF
      TK C@ TREASURE OF 0= IF TK C@ PUT ELSE AIM BREAKS IF TK C@ PUT THEN THEN
    THEN
  REPEAT ;

\ --- for the rare letters of a template, called from Forth ---
CODE AT-CELL ( dx dy -- ) \ from the cell CC, CR
  clc
  lda 0,x
  adc CR
  sta ROW
  clc
  lda 2,x
  adc CC
  sta COL
  inx
  inx
  inx
  inx
  jmp AIM
END-CODE
CODE THING! ( type extra -- )
  lda 0,x
  sta EXTRA
  lda 2,x
  inx
  inx
  inx
  inx
  jmp PUT
END-CODE
FAST: PRIZE? ( -- type ) \ scrGenerateItem, the good set
  0 LINK C!
  BEGIN LINK C@ PRIZE_ODDS OF CHANCE IF LINK C@ PRIZE OF EXIT THEN  LINK C@ 1+ LINK C!  LINK C@ PRIZES = UNTIL
  PRIZES PRIZE OF ;
FAST: GOOD ( n -- type ) GOODS OF ;
FAST: SHOPLOOK ( shop -- look ) SHOPSIGN OF ;
FAST: HAVE? ( type -- f ) \ is there one of this object in the level?
  SAME_AS OF TK C!  FIRSTITEM
  BEGIN NEXTITEM WHILE  0 ITEM SAME_AS OF TK C@ = IF -1 EXIT THEN  REPEAT 0 ;

\ --- scrShopItemsGen: never the same twice in a level, except what is marked "always" ---
: BOMBS   ( -- type always )
  IN5 ODDS? IF T_paste 0 EXIT THEN
  IN4 ODDS? IF T_bombBox ELSE T_bombBag THEN 1 ;
: WEAPONS ( -- type always )
  1 4 RAND  TRIES C@ 0 = IF DROP T_bombBag 1 EXIT THEN
  IN12 ODDS? IF DROP T_webCannon 0 EXIT THEN
  IN10 ODDS? IF DROP T_shotgun 0 EXIT THEN
  IN6 ODDS? IF DROP T_bombBoxLow 1 EXIT THEN
  DUP 3 = IF DROP T_bombBag 1 ELSE GOOD 0 THEN ;
: CLOTHES ( -- type always )
  1 6 RAND  1 TRIES C@ RAND 1 = IF DROP T_ropePile 1 ELSE 4 + GOOD 0 THEN ;
: RARITIES ( -- type always )
  1 11 RAND  1 TRIES C@ RAND 1 = IF DROP T_bombBox 1 ELSE 10 + GOOD 0 THEN ;
: SUPPLIES ( -- type always )
  1 3 RAND
  IN20 ODDS? IF DROP T_mattock 0 EXIT THEN
  IN10 ODDS? IF DROP T_gloves 0 EXIT THEN
  IN10 ODDS? IF DROP T_compass 0 EXIT THEN
  DUP 1 = IF DROP T_bombBag ELSE 2 = IF T_ropePile ELSE T_paraPickupLow THEN THEN 1 ;
: OFFER   ( -- type always )
  SHOPT C@ DUP 2 = IF DROP BOMBS EXIT THEN
  DUP 3 = IF DROP WEAPONS EXIT THEN
  DUP 4 = IF DROP RARITIES EXIT THEN
  5 = IF CLOTHES ELSE SUPPLIES THEN ;
: SHOP-ITEM ( -- type )
  20 TRIES C!
  BEGIN OFFER IF EXIT THEN DUP HAVE? WHILE DROP TRIES C@ 1 - TRIES C! REPEAT ;

\ --- scrLevelGen: the way through the 4x4 rooms ---
: ROOMAT  ( x y -- a ) DUP + DUP + + PATH + ;
: HERE-ROOM ( -- a ) PX C@ PY C@ ROOMAT ;
: IN?     ( d -- f ) PX C@ + 4 U< ;
: FREE?   ( d -- f ) HERE-ROOM + C@ 0 = ;
: GO      ( d -- ) PX C@ + PX C! ;
: SIDEWAYS ( d -- ) \ the dangling else: down only if both neighbours exist and are taken
  DUP IN? IF
    DUP FREE? IF GO EXIT THEN
    0 SWAP - DUP IN? IF
      DUP FREE? IF GO EXIT THEN
      5 PN C!
    THEN
  THEN DROP ;
: WAY-DOWN
  BEGIN PY C@ 4 U< WHILE
    PX C@ 0 = IF 3 5 ELSE PX C@ 3 = IF 5 7 ELSE 1 5 THEN THEN RAND PN C!
    PN C@ 5 = 0 = IF PN C@ 3 - 2 U< IF 1 ELSE -1 THEN SIDEWAYS THEN
    PN C@ 5 = IF
      PY C@ 3 U< IF 2 HERE-ROOM C!  PY C@ 1 + PY C!  3 HERE-ROOM C!
      ELSE PX C@ ENDX C!  4 PY C! THEN
    ELSE 1 HERE-ROOM C! THEN
  REPEAT ;
: MAKE-PATH  0 3 RAND DUP STARTX C! PX C!  1 HERE-ROOM C!  0 3 RAND DROP  WAY-DOWN ;
FAST: SHOP? ( -- f ) \ is room SPOT an unused one beside the way?
  SPOT C@ PATH OF IF 0 EXIT THEN
  SPOT C@ DUP 3 AND 3 = IF 1- ELSE 1+ THEN PATH OF 1- 255 AND 2 U< ;
FAST: SHOPS ( -- count )
  0 FOUND C!  0 SPOT C!
  BEGIN SHOP? IF FOUND C@ 1+ FOUND C! THEN  SPOT C@ 1+ SPOT C!  SPOT C@ 16 = UNTIL  FOUND C@ ;
FAST: PLACE-SHOP ( k -- ) \ in the k-th of them
  1+ FOUND C!  255 SPOT C!
  BEGIN  SPOT C@ 1+ SPOT C!  SHOP? IF FOUND C@ 1- FOUND C! THEN  FOUND C@ 0= UNTIL
  SPOT C@ 3 AND 3 = IF 5 ELSE 4 THEN SPOT C@ PATH OF! ;
: MAKE-SHOP
  1 LEVEL C@ RAND 3 U<  LEVEL C@ 1 = 0 = AND  HSTATE C@ 8 AND 0 = AND IF
    SHOPS DUP IF 0 SWAP 1 - RAND PLACE-SHOP ELSE DROP THEN
  THEN ;
