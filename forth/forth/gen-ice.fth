\ gen-ice.fth: levels 9-12 with moai, alien ship and yeti lair. After gen-areas.fth, which has the map of the RAM,
\ gen-rules.fth and gen-shared.fth. The way is in gen-way.fth, the templates are in gen-plan.fth. Same order of rolls as
\ reference/gen-ice.js; I1-I5 are the quirks listed at its head. MKT = 1 means the yeti lair here: the second set of rooms.
\ Q_dark, Q_darkB (nothing breaks it), Q_darkS (of a shop), Q_ice: 80-83.
FAST-WORDS ../forth/gen-words.fth
FAST-WORDS ../forth/gen-area-words.fth
GENM CONSTANT YKING             \ the lair has its king
CEM CONSTANT BARRED             \ the level has its barrier
Q_ice Q_dark - CONSTANT DARKS   \ kinds of dark wall

\ --- bank 35: rooms, scrRoomGen3 and scrRoomGenYeti. The plan of each is made in bank 34, gen-plan.fth ---
FAST: ROCK   Q_dark 0 WALL ;
FAST: ICE \ maybe with a caveman in it; it stays plain ice if the list of things is full
  L_sIce Q_ice SOLIDPUT
  O_frozen CHANCE IF
    LISTP C@ WHAT C!  T_frozenCaveman PUT  LISTP C@ WHAT C@ = 0= IF L_sFrozenIce SELF LOOK! THEN THEN ;
PRIM ROCK -  PRIM ICE -
FAST: EITHER \ in the ice one in ten is ice, in the lair one in six is not
  MKT C@ IF O_yother CHANCE 0= ELSE O_other CHANCE THEN IF ICE ELSE ROCK THEN ;
FAST: SPIKES L_sSpikes Q_spikes SOFTPUT ;
FAST: SHIP   ( look -- ) Q_ship SOLIDPUT ;
PRIM EITHER -  PRIM SPIKES -
FAST: DOOR \ first the block below; nothing breaks the one below the exit
  DOWN  DOORK C@ Q_entrance = IF Q_dark ELSE Q_darkB THEN 0 WALL  UP  DOORK C@ Q_entrance = DOORWAY ;
FAST: COMMON \ the letters that most cells have
  C_1 LETTER? IF SELF OPEN? IF EITHER THEN EXIT THEN
  C_2 LETTER? IF O_two CHANCE IF SELF OPEN? IF EITHER THEN THEN EXIT THEN
  C_f_ LETTER? IF L_sDarkFall Q_darkFall SOLIDPUT EXIT THEN
  C_icy LETTER? IF ICE EXIT THEN
  C_j_ LETTER? IF O_half CHANCE IF ICE THEN EXIT THEN
  C_b_ LETTER? IF O_G421 CHANCE IF EITHER ELSE L_sAlienFloor SHIP THEN EXIT THEN
  C_wall LETTER? IF SELF OPEN? IF Q_darkS 0 WALL THEN EXIT THEN
  C_floor LETTER? IF L_sDarkSmooth Q_shopSmooth SOLIDPUT EXIT THEN
  C_c_ LETTER? IF SELF OPEN? IF L_sThinIce1 Q_thinIce SOLIDPUT THEN EXIT THEN
  C_m_ LETTER? IF SELF OPEN? IF Q_darkB 0 WALL THEN EXIT THEN
  C_7 LETTER? IF SPIKES EXIT THEN
  C_r_ LETTER? IF O_Y317 CHANCE IF SPIKES THEN EXIT THEN
  C_4 LETTER? IF O_push CHANCE IF L_sPushBlock Q_pushBlock SOLIDPUT THEN EXIT THEN
  C_A LETTER? IF L_sAlienTop SHIP EXIT THEN
  C_B LETTER? IF L_sAlienFloor SHIP EXIT THEN
  DOOR ;
