\ gen-olmec.fth: level 16, Olmec's room, 42x55 cells. Same rolls and bytes as reference/gen-olmec.js; O1-O4 are its quirks.
\ The work planes of gen-areas.fth have no room for 55 rows, so this level has its own way, in bank 38 behind the ice.
\ It keeps no list of what was made: the room file, the border and the rooms can be gone through again in the same order.
\ The cells have their numbers of kinds.js from the start. No two things share a cell, compiler/gen-olmec-tables.js asserts it.
\ RAM, all free again afterwards: zero page 90-CC, 6000-73FF two planes 44 wide with one row above, 7400-77BB, the stub
\ and the 14 bytes at 7EE0 as in gen-areas.fth. RAM bank 1 is not used. From gen-areas.fth: SEEDED COVERUP, and RUBBLE.
FAST-WORDS ../forth/gen-words.fth
HEX
\ --- where the finished level goes: the only place that knows it, see PLACED ---
6000 CONSTANT TOKIND
6910 CONSTANT TOLOOK
7220 CONSTANT TOTHINGS

602C CONSTANT KCELLS   \ LOOK is A00 further
7400 CONSTANT BUF
7450 CONSTANT LIST
7450 CONSTANT LISTTOP
75A8 CONSTANT LISTFULL \ LIST + 4 * MAXTHINGS
AE CONSTANT CITY
A5 CONSTANT CELLNR
A6 CONSTANT RUNLEFT
AC CONSTANT ROOMNR
A4 CONSTANT SRCPH
A7 CONSTANT FILLING    \ 1: the rooms' templates are being laid out
A8 CONSTANT BOTTOM
HSTART 2 + CONSTANT STARTRX
HSTART 3 + CONSTANT STARTRY
HEND 2 + CONSTANT ENDRX
HEND 3 + CONSTANT ENDRY
LIST OLMECEXTRA + CONSTANT OLMECSIDE
LIST ACTORBYTES + CONSTANT LISTSTART
\ from KB or LB, which point 45 bytes before the cell
2D CONSTANT SELF
2C CONSTANT LEFT
2E CONSTANT RIGHT
1 CONSTANT ABV
59 CONSTANT BLW
DECIMAL
BVAR ROOMS_AT  BVAR ROOMLOW  BVAR ROOMHIGH  BVAR PATCH  BVAR GEMS  BVAR PRIZES_T  BVAR SPECK  BVAR DOORS  BVAR ACTORS  BVAR LIST
BVAR CAVE  PRIM COVERUP AY-  PRIM RUBBLE -

HEX
CODE ROWLO
  .rep 55
  .byte <KCELLS-45+I*44
  .end
END-CODE
CODE ROWHI
  .rep 55
  .byte >KCELLS-45+I*44
  .end
END-CODE
CODE AIM \ point at COL, ROW. X stays
  ldy ROW
  clc
  lda ROWLO,y
  adc COL
  sta KB
  sta LB
  lda ROWHI,y
  adc #0
  sta KB+1
  adc #10            \ carry is clear
  sta LB+1
  rts
END-CODE
CODE STEP \ one cell to the right
  inc COL
  inc KB
  inc LB
  bne out
  inc KB+1
  inc LB+1
out: rts
END-CODE
CODE SOLIDPUT \ A = kind, P0 = look
  ldy #SELF
  sta (KB),y
  lda P0
  sta (LB),y
  rts
END-CODE
DECIMAL

\ --- what goes through the cells: VEC gets each of them, with COL, ROW, KB, LB set ---
CODE VISIT
  jmp (VEC)
END-CODE
PRIM VISIT -
FAST: RUNS \ from SRCP on, in the order of the room file: column, row, step in both, how many
  BEGIN 4 ITEM RUNLEFT C!  RUNLEFT C@ WHILE
    0 ITEM COL C!  1 ITEM ROW C!
    BEGIN  AIM VISIT  COL C@ 2 ITEM + COL C!  ROW C@ 3 ITEM + ROW C!  RUNLEFT C@ 1- RUNLEFT C!  RUNLEFT C@ 0= UNTIL
    SRCP @ 5 + SRCP !
  REPEAT ;
FAST: SIDES \ the border, column by column; the 43rd has one block. No floor
  0 COL C! BEGIN
    0 ROW C! BEGIN  AIM VISIT  ROW C@ 1+ ROW C!
      COL C@ 0= COL C@ 41 = OR IF ROW C@ 55 = ELSE -1 THEN UNTIL
    COL C@ 1+ COL C!  COL C@ 43 = UNTIL ;
