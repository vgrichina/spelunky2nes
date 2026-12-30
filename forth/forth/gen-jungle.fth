\ gen-jungle.fth: levels 5-8 with lake, graveyard and black market. After gen-areas.fth, which has the map
\ of the RAM, gen-rules.fth, gen-shared.fth and gen-plants.fth. The way is in gen-way.fth, the templates are in gen-plan.fth.
\ Same order of rolls as reference/gen-jungle.js; J1-J7 are the quirks listed at its head. O_ and a line of the GML are odds.
\ Q_lush, Q_lushB (nothing breaks it), Q_lushS (of a shop), Q_temple, Q_templeB, Q_tree: 80-85.
FAST-WORDS ../forth/gen-words.fth
FAST-WORDS ../forth/gen-area-words.fth

\ --- bank 33: rooms, scrRoomGen2 and scrRoomGenMarket. The plan of each is made in bank 34, gen-plan.fth ---
FAST: LUSH   Q_lush 0 WALL ;
FAST: WATER  L_sWater Q_water SOFTPUT ;
FAST: STONE \ EACH-MARKED finds it by the mark of its block in the list
  WBLK C@ MASKS OF 2 OR WBLK C@ MASKS OF!  Q_temple TEMPLES C!  Q_temple 3 WALL ;
FAST: SPIKES L_sSpikes Q_spikes SOFTPUT ;
PRIM LUSH -  PRIM WATER -  PRIM STONE -  PRIM SPIKES -
FAST: DOOR \ first the block below; nothing breaks the one below the exit
  DOWN  DOORK C@ Q_entrance = IF Q_lush ELSE Q_lushB THEN 0 WALL  UP  DOORK C@ Q_entrance = DOORWAY ;
FAST: COMMON \ the letters that most cells have
  C_1 LETTER? IF SELF OPEN? IF LUSH THEN EXIT THEN
  C_w_ LETTER? IF WATER EXIT THEN
  C_2 LETTER? IF O_two CHANCE IF SELF OPEN? IF LUSH THEN THEN EXIT THEN
  C_L LETTER? IF L_sVine Q_vine SOFTPUT EXIT THEN
  C_3 LETTER? IF SELF OPEN? IF O_three CHANCE IF WATER ELSE LUSH THEN THEN EXIT THEN
  C_7 LETTER? IF O_seven CHANCE IF SPIKES THEN EXIT THEN
  C_pool LETTER? IF WATER O_J388 CHANCE IF LUSH THEN EXIT THEN
  C_wall LETTER? IF SELF OPEN? IF Q_lushS 0 WALL THEN EXIT THEN
  C_b_ LETTER? IF L_sLushSmooth Q_shopSmooth SOLIDPUT EXIT THEN
  C_v_ LETTER? IF WATER LUSH EXIT THEN
  C_t_ LETTER? IF SELF OPEN? IF STONE THEN EXIT THEN
  C_r_ LETTER? IF SELF OPEN? IF O_J341 CHANCE IF STONE ELSE LUSH THEN THEN EXIT THEN
  C_G LETTER? IF L_sLadder Q_ladder SOFTPUT EXIT THEN
  C_H LETTER? IF L_sLadderTop Q_ladderTop SOFTPUT EXIT THEN
  C_s_ LETTER? IF SPIKES EXIT THEN
  C_4 LETTER? IF L_sPushBlock Q_pushBlock SOLIDPUT EXIT THEN
  C_B LETTER? IF L_sSkullBlock Q_trapBlock SOLIDPUT EXIT THEN
  C_T LETTER? IF TREE EXIT THEN
  DOOR ;