FAST: FILL ( -- f ) NEXT-RARE ;
FAST: BARRIER ( look -- ) DOWN Q_barrier SOFTPUT ;
FAST: EMITTER \ with it the level's only barrier, three cells down
  L_sBarrierEmitter Q_barrierEmitter SOFTPUT
  BARRED C@ 0= IF 1 BARRED C!  L_sBarrier_0_0 BARRIER  L_sBarrier_0_1 BARRIER  L_sBarrier_0_2 BARRIER THEN ;
FAST: EAR  ( look -- ) Q_moai SOLIDPUT  1 SELF MARK ;              \ a side, 4 cells high, so near the exit behind it
FAST: PART ( place -- )
  SPOT C@ MOAI_NUMBER OF OVER KIND!  SPOT C@ MOAI_LOOK OF SWAP LOOK!  SPOT C@ 1+ SPOT C! ;
FAST: MOAI \ 3x4 cells. Only its upper three can have something on them: the others are not in the list
  SELF SOLID? IF EXIT THEN
  L_moaiLeft EAR  COL C@ 1+ COL C! AIM  L_sMoai2 Q_moai SOLIDPUT  COL C@ 1+ COL C! AIM  L_moaiRight EAR
  COL C@ 2 - COL C! AIM
  0 SPOT C! BEGIN DOWN  SELF PART RIGHT PART SELF 2 + PART  SPOT C@ 9 = UNTIL
  COL C@ 1+ COL C!  COL C@ MOAIC C!  ROW C@ MOAIR C!  T_crown PUT ;
FAST: YETI   T_yeti SELF BEAST ;
: FRONT      ( look dy -- ) >R Q_ship 0 R> BLOCK ;
: RARE \ what LETTER stands for
  FURNITURE
  C_l_ IS? IF DAMSEL C@ IF T_lampRed ELSE T_lamp THEN 0 THING! EXIT THEN
  C_u_ IS? IF T_dice 1 6 RAND THING! EXIT THEN
  C_I IS? IF T_goldIdol RELIC EXIT THEN
  C_x_ IS? IF SACRIFICE EXIT THEN
  C_front3 IS? IF L_sAlienFront3 0 FRONT EXIT THEN
  C_E IS? IF O_G453 ODDS? IF P_SHIPB ELSE P_SHIPA THEN PICTURE EXIT THEN
  C_G IS? IF P_SHIP2 PICTURE EXIT THEN
  C_C IS? IF L_sAlienFront 0 FRONT  L_sAlienFront 1 FRONT  L_sAlienFront2 2 FRONT EXIT THEN
  C_t_ IS? IF EMITTER EXIT THEN
  C_X IS? IF T_alienBoss GIANT EXIT THEN
  C_T IS? IF ROCK T_shipJetpack 0 THING! EXIT THEN
  C_M IS? IF MOAI EXIT THEN
  C_Y IS? IF 1 YKING C! T_yetiKing GIANT EXIT THEN
  C_y_ IS? IF YETI THEN ;
: PHASE-FILL
  OPENROOM  BEGIN FILL WHILE  CENTRE RARE  0 0 AT-CELL  REPEAT
  LASTROOM? 0 = IF ANOTHER THEN ;

\ --- bank 38: inhabitants, scrEntityGen 338-377 ---
FAST: ALCOVE  IN_ALCOVE CHAIN ;                                     \ no webs in the ice
FAST: TUNNEL  IN_TUNNEL CHAIN ;
FAST: TREASURES \ on the solid here, unless there are spikes or a door above
  SELF MARKS 1 AND 0=  ABV KIND 1- 255 AND Q_spikes U< 0= AND IF HOARD THEN ;
PRIM TREASURES -
FAST: UFO-HERE? ( -- f ) \ none in the first room, nor on the floor below it, nor on a block that hangs free, but in the last rows
  COL C@ ROOMCOL OF STARTX C@ = ROW C@ 10 U< AND IF 0 EXIT THEN
  BLW SOLID? BLW2 SOLID? OR ROW C@ 34 U< 0= OR IF MKT C@ IF O_E358Y ELSE O_E358 THEN CHANCE ELSE 0 THEN ;