FAST: SMALLER \ a patch of 5x3 cells into BUF, O1: two of the eight are empty
  8 BELOW TK C!  TK C@ DUP + DUP + DUP + DUP + TK C@ - TK C!  CELLNR C@ TL C!
  3 TW C! BEGIN
    5 PN C! BEGIN  TK C@ PATCH OF TL C@ BUF OF!  TK C@ 1+ TK C!  TL C@ 1+ TL C!  PN C@ 1- PN C!  PN C@ 0= UNTIL
    TL C@ 5 + TL C!  TW C@ 1- TW C!  TW C@ 0= UNTIL ;
FAST: LAYOUT \ the template of the room at COL, ROW into BUF
  6 BELOW TK C!  ROW C@ AIRROWS U< 0= IF TK C@ T_ground + TK C! THEN
  TK C@ ROOMLOW OF SRCP C!  TK C@ ROOMHIGH OF SRCPH C!
  0 TL C! BEGIN  0 ITEM TK C!  SRCP @ 1+ SRCP !                        \ a run: which cell, 8 * how many more
    BEGIN  TK C@ 7 AND TL C@ BUF OF!  TL C@ 1+ TL C!  TK C@ 8 U< 0= WHILE TK C@ 8 - TK C! REPEAT  TL C@ 80 = UNTIL
  0 CELLNR C! BEGIN  CELLNR C@ BUF OF 4 = IF SMALLER THEN  CELLNR C@ 1+ CELLNR C!  CELLNR C@ 80 = UNTIL ;
FAST: ROOMS \ cell by cell, in the order of the marks in the room file
  0 ROOMNR C! BEGIN
    ROOMNR C@ ROOMS_AT OF COL C!  ROOMNR C@ 1+ ROOMS_AT OF ROW C!
    FILLING C@ IF LAYOUT THEN
    0 CELLNR C! BEGIN
      AIM  10 RUNLEFT C!
      BEGIN  VISIT  CELLNR C@ 1+ CELLNR C!  STEP  RUNLEFT C@ 1- RUNLEFT C!  RUNLEFT C@ 0= UNTIL
      COL C@ 10 - COL C!  ROW C@ 1+ ROW C!  CELLNR C@ 80 = UNTIL
    ROOMNR C@ 2 + ROOMNR C!  ROOMNR C@ ROOMCOUNT DUP + = UNTIL ;
: CALLS      ( xt -- ) 2 + VEC ! ;
: EACH-RUN   ( xt runs -- ) 2 + SRCP !  CALLS RUNS ;
: EACH-SIDE  ( xt -- ) CALLS SIDES ;
: EACH-ROOM  ( xt -- ) CALLS ROOMS ;

\ --- create events ---
FAST: EVICTED? ( -- f ) \ the latest buried thing goes; the others move down and keep their order
  LISTFULL SRCP !
  BEGIN  SRCP @ LISTTOP = IF 0 EXIT THEN  SRCP @ 4 - SRCP !  127 3 ITEM U< UNTIL
  LISTFULL 4 - LISTP !
  BEGIN SRCP @ LISTP @ = 0= WHILE
    4 ITEM 0 ITEM!  5 ITEM 1 ITEM!  6 ITEM 2 ITEM!  7 ITEM 3 ITEM!  SRCP @ 4 + SRCP ! REPEAT -1 ;
FAST: ADD \ the thing WHAT. If the list is full, a buried one has no place, another takes that of the latest buried one
  LISTP @ LISTFULL U< 0= IF
    127 EXTRA C@ U< IF 0 ELSE EVICTED? THEN 0= IF 0 EXTRA C! EXIT THEN THEN
  WHAT C@ PUT ;
PRIM ADD -
FAST: BURY      ( type -- ) WHAT C!  128 EXTRA C!  ADD ;              \ the mark in the extra byte lasts until PLACED
FAST: GOLDCITY? ( -- f ) CITY C@ ;
FAST: TEMPLELOOK ( -- look ) GOLDCITY? IF L_sGTemple ELSE L_sTemple THEN ;
FAST: STONEPUT \ oTemple with gold or a gem in it. In the City of Gold there are none
  TEMPLELOOK K_brick SOLIDPUT  RANDOM
  GOLDCITY? IF EXIT THEN
  GOLD WINS IF L_sTempleGold SELF LOOK! EXIT THEN
  GOLDBIG WINS IF L_sTempleGoldBig SELF LOOK! EXIT THEN
  O_gem0 CHANCE IF T_sapphireBigCenter BURY EXIT THEN
  O_gem1 CHANCE IF T_emeraldBigCenter BURY EXIT THEN
  O_gem2 CHANCE IF T_rubyBigCenter BURY EXIT THEN
  O_gem3 CHANCE IF 19 BELOW BURIED OF BURY THEN ;