FAST: FILL ( -- f ) NEXT-RARE ;
FAST: JAWS   WATER  8 BLW MARK  T_jaws SELF BEAST ;                 \ 26 pixels high
: RELIC      ( type -- ) 1 0 AT-CELL 0 THING!  0 IDOLMARKS ;
: RARE \ what LETTER stands for
  FURNITURE
  C_l_ IS? IF DAMSEL C@ MKT C@ 0 = AND IF T_lampRed ELSE T_lamp THEN 0 THING! EXIT THEN
  C_u_ IS? C_z_ IS? OR IF T_dice 1 6 RAND THING! EXIT THEN
  C_A IS? IF T_ankh 1 THING! EXIT THEN
  C_J IS? IF JAWS EXIT THEN
  C_p_ IS? IF J492A J492Z RAND DROP T_fakeBones 0 THING! EXIT THEN
  C_I IS? IF T_goldIdol RELIC EXIT THEN
  C_C IS? IF T_crystalSkull RELIC EXIT THEN
  C_x_ IS? IF SACRIFICE THEN ;
: PHASE-FILL
  OPENROOM  BEGIN FILL WHILE  CENTRE RARE  0 0 AT-CELL  REPEAT
  LASTROOM? IF PRUNE-ALL ELSE ANOTHER THEN ;

\ --- bank 37: inhabitants, scrInitLevel 186-226 and scrEntityGen 173-337 ---
FAST: MARKET-HERE? ( -- f ) \ is the way into the black market in this level? In the third at the latest
  HSTATE2 C@ 1 AND IF 0 EXIT THEN
  LEVEL C@ 5 = IF O_I189 CHANCE EXIT THEN
  LEVEL C@ 6 = IF O_I190 CHANCE EXIT THEN
  LEVEL C@ 7 = ;
FAST: FATE
  HSTATE C@ 6 AND 0= IF DARKNESS CHANCE IF
    HSTATE C@ 2 OR HSTATE C!  MKT C@ 0= IF 1 DARK C! THEN THEN THEN
  MARKETCHANCE MCH C!  MARKET-HERE? IF 1 GENM C! THEN
  LEVEL C@ 5 - CEM C@ IF 4 OR THEN BOFF C! ;                       \ which odds of bones

FAST: GOOD-IN-GRAVE ( type -- ) ROW C@ 1+ ROW C!  PUT ;
FAST: GRAVE \ a gravestone on this block, and what lies in the block
  SELF KIND Q_temple U< 0= ABV SOLID? OR IF EXIT THEN
  ABV KIND 1- 255 AND Q_exit U< IF EXIT THEN                        \ a door
  O_E184 CHANCE 0= IF EXIT THEN
  SEAM IF EXIT THEN
  SELF MARKS 4 AND SK C!                                            \ a gem in the block?
  UP  5 BELOW GRAVE_LOOK OF Q_grave SOLIDPUT
  O_E188 CHANCE IF L_sGraveAsh SELF LOOK!  T_shotgunCenter GOOD-IN-GRAVE EXIT THEN   \ J1
  SK C@ IF EXIT THEN
  O_E198 CHANCE IF T_goldNugget GOOD-IN-GRAVE EXIT THEN
  O_E199 CHANCE IF T_sapphireBigCenter GOOD-IN-GRAVE EXIT THEN
  O_E200 CHANCE IF T_emeraldBigCenter GOOD-IN-GRAVE EXIT THEN
  O_E201 CHANCE IF T_rubyBigCenter GOOD-IN-GRAVE THEN ;

\ One solid block, SK, with ABOVE over it, in four parts
FAST: BIG-TREES \ a picture on the wall above
  O_E210 CHANCE IF 0 UPPER? ABV SOLID? OR 0= IF
    ROW C@ 2 - ROW C! AIM  P_TREES PIC  ROW C@ 2 + ROW C! AIM THEN THEN ;
