\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ A stunned hero takes damage on the first solid contact.
BVAR H_WALLHURT  BVAR H_WALLHURT+1  BVAR H_HP  BVAR H_HP+1  BVAR H_COL
PRIM H_STUN_STATE -  PRIM H_MOVE -  PRIM H_COLS -
: HERO-STUN-MOVE
  H_STUN_STATE H_MOVE
  H_WALLHURT C@ H_WALLHURT+1 C@ OR 0= IF EXIT THEN
  H_COLS
  H_COL C@ 11 AND 0= IF EXIT THEN
  H_WALLHURT C@ 0= IF H_WALLHURT+1 C@ 1- H_WALLHURT+1 C! THEN
  H_WALLHURT C@ 1- H_WALLHURT C!
  H_HP C@ 0= IF H_HP+1 C@ 1- H_HP+1 C! THEN
  H_HP C@ 1- H_HP C!
  H_HP+1 C@ C>S 0< H_HP+1 C@ H_HP C@ OR 0= OR IF 1 H_DEAD C! THEN ;
