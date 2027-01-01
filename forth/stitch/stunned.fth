\ The hero lies stunned: he falls, bounces and slides until he is still. hero.fth
BVAR H_STATE  BVAR H_BOUNCED  BVAR H_COL  WVAR H_VX  WVAR H_VY
PRIM H_COLS -  PRIM H_VX_TINY -N  PRIM H_BOUNCES_X A-  PRIM H_BOUNCES_Y A-
PRIM H_ON_LADDER_TOP -C  PRIM H_SLIDES -  PRIM H_LIMITS -
: ON-GROUND      \ faster than 1 he bounces
  H_VY @ 257 - 0< IF 0 H_VY ! ELSE 2 H_BOUNCES_Y THEN
  H_VX_TINY IF 0 H_VX ! ELSE H_SLIDES THEN
  1 H_BOUNCED C! ;
: STUNNED-STEP
  10 H_STATE C!
  H_BOUNCED C@ IF 256 H_VY +! ELSE 154 H_VY +! THEN
  H_COLS
  H_COL C@ 4 AND IF  H_VY @ 0< IF 4 H_BOUNCES_Y THEN  THEN             \ the ceiling
  H_COL C@ 3 AND IF 2 H_BOUNCES_X THEN                                 \ a wall
  H_COL C@ 40 AND 0= IF  H_ON_LADDER_TOP 0= IF H_LIMITS EXIT THEN  THEN
  ON-GROUND  H_LIMITS ;
