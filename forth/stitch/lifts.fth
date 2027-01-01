\ Does the hero walk where the original's lift for slopes shows? By a low cell, or a block off the grid. hero-later.fth
\ The answer is in HL_T. H_COL: 3 something at his sides, 4 above him. H_NEARCOUNT: 255, too many blocks to list.
BVAR HL_T  BVAR H_STUN  BVAR H_DEAD  BVAR H_COL  BVAR H_Y  BVAR H_NEARCOUNT  WVAR H_VX
PRIM H_IS_GROUND -N  PRIM HL_AT A-B  PRIM HL_NEAR -T  PRIM HL_BLOCK_BY_HIM -
: LIFTS
  0 HL_T C!
  H_VX @ 0= IF EXIT THEN  H_STUN C@ IF EXIT THEN  H_DEAD C@ IF EXIT THEN
  H_IS_GROUND 0= IF EXIT THEN  H_COL C@ 4 AND IF EXIT THEN
  1 HL_T C!
  H_COL C@ 3 AND IF
    7 HL_AT 1 AND IF EXIT THEN             \ feet inside a full cell need it too
    H_Y C@ 15 AND 8 = 0= IF EXIT THEN      \ off the grid: his body may be in the wall beside him
  THEN
  HL_NEAR IF EXIT THEN
  H_NEARCOUNT C@ 0= IF 0 HL_T C! EXIT THEN
  H_NEARCOUNT C@ 255 = IF EXIT THEN
  H_Y C@ 15 AND 8 = 0= IF EXIT THEN
  HL_BLOCK_BY_HIM ;
