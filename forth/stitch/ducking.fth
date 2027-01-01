\ The hero ducks, drops through the top of a ladder, walks or stands; then the ladder in front of him. hero.fth, before his step.
\ H_STATE: 10 stands, 11 walks, 12 ducks, 15 jumps, 16 falls. H_TOP, H_HALF: his size above and to the sides of his middle.
BVAR H_STATE  BVAR H_INPUT  BVAR H_COL  BVAR H_WHIPPING  BVAR H_TOP  BVAR H_HALF
WVAR H_Y  WVAR H_AX  WVAR H_AY  WVAR H_VX  WVAR H_VY  WVAR H_FALL
PRIM H_IS_GROUND -N  PRIM H_IS_AIR -N  PRIM H_REAL_LADDER Y-T  PRIM H_ALIGNED_HIT -N  PRIM H_ENTER_HIT -  PRIM H_LADDER_ENTRY -
: DROPS          \ on to the ladder below, or past its edge
  0 H_FALL !
  16 H_REAL_LADDER IF  H_ALIGNED_HIT IF H_ENTER_HIT THEN  EXIT THEN
  1 H_Y +!  16 H_STATE C!  256 H_AY +! ;
: DUCKS
  H_INPUT C@ 4 AND 0= IF EXIT THEN  H_WHIPPING C@ IF EXIT THEN  H_IS_GROUND 0= IF EXIT THEN
  H_COL C@ 8 AND IF 12 H_STATE C! EXIT THEN
  H_COL C@ 32 AND IF DROPS THEN ;
: STANDS-UP
  H_INPUT C@ 4 AND IF EXIT THEN
  H_STATE C@ 12 = IF 10 H_STATE C!  0 H_AX !  0 H_VX ! THEN ;
: WALKS-OR-NOT
  H_STATE C@ 11 = IF
    H_VX @ IF EXIT THEN  H_AX @ IF EXIT THEN  10 H_STATE C! EXIT
  THEN
  H_STATE C@ 10 = IF  H_AX @ IF 11 H_STATE C! THEN  THEN ;
: UP-OR-DOWN     \ in the air; he is smaller while he falls
  8 H_TOP C!  5 H_HALF C!
  H_IS_AIR 0= IF EXIT THEN  H_VY @ 0= IF EXIT THEN
  H_VY @ 0< IF 15 H_STATE C! ELSE 16 H_STATE C!  6 H_TOP C! THEN ;
: DUCKING        DUCKS  STANDS-UP  WALKS-OR-NOT  UP-OR-DOWN  H_LADDER_ENTRY ;
