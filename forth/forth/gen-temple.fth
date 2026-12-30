\ gen-temple.fth: levels 13-15 with sacrifice pit, golden door and City of Gold. After gen-areas.fth, which has the map
\ of the RAM, gen-rules.fth, gen-shared.fth and gen-plants.fth. The way is in gen-way.fth, the templates are in gen-plan.fth.
\ Same order of rolls as reference/gen-temple.js; T1-T7 are the quirks listed at its head.
\ Q_temple, Q_templeB (nothing breaks it), Q_templeS (of a shop), Q_ruby, Q_rubyB: 80-84; Q_lush, Q_lushB: 85, 86; Q_block,
\ Q_blockB: 87, 88. Lava is what water is elsewhere: Q_water is its number. In MASKS bit 2 stands for lush walls and trees,
\ 4 for blocks, 8 for stone doors. Other marks: 64 a tomb lord's lower right part, 32 gold bars above, or on spikes: a
\ statue behind them.
FAST-WORDS ../forth/gen-words.fth
FAST-WORDS ../forth/gen-area-words.fth
GENM CONSTANT DOORLESS          \ 1: the golden door is still to come
MCH CONSTANT DOORODDS
MKT CONSTANT LORD               \ 1: a tomb lord may come
BVAR XOC_LOOK  BVAR XOC_NUMBER

\ --- bank 36: rooms, scrRoomGen4. The plan of each is made in bank 34, gen-plan.fth ---
FAST: MASONRY  GOLDCITY? IF L_sGTemple WHAT C@ SOLIDPUT RANDOM ELSE WHAT C@ 0 WALL THEN ;     \ no gems in the City of Gold
PRIM MASONRY -
FAST: STONEPUT ( number -- ) WHAT C!  MASONRY ;
FAST: STONE    Q_temple STONEPUT ;
FAST: SORT     ( mark -- ) WBLK C@ MASKS OF OR  WBLK C@ MASKS OF! ;  \ this block of the list has one of them
FAST: LUSH     2 SORT  Q_lush 3 WALL ;
FAST: LAVA     L_sLava Q_water SOFTPUT  RANDOM ;                     \ RANDOM: when it first spurts
FAST: CUBELOOK ( -- look ) GOLDCITY? IF L_sGoldBlock ELSE L_sPushBlock THEN ;
FAST: CUBE     4 SORT  CUBELOOK Q_block SOLIDPUT ;
PRIM STONE -  PRIM LUSH -  PRIM LAVA -  PRIM CUBE -
FAST: DOOR \ first the block below; nothing breaks the one below the exit
  DOWN  DOORK C@ Q_entrance = IF Q_temple ELSE Q_templeB THEN STONEPUT  UP  DOORK C@ Q_entrance = DOORWAY ;
FAST: COMMON \ the letters that most cells have
  C_1 LETTER? IF SELF OPEN? IF O_T319 CHANCE IF LUSH ELSE O_T320 CHANCE IF CUBE ELSE STONE THEN THEN THEN EXIT THEN
  C_2 LETTER? IF O_T323 CHANCE IF SELF OPEN? IF O_T325 CHANCE IF CUBE ELSE STONE THEN THEN THEN EXIT THEN
  C_w_ LETTER? IF LAVA EXIT THEN
  C_L LETTER? IF L_sLadder Q_ladder SOFTPUT EXIT THEN
  C_R LETTER? IF SELF OPEN? IF Q_ruby STONEPUT THEN EXIT THEN
  C_d_ LETTER? IF LUSH EXIT THEN
  C_wall LETTER? IF SELF OPEN? IF Q_templeS STONEPUT THEN EXIT THEN
  C_b_ LETTER? IF Q_templeS STONEPUT EXIT THEN
  C_3 LETTER? IF SELF OPEN? IF O_T330 CHANCE IF LAVA ELSE STONE THEN THEN EXIT THEN
  C_7 LETTER? IF O_T340 CHANCE IF L_sSpikes Q_spikes SOFTPUT THEN EXIT THEN
  C_4 LETTER? IF O_T341 CHANCE IF CUBELOOK Q_pushBlock SOLIDPUT THEN EXIT THEN
  C_P LETTER? IF L_sLadderTop Q_ladderTop SOFTPUT EXIT THEN
  C_B LETTER? IF RANDOM L_sSkullBlock Q_trapBlock SOLIDPUT EXIT THEN
  C_T LETTER? IF 2 SORT TREE 2 SORT EXIT THEN                        \ it may end in the next block of the list
  DOOR ;