FAST: ALTAR? ( -- f ) SK C@ DUP Q_sacAltarLeft = SWAP Q_sacAltarRight = OR ;
FAST: MARKET-DOOR \ nothing breaks the block below it
  HSTATE2 C@ 1 OR HSTATE2 C!  HFLAGS2 C@ 8 OR HFLAGS2 C!
  SK C@ Q_tree U< IF
    SK C@ Q_temple U< IF Q_lushB ELSE Q_templeB THEN SK C!  SK C@ SELF KIND!
    SELF WET? IF 2 SELF MARK THEN THEN                              \ a border has no wet kind: its water goes to the list
  ROW C@ 1- ROW C!  COL C@ DOORC C!  ROW C@ DOORR C!
  T_xMarket PUT  NEARDOOR  ROW C@ 1+ ROW C!  AIM ;
FAST: UNDERGROUND? ( -- f ) \ y > 32, something above, and the way is not made yet
  3 UPPER? 0=  127 ABOVE C@ U< AND  GENM C@ 0<> AND  HSTATE2 C@ 1 AND 0= AND ;
FAST: UNFIT? ( -- f ) ABOVE C@ DUP Q_tree = OVER Q_lushB = OR SWAP Q_templeB = OR ALTAR? OR ;
FAST: MARKET-WAY \ GENM = 1: 1 in MCH. 2: that would be below zero, which always wins
  UNFIT? 0= IF
    GENM C@ 1 = IF MCH C@ BELOW 0= ELSE RANDOM -1 THEN IF MARKET-DOOR EXIT THEN THEN
  MCH C@ IF MCH C@ 1- MCH C! ELSE 2 GENM C! THEN ;                  \ J3
FAST: ON-DOOR? ( -- f ) COL C@ DOORC C@ =  ROW C@ DOORR C@ = AND ;
FAST: TORCH? ( -- f ) \ in the dark, not in water
  DARK C@ 0= IF 0 EXIT THEN
  0 UPPER? 0= IF ABV2 WET? IF 0 EXIT THEN THEN
  O_E235 CHANCE ;
FAST: POINTED \ a torch, or this block becomes a spear trap
  SK C@ Q_tree = ALTAR? OR  ROW C@ 0= OR  127 ABOVE C@ U< OR IF EXIT THEN
  ROOF?  ABV MARKS 8 AND 0<> OR  LEFT SOLID? RIGHT SOLID? AND OR  BLW OPEN? OR IF EXIT THEN
  ON-DOOR? IF EXIT THEN
  AWAY 0= IF EXIT THEN
  TORCH? IF ROW C@ 2 - ROW C!  T_tikiTorch PUT  ROW C@ 2 + ROW C!  EXIT THEN
  O_E239 CHANCE IF SEAM 0= IF SPEARS THEN THEN ;
FAST: HANGING \ below the block
  ROW C@ 4 + 255 AND HROWS C@ U< 0= IF EXIT THEN
  BLW SOLID? BLW2 SOLID? OR IF EXIT THEN
  BLW WET? BLW2 WET? OR IF EXIT THEN
  DARK C@ IF O_E271 CHANCE IF 21 BELOW 10 + EXTRA C!  T_scarab BLW BEAST EXIT THEN THEN
  CEM C@ IF O_E272C ELSE O_E272 THEN CHANCE IF T_bat BLW BEAST THEN ;
FAST: FACED  ( type -- ) FACING ABV BEAST ;
FAST: STANDING \ on the block
  2 UPPER? ABV SOLID? OR IF EXIT THEN
  CEM C@ IF
    O_E282 CHANCE IF T_zombie FACED EXIT THEN
    O_E283 CHANCE IF T_vampire ABV BEAST THEN EXIT THEN
  ABV WET? IF
    O_E294 CHANCE IF T_fireFrog FACED EXIT THEN
    O_E295 CHANCE IF T_frog FACED THEN EXIT THEN
  O_E289 CHANCE IF MKT C@ 0<> ROW C@ 7 AND 0= AND 0= IF T_manTrap ABV BEAST EXIT THEN THEN   \ none beside the shopkeepers
  O_E290 CHANCE IF T_caveman ABV BEAST EXIT THEN
  O_E291 CHANCE IF T_fireFrog FACED EXIT THEN
  O_E292 CHANCE IF T_frog FACED THEN ;
