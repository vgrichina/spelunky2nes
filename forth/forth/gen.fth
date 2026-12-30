\ gen.fth: the level generator, mines (levels 1-4). Same levels as reference/gen.js, byte for byte.
\ Code and tables are two 8 KB banks at C000. They call nothing outside and are entered through their last bytes,
\ see gen-demo.fth. Before it: compiler/gen-tables.js, gen-base.fth, gen-cells.fth, gen-rules.fth. FAST: words are
\ compiled by forth/stitch and use gen-words.fth. Names in the comments (scrEntityGen ...) are scripts of Spelunky,
\ (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
FAST-WORDS ../forth/gen-words.fth
HEX
\ In page zero, 0 when a level begins:
A7 CONSTANT SKIPCELL
A8 CONSTANT BEASTROW  \ creatures from this row on
AC CONSTANT GENSPIDER \ a giant spider is wanted
AD CONSTANT SPIDER    \ it is there
AE CONSTANT UDJAT     \ this level has the Udjat eye
C8 CONSTANT IDOLC
C9 CONSTANT IDOLR
CB CONSTANT KEY
0CC CONSTANT PIT      \ CC is a name
66B7 CONSTANT SHOPSTOO
66B8 CONSTANT CHESTODDS
66B9 CONSTANT CHEST
C_A CONSTANT FIRST_RARE
TW CONSTANT ROOMSET
TK CONSTANT TEMPLATE
TL CONSTANT TYPE_ABOVE \ of the room above
PATH 4 + CONSTANT PATH1
PATH 8 + CONSTANT PATH2
PATH C + CONSTANT PATH3
DECIMAL
BVAR PATH1  BVAR PATH2  BVAR PATH3  BVAR PATCH_COUNT  BVAR PATCH_FROM  BVAR IDOL_LEFT  BVAR IDOL_WIDE

FAST: WEB ( place -- )  DUP KIND 0= IF K_web OVER KIND!  L_sWeb SWAP LOOK! ELSE DROP THEN ;
FAST: WEBUP    ABV WEB ;
FAST: BARE-ABOVE? ( -- f ) \ no solid above, no spikes, no door
  ABV OPEN?  ABV KIND K_spikes - 255 AND  K_exit K_spikes - 1+ U< 0= AND ;
FAST: ROOF?    ( -- f ) ABV2 SOLID? ;             \ is the second cell above solid?
FAST: BRICK? ( place -- f ) KIND DUP K_brick = OVER K_border = OR SWAP K_shopBrick = OR ;

\ --- a level begins: empty planes, border ---
CODE BLANK \ page zero, the planes, the rooms
  stx SAVEX
  lda #0
  ldx #LISTP
z: sta 0,x
  inx
  cpx #PIT+1
  bne z
  ldy #15
p: sta PATH,y
  dey
  bpl p
  tay
c:
  .rep 6
  sta KPLANE+I*256,y
  sta MPLANE+I*238,y
  .end
  iny
  bne c
  lda #<GLIST
  sta LISTP
  lda #>GLIST
  sta LISTP+1
  ldx SAVEX
  rts
END-CODE
CODE PAPERROW \ A = look of its first cell: they repeat every 4 cells
  sta TL
  ldy #SELF+41
l: tya
  clc
  adc #3             \ as less SELF
  and #3
  adc TL
  sta (LB),y
  dey
  cpy #SELF
  bcs l
  rts
END-CODE
PRIM PAPERROW A-
FAST: WALLPAPER \ the plain wall repeats every 4 rows
  0 COL C!  0 ROW C!  AIM
  BEGIN ROW C@ 3 AND DUP + DUP + L_bgCave + PAPERROW  DOWN  ROW C@ 34 = UNTIL ;
FAST: EDGE  L_sBrick K_border SOLIDPUT ;
FAST: EDGES ( row -- ) ROW C!  0 COL C!  AIM  BEGIN EDGE STEP COL C@ 42 = UNTIL ;
FAST: BORDER
  0 EDGES  33 EDGES
  1 ROW C! BEGIN  0 COL C! AIM EDGE  41 COL C! AIM EDGE  ROW C@ 1+ ROW C!  ROW C@ 33 = UNTIL
  100 TK C! BEGIN  RANDOM RANDOM RANDOM  TK C@ 1- TK C!  TK C@ 0= UNTIL ;   \ 150 bricks, 2 of them outside, had 2 rolls each

\ --- scrRoomGen: a template becomes blocks ---
FAST: ONE-OF ( first count -- ) BELOW + TEMPLATE C! ;
FAST: IDOL-OR-NOT \ a room beside the way: 10 is the idol's
  IDOL C@ 0<> RMY C@ 3 = OR IF 1 9 ONE-OF EXIT THEN
  1 10 ONE-OF  TEMPLATE C@ 10 = IF 1 IDOL C! THEN ;
FAST: CHOOSE \ which template: scrRoomGen
  OPENROOM  K_exit DOORK C!
  RMY C@ IF RMY C@ DUP + DUP + RMX C@ + PATH_ABOVE OF ELSE 255 THEN TYPE_ABOVE C!
  RMY C@ 0= RMX C@ STARTX C@ = AND IF
    K_entrance DOORK C!  0 ROOMSET C!  PTYPE C@ 2 = IF 5 ELSE 1 THEN 4 ONE-OF EXIT THEN
  RMY C@ 3 = RMX C@ ENDX C@ = AND IF
    1 ROOMSET C!  TYPE_ABOVE C@ 2 = IF 2 3 ONE-OF ELSE 3 4 ONE-OF THEN EXIT THEN
  PTYPE C@ 0= IF
    2 ROOMSET C!
    LEVEL C@ 1 = ALTAR C@ 0<> OR 0= IF 16 BELOW 0= IF 1 ALTAR C!  11 TEMPLATE C! EXIT THEN THEN
    IDOL-OR-NOT EXIT THEN
  PTYPE C@ 1 = IF 3 ROOMSET C!  1 12 ONE-OF EXIT THEN
  PTYPE C@ 3 = IF 4 ROOMSET C!  1 8 ONE-OF EXIT THEN
  PTYPE C@ 2 = IF 9 ROOMSET C!  1 TYPE_ABOVE C@ 2 = IF 8 ELSE 12 THEN ONE-OF EXIT THEN
  PTYPE C@ 7 = IF 9 ROOMSET C!  4 9 ONE-OF EXIT THEN
  PTYPE C@ 7 U< 0= IF PTYPE C@ 1- ROOMSET C!  1 1 ONE-OF EXIT THEN   \ snake pit
  PTYPE C@ 1+ ROOMSET C!                                             \ a shop
  7 BELOW 1+ DUP SHOPT C! HSHOP C!  SHOPT C@ 7 = IF 1 DAMSEL C! THEN
  SHOPT C@ 5 U< IF 0 ELSE SHOPT C@ 5 - THEN TEMPLATE C! ;            \ 6 and 7 have rooms of their own
CODE SPREAD \ one template from SRCP to BUF; SRCP moves on. A byte: a letter, and 32 times how many more of it
  ldx #0
l: ldy #0
  lda (SRCP),y
  inc SRCP
  bne a1
  inc SRCP+1
a1: tay
  lsr a
  lsr a
  lsr a
  lsr a
  lsr a
  sta T
  tya
  and #$1F
r: sta BUF,x
  inx
  dec T
  bpl r
  cpx #80
  bcc l
  rts
END-CODE
CODE UNPACK \ some templates have two versions, one behind the other
  stx SAVEX
  ldy ROOMSET
  clc
  lda SETBASE,y
  adc TEMPLATE
  tay
  lda ROOMS,y
  sta SRCP
  lda ROOMS+ROOMSHIGH,y
  cmp #$C0
  bcc two
  sta SRCP+1
  jsr SPREAD
  jmp out
two: adc #$20
  sta SRCP+1
  jsr SPREAD
  ldy #IN2
  jsr CHANCE
  bcc out
  jsr SPREAD
out: ldx SAVEX
  rts
END-CODE
CODE PATCH \ A = number of a patch: its 5x3 cells into BUF from CELLNR on
  sta $5205
  lda #15
  sta $5206
  clc
  lda $5205
  adc #<PATCHES
  sta SRCP
  lda $5206
  adc #>PATCHES
  sta SRCP+1
  txa
  pha
  ldx CELLNR
  ldy #0
c: lda (SRCP),y
  sta BUF,x
  inx
  iny
  cpy #5
  beq row
  cpy #10
  beq row
  cpy #15
  bne c
  pla
  tax
  rts
row: txa
  clc
  adc #5
  tax
  bne c
END-CODE
PRIM PATCH A-
FAST: PATCH-ALL \ scrRoomGen 261-347: the letters 5, 6 and 8, maybe over cells yet to be looked at
  0 CELLNR C! BEGIN
    CELLNR C@ BUF OF LETTER C!
    LETTER C@ C_5 U< 0= IF
      LETTER C@ C_5 - TK C!  TK C@ PATCH_COUNT OF BELOW  TK C@ PATCH_FROM OF + PATCH THEN
    CELLNR C@ 1+ CELLNR C!  CELLNR C@ 80 = UNTIL ;
FAST: ANYBRICK \ object oBrick, event 0_0
  L_sBrick SELF LOOK!
  IN10 CHANCE IF L_sBrick2 SELF LOOK! THEN
  0 WALLTYPE C!  INSIDE ;
PRIM ANYBRICK -
FAST: BRICK ( kind -- ) SELF KIND! ANYBRICK ;
FAST: EARTH   SELF OPEN? IF IN10 CHANCE IF L_sBlock K_block SOLIDPUT ELSE K_brick BRICK THEN THEN ;
PRIM EARTH -
FAST: DOOR \ first the brick below; nothing breaks the one below the exit
  DOWN  DOORK C@ K_entrance = IF K_brick ELSE K_border THEN BRICK  UP
  DOORK C@ K_entrance = DOORWAY ;
FAST: COMMON \ the letters that most cells have
  C_1 LETTER? IF EARTH EXIT THEN
  C_2 LETTER? IF IN2 CHANCE IF EARTH THEN EXIT THEN
  C_L LETTER? IF L_sLadder K_ladder SOFTPUT EXIT THEN
  C_P LETTER? IF L_sLadderTop K_ladderTop SOFTPUT EXIT THEN
  C_7 LETTER? IF IN3 CHANCE IF L_sSpikes K_spikes SOFTPUT THEN EXIT THEN
  C_4 LETTER? IF IN4 CHANCE IF L_sPushBlock K_pushBlock SOLIDPUT THEN EXIT THEN
  C_wall LETTER? IF SELF OPEN? IF IN10 CHANCE IF L_sBlock K_shopBlock SOLIDPUT ELSE K_shopBrick BRICK THEN THEN EXIT THEN
  C_b_ LETTER? IF L_sSmooth K_shopSmooth SOLIDPUT EXIT THEN
  DOOR ;
FAST: FILL ( -- f ) NEXT-RARE ;

\ --- the rare letters ---
CODE SOLID! ( look kind -- )
  ldy #SELF
  lda 0,x
  sta (KB),y
  lda 2,x
  sta (LB),y
  inx
  inx
  inx
  inx
  rts
END-CODE
CODE PICTURE ( look w h stride -- ) \ w x h cells behind everything; stride: its width in the art
  stx SAVEX
  lda 6,x
  sta TL
  lda 4,x
  sta TW
  lda 2,x
  sta TK
  lda 0,x
  sta VEC
r: ldy #SELF
  ldx #0
c: lda (KB),y
  bne skip
  txa
  clc
  adc TL
  sta (LB),y
skip: iny
  inx
  cpx TW
  bcc c
  lda TL
  adc VEC            \ carry is set
  sbc #0
  sta TL
  jsr DOWN
  dec TK
  bne r
  lda SAVEX
  clc
  adc #8
  tax
  rts
END-CODE
FAST: BRICKHERE  K_brick BRICK ;
: BLOCK    ( look kind dx dy -- ) AT-CELL SOLID! ;
: RARE \ what LETTER stands for
  C_A IS? IF L_sAltarLeft K_altarLeft 0 0 BLOCK  L_sAltarRight K_altarRight 1 0 BLOCK EXIT THEN
  C_x_ IS? IF
    L_sSacAltarLeft K_sacAltarLeft 0 0 BLOCK  L_sSacAltarRight K_sacAltarRight 1 0 BLOCK
    -1 -3 AT-CELL L_bgKaliBody 4 4 4 PICTURE
    1 -4 AT-CELL T_kaliHead 1 3 RAND THING! EXIT THEN
  C_I IS? IF 1 0 AT-CELL T_goldIdol 0 THING!  COL C@ IDOLC C!  ROW C@ IDOLR C! EXIT THEN
  C_B IS? IF
    1 0 AT-CELL T_giantTikiHead 0 THING!
    0 2 AT-CELL L_bgTiki 2 4 2 PICTURE
    2 2 AT-CELL L_bgTikiArms 0 2 RAND + 1 1 1 PICTURE
    -1 2 AT-CELL L_bgTikiArms 3 + 0 2 RAND + 1 1 1 PICTURE EXIT THEN
  C_Q IS? IF SHOPT C@ 6 = IF L_bgDiceSign 3 2 3 PICTURE THEN EXIT THEN
  C_W IS? IF HSTATE C@ 48 AND IF L_bgWanted HHERO C@ DUP + + 2 2 6 PICTURE THEN EXIT THEN
  C_ice IS? IF L_sIceBlock K_shopSolid SOLID! EXIT THEN
  C_k_ IS? IF SHOPT C@ SHOPLOOK K_sign SOLID! EXIT THEN
  C_l_ IS? IF DAMSEL C@ IF T_lampRed ELSE T_lamp THEN 0 THING! EXIT THEN
  C_K IS? IF T_shopkeeper SHOPT C@ THING! EXIT THEN
  C_i_ IS? IF SHOP-ITEM 1 THING! EXIT THEN
  C_q_ IS? IF 1 6 RAND DROP PRIZE? 2 THING! EXIT THEN
  C_d_ IS? IF T_dice 1 6 RAND THING! EXIT THEN
  C_D IS? IF T_damsel 1 THING! EXIT THEN
  C_s_ IS? IF IN10 ODDS? IF T_snake 0 THING! ELSE IN2 ODDS? IF BRICKHERE THEN THEN EXIT THEN
  C_S IS? IF T_snake 0 THING! EXIT THEN
  C_T IS? IF T_rubyBigCenter 0 THING! EXIT THEN
  C_M IS? IF BRICKHERE T_mattockCenter 0 THING! THEN ;
: MAKE-ROOM
  CHOOSE UNPACK PATCH-ALL OPENROOM
  BEGIN FILL WHILE  CENTRE RARE  0 0 AT-CELL  REPEAT ;
: ROOMS-ALL
  0 RMY C! BEGIN
    0 RMX C! BEGIN MAKE-ROOM  RMX C@ 1 + DUP RMX C! 4 = UNTIL
    RMY C@ 1 + DUP RMY C! 4 =
  UNTIL ;

\ --- what kind of level: scrInitLevel 194-226 ---
FAST: DIG ( -- ) \ a pit through three free rooms, or four from the top. PN is the first
  1 PIT C!  7 PN C@ PATH OF!  8 PN C@ PATH1 OF!
  PN C@ 4 U< IF PN C@ PATH3 OF 0= IF 8 PN C@ PATH2 OF!  9 PN C@ PATH3 OF! EXIT THEN THEN
  9 PN C@ PATH2 OF! ;
FAST: SNAKES
  0 PN C! BEGIN
    PN C@ PATH OF 0= IF PN C@ PATH1 OF 0= IF PN C@ PATH2 OF 0= IF PITS CHANCE IF DIG EXIT THEN THEN THEN THEN
    PN C@ 1+ PN C!  PN C@ 8 = UNTIL ;
FAST: EYE? ( -- f ) \ does this level have the Udjat eye? Never the first, the fourth if none had it
  LEVEL C@ 2 = IF IN3 CHANCE EXIT THEN
  LEVEL C@ 3 = IF IN2 CHANCE EXIT THEN
  LEVEL C@ 1 = 0= ;
FAST: FATE
  LEVEL C@ 1 = 0= HSTATE C@ 6 AND 0= AND IF
    DARKNESS CHANCE IF 1 DARK C!  HSTATE C@ 2 OR HSTATE C! THEN THEN
  HSTATE C@ 1 AND 0= IF EYE? IF 1 UDJAT C! THEN THEN
  IN6 CHANCE IF 1 GENSPIDER C! THEN
  LEVEL C@ BOFF C!  8 CHESTODDS C!  0 CHEST C! ;

\ --- blocks that are too near to a door or the idol ---
CODE MARKROW \ A cells of row ROW, from P0 left of COL on
  sta TK
  lda ROW
  cmp #34
  bcs out
  jsr AIM
  sec
  lda #SELF
  sbc P0
  tay
l: lda #1
  ora (MB),y
  sta (MB),y
  iny
  dec TK
  bne l
out: rts
END-CODE
PRIM MARKROW BA-
FAST: AROUND ( -- ) \ 5x5 cells
  ROW C@ 2 - ROW C!  5 TL C!
  BEGIN 2 5 MARKROW  ROW C@ 1+ ROW C!  TL C@ 1- TL C!  TL C@ 0= UNTIL ;
FAST: NO-ENTRY
  HSTART C@ COL C!  HSTARTROW C@ ROW C!  AROUND
  HEND C@ COL C!  HENDROW C@ ROW C!  AROUND
  IDOL C@ IF
    IDOLC C@ COL C!  IDOLR C@ IDOL_UP - ROW C!  0 TL C!
    BEGIN TL C@ IDOL_LEFT OF TL C@ IDOL_WIDE OF MARKROW  ROW C@ 1+ ROW C!  TL C@ 1+ TL C!  TL C@ IDOL_ROWS = UNTIL
  THEN ;

\ --- inhabitants: scrTreasureGen and scrEntityGen, for one solid block ---
FAST: ALCOVE \ closed on three sides
  IN5 CHANCE IF WEBUP EXIT THEN
  UDJAT C@ 0<> CHEST C@ 0= AND IF
    CHESTODDS C@ BELOW 0= IF T_lockedChest CHEST C!  T_lockedChest PUTABOVE EXIT THEN
    CHESTODDS C@ 1- CHESTODDS C! EXIT THEN
  IN_ALCOVE CHAIN ;
PRIM ALCOVE -
FAST: TREASURES  SELF MARKS 1 AND 0= BARE-ABOVE? AND IF HOARD THEN ;
PRIM TREASURES -
FAST: HANGING \ below the block: PUT puts it there
  GENSPIDER C@ 0<> SPIDER C@ 0= AND BLWR OPEN? AND BLW2R OPEN? AND IF
    IN40 CHANCE IF
      2 SPIDER C!  2 BLWR MARK  BLW2 WEB  BLW2R WEB  T_giantSpiderHang PUT EXIT THEN THEN
  DARK C@ IF
    IN60 CHANCE IF T_lamp PUT EXIT THEN
    IN40 CHANCE IF 21 BELOW 10 + EXTRA C!  T_scarab PUT EXIT THEN THEN
  IN60 CHANCE IF T_bat PUT EXIT THEN
  IN80 CHANCE IF T_spiderHang PUT THEN ;
PRIM HANGING -
FAST: ALTAR? ( -- f ) SELF KIND DUP K_sacAltarLeft = SWAP K_sacAltarRight = OR ;
FAST: INHABIT
  ROW C@ 2 U< IF EXIT THEN
  ALTAR? 0= IF TREASURES THEN
  ROW C@ BEASTROW C@ U< IF EXIT THEN
  ROW C@ 30 U< BLW OPEN? AND BLW MARKS 2 AND 0= AND BLW2 OPEN? AND IF
    ROW C@ 1+ ROW C!  HANGING  ROW C@ 1- ROW C! THEN
  ABV SOLID? IF EXIT THEN
  IN60 CHANCE IF T_snake PUTABOVE EXIT THEN
  IN800 CHANCE IF T_caveman PUTABOVE THEN ;
PRIM INHABIT -

\ --- arrow traps, scrEntityGen ---
FAST: NEAR-START? ( -- f ) \ within 48 pixels of the entrance, or 144 in its row
  COL C@ HSTART C@ - 255 AND CABS TK C!  ROW C@ HSTARTROW C@ - 255 AND CABS TL C!
  TL C@ 0= IF TK C@ 9 U< EXIT THEN
  TL C@ 3 U< IF TK C@ 3 U< EXIT THEN
  TL C@ 3 = TK C@ 0= AND ;
FAST: TRAP
  SELF KIND K_block = 0= IF EXIT THEN
  IN4 CHANCE 0= IF EXIT THEN
  NEAR-START? IF EXIT THEN
  RIGHT SOLID? IF
    LEFT OPEN? 83 OPEN? AND IF
      DARK C@ IF L_sArrowTrapLeftLit ELSE L_sArrowTrapLeft THEN K_arrowLeft SOLIDPUT RUBBLE THEN EXIT THEN
  LEFT SOLID? 87 OPEN? AND 88 OPEN? AND IF
    DARK C@ IF L_sArrowTrapRightLit ELSE L_sArrowTrapRight THEN K_arrowRight SOLIDPUT RUBBLE THEN ;

\ --- scrSetupWalls ---
FAST: GRAVEL \ on the cell above
  L_bgCaveTop TWO_THIRDS CHANCE 0= IF 1+ THEN  ABV KIND 0= IF ABV LOOK! ELSE DROP THEN ;
PRIM GRAVEL -
FAST: WALL
  SELF BRICK? 0= IF EXIT THEN
  ABV BRICK? 0= IF BLW BRICK? IF L_sCaveUp ELSE L_sCaveUp2 THEN SELF LOOK!  GRAVEL EXIT THEN
  BLW BRICK? 0= IF L_sBrickDown SELF LOOK! THEN ;
FAST: PUSHY \ a block on a brick may become a push block
  SELF KIND DUP K_block = SWAP K_shopBlock = OR BLW BRICK? AND IF
    IN4 CHANCE IF L_sPushBlock K_pushBlock SOLIDPUT RUBBLE THEN THEN ;

\ --- all solid blocks of the rooms, in the order in which they were made ---
CODE VISIT
  jmp (VEC)
END-CODE
PRIM VISIT -
FAST: DOOR? ( -- f ) SELF KIND DUP K_entrance = SWAP K_exit = OR ;
FAST: WALK-ROOM
  255 SKIPCELL C!
  BEGIN NEXTCELL WHILE
    SELF SOLID? IF CELLNR C@ SKIPCELL C@ = 0= IF VISIT THEN
    ELSE DOOR? IF CELLNR C@ 10 + SKIPCELL C!  DOWN VISIT UP THEN THEN      \ the brick below a door is older
  REPEAT ;
PRIM WALK-ROOM -
FAST: WALK
  0 RMY C! BEGIN 0 RMX C! BEGIN
    OPENROOM
    SHOPSTOO C@ 0<>  PTYPE C@ 4 = PTYPE C@ 5 = OR 0=  OR IF
      0 RMX C@ STARTX C@ = IF DROP RMY C@ IF 10 ELSE 99 THEN THEN BEASTROW C!   \ none in the first room, nor on the floor below it
      WALK-ROOM THEN
    RMX C@ 1+ RMX C!  RMX C@ 4 = UNTIL
  RMY C@ 1+ RMY C!  RMY C@ 4 = UNTIL ;
PRIM WALK -
CODE BLOCKS ( xt -- ) \ it is called for each of them
  clc
  lda 0,x
  adc #2
  sta VEC
  lda 1,x
  adc #0
  sta VEC+1
  inx
  inx
  jmp WALK
END-CODE
CODE STAND_IN \ point at a cell that has a solid block above it to the left, and nothing else
  ldy #101
  lda #0
c: sta FAKE,y
  dey
  bpl c
  lda #K_border
  sta FAKE+ABVL
  lda #<FAKE
  sta KB
  sta MB
  lda #>FAKE
  sta KB+1
  sta MB+1
  rts
END-CODE
PRIM STAND_IN -
FAST: INHABIT-FLOOR \ of the border only the floor has room above it, and one block outside, in column 42
  33 ROW C!  1 COL C!  AIM  BEGIN INHABIT STEP COL C@ 41 = UNTIL
  42 COL C!  STAND_IN  HEND C@ 40 U< HENDROW C@ 31 U< OR 0= IF 1 SELF MARK THEN  INHABIT ;
: INHABIT-ALL  INHABIT-FLOOR  0 SHOPSTOO C!  ['] INHABIT BLOCKS ;
FAST: BORDER-WALLS
  0 ROW C!   1 COL C!  AIM  BEGIN BLW BRICK? 0= IF L_sBrickDown SELF LOOK! THEN      STEP COL C@ 41 = UNTIL
  33 ROW C!  1 COL C!  AIM  BEGIN ABV BRICK? 0= IF L_sCaveUp SELF LOOK! GRAVEL THEN  STEP COL C@ 41 = UNTIL
  RANDOM ;                                                           \ the block outside
: WALLS  BORDER-WALLS  1 SHOPSTOO C!  ['] WALL BLOCKS  ['] PUSHY BLOCKS ;

FAST: SPECK ( n place -- ) \ picture PN and n, only on the plain wall
  DUP KIND 0= OVER LOOK L_PLAIN U< AND IF SWAP PN C@ + SWAP LOOK! ELSE 2DROP THEN ;
FAST: SPECKS \ scrInitLevel 250-303: 20 pictures of 2x2 cells
  20 CELLNR C! BEGIN
    2 BELOW DUP + L_bgExtras + PN C!  42 BELOW 1+ COL C!  33 BELOW 1+ ROW C!
    COL C@ 42 = 0= IF
      AIM  0 SELF SPECK  COL C@ 41 = 0= IF 1 RIGHT SPECK THEN
      ROW C@ 33 = 0= IF 4 BLW SPECK  COL C@ 41 = 0= IF 5 BLWR SPECK THEN THEN THEN
    CELLNR C@ 1- CELLNR C!  CELLNR C@ 0= UNTIL ;

\ --- scrEntityGen 85-194: locked chest and key ---
FAST: UDJATCHEST \ no alcove won it: beside the exit, 2 cells further if there is a wall, spikes, a chest or treasure
  HEND C@ 1- COL C!  HENDROW C@ ROW C!  AIM
  SELF SOLID? SELF KIND K_spikes = OR
  FIRSTITEM BEGIN NEXTITEM WHILE
    1 ITEM COL C@ = 2 ITEM ROW C@ = AND IF
      0 ITEM T_chest = 0 ITEM TREASURE OF 1 = OR IF DROP -1 THEN THEN
  REPEAT
  IF COL C@ 2 + COL C! THEN
  T_lockedChest CHEST C!  T_lockedChest PUT ;
FAST: IN-WALL? ( -- f ) \ outside is open
  COL C@ 42 = IF 0 EXIT THEN  AIM SELF SOLID? ;
FAST: UDJATKEY \ the first treasure in the open becomes the key; while TL is not 0, each has only 1 chance in 8
  FIRSTITEM
  BEGIN NEXTITEM WHILE
    0 ITEM TREASURE OF TK C!
    TK C@ IF
      TL C@ 0= IF 0 ELSE IN8 CHANCE 0= THEN 0= IF
        2 ITEM ROW C!  1 ITEM COL C!
        IN-WALL? 0= IF
          255 1 ITEM!                                                \ SIFT drops it
          1 KEY C!  HSTATE C@ 1 OR HSTATE C!
          TK C@ 1 = IF T_key ELSE T_keyCenter THEN PUT EXIT THEN THEN THEN
  REPEAT ;
PRIM UDJATCHEST -  PRIM UDJATKEY -
FAST: UDJAT-EYE
  UDJAT C@ 0= IF EXIT THEN  CHEST C@ 0= IF UDJATCHEST THEN
  7 TL C! BEGIN UDJATKEY  KEY C@ IF EXIT THEN  TL C@ 1- TL C!  TL C@ 255 = UNTIL ;

\ --- the end ---
CODE UNMARK \ the list ends with a type 0, and a solid kind loses bit 7
  stx SAVEX
  ldy #3
  lda #0
z: sta (LISTP),y
  dey
  bpl z
  ldx #0
m:
  .rep 6
  lda KPLANE+I*238,x
  and #$7F
  sta KPLANE+I*238,x
  .end
  inx
  bne m
  ldx SAVEX
  rts
END-CODE
FAST: REPORT
  0 HFLAGS C!
  DARK C@   IF   1 HFLAGS C@ OR HFLAGS C! THEN
  PIT C@    IF   2 HFLAGS C@ OR HFLAGS C! THEN
  IDOL C@   IF   4 HFLAGS C@ OR HFLAGS C! THEN
  ALTAR C@  IF   8 HFLAGS C@ OR HFLAGS C! THEN
  DAMSEL C@ IF  16 HFLAGS C@ OR HFLAGS C! THEN
  SPIDER C@ IF  32 HFLAGS C@ OR HFLAGS C! THEN
  CHEST C@  IF  64 HFLAGS C@ OR HFLAGS C! THEN
  KEY C@    IF 128 HFLAGS C@ OR HFLAGS C! THEN ;

\ Three phases in two banks: gen.sh builds this file twice, each time with only the words it needs.
\ The level head, the planes and the zero page carry the work from one to the next.
: PHASE1
  HLEVEL C@ 1 = IF HSTATE C@ 253 AND HSTATE C! THEN  0 HSHOP C!  34 HROWS C!
  BLANK SEED WALLPAPER BORDER  MAKE-PATH SNAKES MAKE-SHOP ;
: PHASE2  ROOMS-ALL ;
: PHASE3
  FATE NO-ENTRY INHABIT-ALL UDJAT-EYE  ['] TRAP BLOCKS  FLARES WALLS SPECKS GUARD SIFT UNMARK REPORT ;