FAST: FILL ( -- f ) NEXT-RARE ;
FAST: LOOT
  O_T366 CHANCE IF T_rubyBig PUT EXIT THEN
  O_T367 CHANCE IF T_sapphireBig PUT EXIT THEN
  O_T368 CHANCE IF T_emeraldBig PUT EXIT THEN
  32 BLW MARK  T_goldBars PUT ;                                      \ they reach to the block below: no other treasure there
FAST: STONEDOOR \ T4: two cells high behind two false walls. It is a block, but no look at a corner finds it
  8 SORT  0 ENTRY  Q_stoneDoor SELF KIND!  Q_stoneDoorLow BLW KIND!
  GOLDCITY? IF L_sGTemple ELSE L_sTemple THEN DUP SELF LOOK! BLW LOOK! ;
FAST: LADY-XOC \ 5x6 blocks
  0 TRIES C!
  BEGIN
    CC C@ COL C!
    BEGIN  AIM  TRIES C@ XOC_LOOK OF TRIES C@ XOC_NUMBER OF SOLIDPUT
      TRIES C@ 1+ TRIES C!  COL C@ 1+ COL C!  COL C@ CC C@ - 255 AND 5 = UNTIL
    ROW C@ 1+ ROW C!  TRIES C@ 30 = UNTIL ;
: RARE \ what LETTER stands for
  C_t_ IS? IF LOOT EXIT THEN                                   \ first: a level can have a hundred
  FURNITURE
  C_l_ IS? IF T_lamp 0 THING! EXIT THEN
  C_p_ IS? IF T_lampRed 0 THING! EXIT THEN
  C_u_ IS? IF T_dice 1 6 RAND THING! EXIT THEN
  C_c_ IS? IF O_T361 ODDS? IF T_chest ELSE T_crate THEN 0 THING! EXIT THEN
  C_x_ IS? IF SACRIFICE EXIT THEN
  C_X IS? IF LADY-XOC EXIT THEN
  C_I IS? IF T_goldIdol RELIC EXIT THEN
  C_both IS? IF T_damsel 0 THING! 1 0 AT-CELL T_goldIdolMiddle 0 THING! IDOL_MIDDLE IDOLMARKS EXIT THEN
  C_C IS? IF L_sPushBlock Q_ceilingTrap SOLID! EXIT THEN
  C_door IS? IF STONEDOOR EXIT THEN
  C_lord IS? IF TOMBLORD THEN ;
: PHASE-FILL
  OPENROOM  BEGIN FILL WHILE  CENTRE RARE  0 0 AT-CELL  REPEAT
  LASTROOM? IF PRUNE-ALL ELSE ANOTHER THEN ;

\ --- bank 39: inhabitants, scrInitLevel 194-226 and scrEntityGen 380-519 ---
FAST: FATE
  NIGHT  1 LORD C!
  LEVEL C@ 13 - BOFF C!                                              \ which odds of bones
  BOFF C@ IF O_E385 CHANCE 0= IF 0 LORD C! THEN THEN
  LEVEL C@ 14 = IF 1 DOORLESS C!  GOLDCHANCE DOORODDS C! THEN ;

CODE HARD \ the kinds from Q_temple to Q_blockB when nothing may break them
  .byte Q_templeB Q_templeB Q_templeB Q_rubyB Q_rubyB Q_lushB Q_lushB Q_blockB Q_blockB