FAST: BESIDE? ( column row -- f ) \ is this cell less than 5 cells away both ways, and less than 8 in all?
  ROW C@ APART WHAT C!  COL C@ APART FOUND C!
  WHAT C@ 5 U<  FOUND C@ 5 U< AND  WHAT C@ FOUND C@ + 8 U< AND ;
FAST: SPRING? ( -- f ) \ can a spring trap stand on the block here?
  SELF LOOK L_sDark = 0= ABV2 SOLID? OR IF 0 EXIT THEN              \ I3
  UP UP  ABV SOLID? ABV2 SOLID? OR  DOWN DOWN  IF 0 EXIT THEN
  HEND C@ HENDROW C@ BESIDE? IF 0 EXIT THEN
  MOAIR C@ 128 U< IF MOAIC C@ MOAIR C@ BESIDE? 0= ELSE -1 THEN ;
FAST: STANDING \ on the block
  UFO-HERE? IF FACING T_ufo ABV BEAST EXIT THEN
  ABV MARKS 8 AND  ABV KIND Q_spikes = OR IF EXIT THEN
  AWAY? 0= IF EXIT THEN
  O_E369 CHANCE IF SPRING? IF UP L_sSpringTrap Q_springTrap SOFTPUT DOWN EXIT THEN THEN
  O_E370 CHANCE IF T_yeti ABV BEAST THEN ;
FAST: DENIZENS \ all that one solid can bring
  ABV SOLID? IF EXIT THEN  INSHOP IF EXIT THEN
  ROW C@ 2 - 255 AND 35 U< IF STANDING THEN
  SELF KIND ALTAR? 0= IF TREASURES THEN ;
FAST: MOAIMARKS MOAIR C@ 128 U< IF MOAIC C@ COL C!  MOAIR C@ ROW C!  NEARDOOR THEN ;
: INHABIT    LEVEL C@ 9 - BOFF C!  DOORMARKS MOAIMARKS  ['] DENIZENS 0 EACH-OF ;    \ BOFF: which odds of bones

\ --- the same bank: scrSetupWalls 108-188 and the end ---
FAST: DARK? ( place -- f ) KIND Q_dark - 255 AND DARKS U< ;
FAST: DARKWALL
  SELF DARK? 0= IF EXIT THEN
  0 ODDS C!                                                         \ 1: none above
  ROW C@ 0= ABV DARK? OR 0= IF
    1 ODDS C!  L_sDarkUp SELF LOOK!  O_W125 CHANCE IF 0 ELSE 1 THEN COVER_DARK OF ABV COVERUP THEN
  ROW C@ 33 U< 0= BLW DARK? OR IF EXIT THEN
  ODDS C@ IF L_sDarkUp2 ELSE L_sDarkDown THEN SELF LOOK! ;
FAST: ICE?  ( place -- f ) KIND Q_ice = ;
FAST: BARE  ( bit place -- ) ICE? IF DROP ELSE PN C@ OR PN C! THEN ;
FAST: ICEWALL
  SELF ICE? 0= IF EXIT THEN
  0 PN C!  1 ABV BARE  2 BLW BARE  4 LEFT BARE  8 RIGHT BARE
  BLW ICE? 0= IF O_W170 CHANCE IF BLW OPEN? IF
    DOWN L_sIceBottom2 Q_iceBottom SOFTPUT RANDOM UP THEN THEN THEN     \ RANDOM: when it will drip
  SELF LOOK L_sFrozenIce = 0= IF PN C@ ICE_LOOK OF SELF LOOK! THEN ;
: WALLS      ['] DARKWALL 0 EACH-OF  ['] ICEWALL 0 EACH-OF ;
: PHASE-LIFE INHABIT WALLS SPECKS GUARD SIFT KINDS SHARED REPORT PLACED ;