PRIM MARKET-WAY -  PRIM POINTED -  PRIM HANGING -  PRIM STANDING -
FAST: DENIZENS
  BIG-TREES  INSHOP IF EXIT THEN
  SELF KIND SK C!  ABV KIND ABOVE C!
  UNDERGROUND? IF MARKET-WAY ELSE POINTED THEN
  ALTAR? 0= IF TREASURES THEN
  COL C@ ROOMCOL OF STARTX C@ =  10 UPPER? AND IF EXIT THEN         \ none in the first room, nor on the floor below it
  HANGING STANDING ;
FAST: MONKEY O_E323 CHANCE IF FACING T_monkey PUT THEN ;
FAST: FISH
  SELF SOLID? IF EXIT THEN
  O_E330 CHANCE IF
    CEM C@ IF T_deadFish PUT EXIT THEN
    O_piranha CHANCE IF 1 EXTRA C! THEN  T_piranha PUT THEN ;
: INHABIT
  DOORMARKS  CEM C@ IF ['] GRAVE 0 EACH-OF THEN  ['] DENIZENS 0 EACH-OF  ['] MONKEY Q_vine EACH-OF
  WATERS C@ IF ['] FISH Q_water EACH-OF THEN ;

\ --- the same bank: scrSetupWalls and the end ---
HEX
CODE SHADE \ A = which look of water, at offset Y
  asl a
  asl a
  asl a
  asl a
  sta T
  lda (MB),y
  and #$8F
  ora T
  sta (MB),y
  rts
END-CODE
CODE CLIMBABLE \ is a vine or ladder at offset Y, ROW + A? carry set
  sta TW
  lda (KB),y
  cmp #Q_vine
  beq yes
  cmp #Q_ladder
  beq yes
  lda (MB),y
  and #2
  beq no
  clc
  lda ROW
  pha
  adc TW
  sta ROW
  lda #Q_vine
  ldy #0
  jsr SEEK
  bcs a1
  lda #Q_ladder
  ldy #0
  jsr SEEK
a1: pla
  sta ROW
  rts
no: clc
yes: rts
END-CODE
DECIMAL
FAST: SURFACE \ TOPROWS wants to know the first and last row that has some
  ROW C@ TOPS C@ U< IF ROW C@ TOPS C! THEN
  ROW C@ TOPEND C@ U< 0= IF ROW C@ TOPEND C! THEN
  1 SELF SHADE ;
FAST: WATERLOOK
  ABV WET? 0= ABV SOLID? 0= AND IF SURFACE EXIT THEN
  BLW SOLID? BLW WET? 0= AND 0= IF EXIT THEN                        \ only on the ground
  ABV WET? IF ABV2 WET? IF O_W378 CHANCE IF 7 SELF SHADE  6 ABV SHADE EXIT THEN THEN THEN
  4 BELOW 2 + SELF SHADE ;
FAST: VINELOOK \ its two ends
  SELF KIND Q_vine = 0= IF EXIT THEN
  255 ABV CLIMBABLE 0= IF L_sVineSource SELF LOOK! EXIT THEN
  1 BLW CLIMBABLE 0= IF L_sVineBottom SELF LOOK! THEN ;
: WALLS
  ['] LUSHWALL 0 EACH-OF  TEMPLES C@ IF ['] TEMPLEWALL 2 EACH-MARKED THEN
  WATERS C@ IF ['] WATERLOOK Q_water EACH-OF THEN
  ['] VINELOOK Q_vine EACH-OF  ['] BRANCHLOOK Q_treeBranch EACH-OF  TWIGS TOPROWS ;
: PHASE-LIFE FATE INHABIT FLARES WALLS SPECKS GUARD SIFT KINDS SHARED REPORT PLACED ;