END-CODE
BVAR HARD
FAST: GOLDEN \ the golden door, on the block here. Nothing breaks that
  0 DOORLESS C!  HFLAGS3 C@ 1 OR HFLAGS3 C!
  SELF KIND Q_temple - 255 AND DUP 9 U< IF HARD OF SELF KIND! ELSE DROP THEN     \ a stone door stays
  UP  L_sGoldDoor Q_goldDoor SOFTPUT  DOWN ;
PRIM GOLDEN -
FAST: FALLBACK \ T2: none has won, so the first that has air above
  DOORLESS C@ 0<>  3 UPPER? 0= AND  ABV OPEN? AND IF GOLDEN THEN ;

\ One solid block, SK, in six parts
FAST: STATUE \ a picture on the wall above
  O_E394 CHANCE 0= IF EXIT THEN
  ABV SOLID? IF EXIT THEN
  ABV KIND Q_spikes = IF 32 ABV MARK THEN                            \ see UNSPIKE
  ROW C@ 2 - ROW C! AIM  P_STATUES PIC  ROW C@ 2 + ROW C! AIM ;
FAST: GATE \ after so many blocks the golden door comes for certain
  DOORODDS C@ BELOW IF DOORODDS C@ 1- DOORODDS C!  DOORODDS C@ IF EXIT THEN THEN  GOLDEN ;
FAST: POINTED \ this block becomes a spear trap
  SK C@ DUP Q_tree = SWAP ALTAR? OR  ROW C@ 0= OR IF EXIT THEN
  ABV MARKS 136 AND IF EXIT THEN
  ROOF?  LEFT SOLID? RIGHT SOLID? AND OR  BLW OPEN? OR IF EXIT THEN
  SEAM IF EXIT THEN
  O_E420 CHANCE 0= IF EXIT THEN
  AWAY? 0= IF EXIT THEN
  ABV2 1- SOLID? ABV2 1+ SOLID? AND IF EXIT THEN                     \ else it could block lava
  SPEARS ;
FAST: HANGING  DARK C@ 0<> ROOM-BELOW? AND IF O_E449 CHANCE IF SCARAB THEN THEN ;     \ below the block
FAST: ROOMY?   ( place -- f ) DUP KIND Q_stoneDoor U<  OVER 1+ KIND Q_stoneDoor U< AND  SWAP 2 + OPEN? AND ;
FAST: LORDROOM? ( -- f ) \ is nothing solid in 2x2 cells above and one pixel right of them? Right of the map nothing is
  COL C@ 42 = IF -1 EXIT THEN  ABV ROOMY? IF ABV2 ROOMY? ELSE 0 THEN ;
FAST: SMASHER \ falls on who walks below
  UP  DARK C@ IF L_sSmashTrapLit ELSE L_sSmashTrap THEN Q_smashTrap SOLIDPUT
  4 BELOW EXTRA C!                                                   \ which way it will go
  DARK C@ IF T_smashTrapLit ELSE T_smashTrap THEN PUT  DOWN ;
FAST: STANDING \ on the block
  COL C@ ROOMCOL OF STARTX C@ = ROW C@ 10 U< AND  ROW C@ 2 U< OR IF EXIT THEN    \ none in the first room, nor on the floor below it
  ABV SOLID? ABV MARKS 64 AND OR IF EXIT THEN
  LORD C@ IF LORDROOM? IF O_E460 CHANCE IF
    0 LORD C!  ROW C@ 2 - ROW C! AIM  TOMBLORD  ROW C@ 2 + ROW C! AIM EXIT THEN THEN THEN
  O_E465 CHANCE IF T_caveman ABV BEAST EXIT THEN
  O_E466 CHANCE IF T_hawkman ABV BEAST EXIT THEN
  O_E467 CHANCE IF SMASHER THEN ;