PRIM STONEPUT -
FAST: LAVAPUT   L_sLava K_lava SOLIDPUT  RANDOM ;                     \ RANDOM: when it first spurts
FAST: DEEPPUT   L_sLava K_solidLava SOLIDPUT ;
FAST: BORDERPUT TEMPLELOOK K_border SOLIDPUT  RANDOM ;                \ RANDOM: gold in it? The look stays all the same
FAST: MASONRY   ODDS C@ CHANCE IF GOLDCITY? IF L_sGoldBlock ELSE L_sBlock THEN K_block SOLIDPUT ELSE STONEPUT THEN ;
PRIM MASONRY -
FAST: PRIZES \ 0 is the first of the six
  O_179 ODDS C! BEGIN
    ODDS C@ CHANCE IF ODDS C@ O_179 - PRIZES_T OF WHAT C! ADD EXIT THEN
    ODDS C@ 1+ ODDS C!  ODDS C@ O_185 = UNTIL
  MASONRY ;
FAST: FILLCELL \ scrRoomGen5: 1 a wall, 2 maybe one, 3 treasure. No cell has anything in it yet
  CELLNR C@ BUF OF TK C!  TK C@ 0= IF EXIT THEN
  TK C@ 3 = IF PRIZES EXIT THEN
  TK C@ 2 = IF O_148 CHANCE 0= IF EXIT THEN O_150 ELSE O_142 THEN ODDS C!  MASONRY ;

\ --- scrSetupWalls ---
FAST: MASONRY?  ( place -- f ) KIND 1- 255 AND 2 U< ;                  \ oTemple: K_brick or K_border
FAST: COVERED?  ( -- f ) ROW C@ 0= ABV MASONRY? OR ;
FAST: STONEPLANT TEMPLEPLANT ;
FAST: TEMPLEWALL SELF MASONRY? IF TEMPLELOOKS THEN ;
FAST: LAVALOOK \ T7: lava below a surface has a surface too
  ABV KIND K_lava = 0= IF O_W413 CHANCE IF K_lavaSpurt ELSE K_lavaTop THEN TK C!  L_sLavaTop TK C@ SOLIDPUT THEN ;
FAST: PUSHES \ blocks on temple walls can be pushed. O3: the block that was there falls to rubble
  SELF KIND K_block = BLW MASONRY? AND IF O_W466 CHANCE IF K_pushBlock SELF KIND!  RUBBLE THEN THEN ;
FAST: SPILL     ( place -- ) \ is there a surface beside this lava?
  KIND DUP K_lavaTop = SWAP K_lavaSpurt = OR  SELF KIND K_lava = AND IF L_sLavaTop K_lavaTop SOLIDPUT THEN ;
FAST: LAVATOPS \ scrCheckWaterTop: the surface runs on to both sides
  LAVAROW ROW C! BEGIN
    1 COL C!  AIM  BEGIN LEFT SPILL STEP COL C@ 41 = UNTIL
    BEGIN COL C@ 1- COL C!  AIM RIGHT SPILL COL C@ 1 = UNTIL
    ROW C@ 1+ ROW C!  ROW C@ LAVAEND = UNTIL ;
FAST: DAUB \ the next part of a picture at offset SPOT, behind all else
  SPOT C@ KIND 0= IF
    SPOT C@ LOOK TK C!  TK C@ 0 COVER_TEMPLE OF = TK C@ 1 COVER_TEMPLE OF = OR 0= IF PN C@ SPECK OF SPOT C@ LOOK! THEN THEN
  PN C@ 1+ PN C! ;
PRIM DAUB -
FAST: SPECKS \ scrInitLevel 250-303: 20 pictures of 2x2 cells
  20 CELLNR C! BEGIN
    2 BELOW DUP + DUP + PN C!  42 BELOW 1+ COL C!  33 BELOW 1+ ROW C!  AIM
    SELF SPOT C! DAUB  RIGHT SPOT C! DAUB  BLW SPOT C! DAUB  BLW 1+ SPOT C! DAUB
    CELLNR C@ 1- CELLNR C!  CELLNR C@ 0= UNTIL ;

