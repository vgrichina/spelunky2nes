\ Left and right: which way the hero looks, and what that adds to his speed. hero.fth
\ H_COL: 128 in the low byte, something he can push is on his left; the high byte, one on his right.
BVAR H_STATE  BVAR H_INPUT  BVAR H_RELEASE
WVAR H_COL  WVAR H_AX  WVAR H_FACE  WVAR H_LEFTHELD  WVAR H_RIGHTHELD  WVAR H_PUSH
PRIM H_VX_TINY -N  PRIM H_IS_GROUND -N
: LETS-GO        \ a button he lets go stops him, if he is slow
  H_RELEASE C@ 2 AND IF  H_VX_TINY IF 128 H_AX -! THEN  THEN
  H_RELEASE C@ 1 AND IF  H_VX_TINY IF 128 H_AX +! THEN  THEN ;
: LEFTWARDS
  H_COL C@ 128 AND IF
    H_IS_GROUND IF  H_STATE C@ 12 = 0= IF 256 H_AX -!  H_PUSH C@ 10 + H_PUSH C! THEN  THEN
  ELSE  H_LEFTHELD @ 3 U< 0= IF
    H_FACE @ 0< IF 768 H_AX -! ELSE  H_VX_TINY IF 768 H_AX -! THEN  THEN
  THEN  THEN  65535 H_FACE ! ;
: SPEEDS-RIGHT
  H_FACE @ 0< IF  H_VX_TINY IF 768 H_AX +! THEN  ELSE 768 H_AX +! THEN ;
CALLED SPEEDS-RIGHT
: RIGHTWARDS
  H_COL @ 256 U< 0= IF
    H_IS_GROUND IF  H_STATE C@ 12 = 0= IF 256 H_AX +!  H_PUSH C@ 10 + H_PUSH C! THEN  THEN
  ELSE  H_COL C@ 128 AND IF SPEEDS-RIGHT ELSE  H_RIGHTHELD @ 3 U< 0= IF SPEEDS-RIGHT THEN  THEN
  THEN  1 H_FACE ! ;
: AXES           \ not on a ladder, not while he hangs
  H_STATE C@ 14 = IF EXIT THEN  H_STATE C@ 23 = IF EXIT THEN
  LETS-GO
  H_INPUT C@ 3 AND 2 = IF LEFTWARDS EXIT THEN
  H_INPUT C@ 3 AND 1 = IF RIGHTWARDS THEN ;