PRIM STATUE -  PRIM GATE -  PRIM POINTED -  PRIM STANDING -
FAST: DENIZENS
  STATUE  INSHOP IF EXIT THEN
  SELF KIND SK C!
  ABV OPEN? IF DOORLESS C@ 0<> ROW C@ 3 U< 0= AND IF GATE ELSE POINTED THEN THEN
  HANGING STANDING
  SK C@ ALTAR? 0= IF TREASURES THEN ;

FAST: UNSPIKE \ the block here is gone, and with it the spikes on it
  ABV KIND Q_spikes = IF
    0 ABV KIND!  ABV MARKS 32 AND IF P_STATUES 4 + PICS OF ELSE ROW C@ 1- CAVELOOK THEN ABV LOOK! THEN ;
PRIM UNSPIKE -
FAST: CUBE?   ( -- f ) SELF KIND DUP Q_block = SWAP Q_blockB = OR ;
FAST: FREE?   ( place -- f ) KIND Q_stoneDoor U< ;
FAST: BECOMES ( look number -- ) SELF KIND!  SELF LOOK!  UNSPIKE ;
FAST: ARROWS \ scrEntityGen 497-519: blocks become traps
  CUBE? 0= IF EXIT THEN  INSHOP IF EXIT THEN
  O_E504 CHANCE 0= IF EXIT THEN
  NEAR-START? IF EXIT THEN
  RIGHT SOLID? IF
    LEFT 1- FREE? LEFT FREE? AND IF DARK C@ IF L_sArrowTrapLeftLit ELSE L_sArrowTrapLeft THEN Q_arrowLeft BECOMES THEN EXIT THEN
  LEFT SOLID?  RIGHT FREE? AND  RIGHT 1+ FREE? AND  RIGHT 2 + OPEN? AND IF
    DARK C@ IF L_sArrowTrapRightLit ELSE L_sArrowTrapRight THEN Q_arrowRight BECOMES THEN ;
: INHABIT
  DOORMARKS  ['] DENIZENS 0 EACH-OF  DOORLESS C@ IF ['] FALLBACK 0 EACH-OF THEN  ['] ARROWS 4 EACH-MARKED ;

\ --- the same bank: scrSetupWalls and the end ---
FAST: FALSEWALLS  SELF KIND Q_stoneDoor = IF 1 PN C!  STONELOOK DOWN STONELOOK UP THEN ;
FAST: LAVALOOK \ T7: lava below a surface has a surface too
  SELF MARKS 142 AND SELF MARKS!
  ABV SOLID? IF EXIT THEN
  ABV WET? IF ABV MARKS 112 AND 16 = 0= IF EXIT THEN THEN
  SURFACE
  O_W413 CHANCE IF SELF KIND Q_web = 0= IF SPURT SELF MARK THEN THEN ;           \ no spurts below a web, which is gone after a step
FAST: CALM?   ( place -- f ) MARKS 240 AND 128 = 0= ;                \ T6: a surface is no lava here
FAST: PUSHES \ blocks on temple walls and not beside lava
  CUBE? 0= IF EXIT THEN  BLW STONE? 0= IF EXIT THEN
  LEFT CALM? RIGHT CALM? AND IF O_W466 CHANCE IF Q_pushBlock SELF KIND!  UNSPIKE THEN THEN ;
: WALLS
  ['] LUSHWALL 2 EACH-MARKED  ['] TEMPLEWALL 0 EACH-OF  ['] FALSEWALLS 8 EACH-MARKED
  WATERS C@ IF ['] LAVALOOK Q_water EACH-OF THEN
  ['] PUSHES 4 EACH-MARKED  ['] BRANCHLOOK Q_treeBranch EACH-OF  TWIGS TOPROWS ;
: PHASE-LIFE FATE INHABIT FLARES WALLS SPECKS GUARD SIFT KINDS SHARED REPORT PLACED ;