\ --- from beginning to end ---
CODE EMPTY
  ldy #0
  tya
z:
  .rep 10
  sta $6000+I*256,y
  .end
  iny
  bne z
  rts
END-CODE
FAST: WALLPAPER \ the plain wall repeats every 2 rows and columns
  0 COL C!  0 ROW C! BEGIN
    AIM  ROW C@ 1 AND DUP + TK C!  SELF SPOT C!
    BEGIN  TK C@ CAVE OF SPOT C@ LOOK!  TK C@ 1 XOR TK C!  SPOT C@ 1+ SPOT C!  SPOT C@ SELF 42 + = UNTIL
    ROW C@ 1+ ROW C!  ROW C@ 55 = UNTIL ;
FAST: DOORWAYS \ each has column, row, kind and look
  0 PN C! BEGIN
    PN C@ DOORS OF COL C!  PN C@ 1+ DOORS OF ROW C!  AIM  PN C@ 3 + DOORS OF PN C@ 2 + DOORS OF SOLIDPUT
    PN C@ 4 + PN C!  PN C@ 8 = UNTIL ;
FAST: CAST \ who is there from the start, Olmec too
  0 TK C! BEGIN TK C@ ACTORS OF TK C@ LIST OF!  TK C@ 1+ TK C!  TK C@ ACTORBYTES = UNTIL  LISTSTART LISTP ! ;
: OPENING \ what stands in the room file, O4, and the border
  HSTATE2 C@ 8 AND IF 1 CITY C! THEN  55 HROWS C!
  EMPTY WALLPAPER DOORWAYS CAST
  ['] DEEPPUT ['] DEEP_AT EACH-RUN  ['] STONEPUT ['] STONES_AT EACH-RUN
  0 1 RAND OLMECSIDE C!
  ['] LAVAPUT ['] LAVAS_AT EACH-RUN  ['] BORDERPUT EACH-SIDE ;
: ALLROOMS \ and the walls after them
  54 BOTTOM C!  1 FILLING C!  ['] FILLCELL EACH-ROOM  0 FILLING C!
  ['] TEMPLEWALL ['] STONES_AT EACH-RUN  ['] TEMPLEWALL EACH-SIDE  ['] TEMPLEWALL EACH-ROOM
  ['] LAVALOOK ['] LAVAS_AT EACH-RUN  ['] PUSHES EACH-ROOM  SPECKS LAVATOPS ;
HEX
CODE NARROW \ a plane from SRCP to VEC, from 44 to 42 columns. It goes down
  stx SAVEX
  ldx #55
r: ldy #0
c: lda (SRCP),y
  sta (VEC),y
  iny
  cpy #42
  bne c
  clc
  lda SRCP
  adc #44
  sta SRCP
  bcc a1
  inc SRCP+1
  clc
a1: lda VEC
  adc #42
  sta VEC
  bcc a2
  inc VEC+1
a2: dex
  bne r
  ldx SAVEX
  rts
END-CODE
DECIMAL
PRIM NARROW -
FAST: PLANES \ KIND first, then LOOK, then the things: each is over the next
  LISTP @ SRCP !  0 0 ITEM!  0 1 ITEM!  0 2 ITEM!  0 3 ITEM!           \ the list ends with a type 0
  KCELLS SRCP !  TOKIND VEC !  NARROW  KCELLS $A00 + SRCP !  TOLOOK VEC !  NARROW
  LISTTOP SRCP !  TOTHINGS LISTP !
  BEGIN  0 ITEM PN C!  1 ITEM COL C!  2 ITEM ROW C!  3 ITEM 127 AND EXTRA C!  PN C@ PUT  SRCP @ 4 + SRCP !  PN C@ 0= UNTIL ;
FAST: PLACED \ head and level to where the contract wants them
  0 DOORS OF HSTART C!  1 DOORS OF HSTARTROW C!  STARTX C@ STARTRX C!  0 STARTRY C!
  4 DOORS OF HEND C!  5 DOORS OF HENDROW C!  ENDX C@ ENDRX C!  3 ENDRY C! ;
: OLMEC \ the first time up to the border, the second time from the rooms on. Between them bank 32 finds the way
  PHASEN C@ 1 = IF SEEDED OPENING EXIT THEN
  0 BANKNOW C! \ a cell between rooms and lava, where never anything is
  ALLROOMS PLACED PLANES ;
CODE GOICE
  jmp ICELIFE
END-CODE
: PHASE-38 HLEVEL C@ 16 = IF OLMEC ELSE GOICE THEN ;
