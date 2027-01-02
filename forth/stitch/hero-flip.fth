\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Turn from a ledge onto a ladder, or hang from the other side.
BVAR H_DUCKFRAMES  BVAR H_STATE  BVAR H_TEST_MASK
WVAR H_X  WVAR H_Y  WVAR H_FACE  WVAR H_GRAV
PRIM H_SNAP_Y -  PRIM H_STOP_NATIVE -  PRIM H_POINT_REG AY-T  PRIM H_ALIGN_X -
: HERO-FLIP-MOVE
  H_DUCKFRAMES C@ 1- H_DUCKFRAMES C!
  H_DUCKFRAMES C@ IF EXIT THEN
  16 H_Y +!
  H_SNAP_Y H_STOP_NATIVE
  0 H_GRAV !  12 H_TEST_MASK C!
  H_FACE @ 0< IF 248 ELSE 8 THEN 0 H_POINT_REG IF
    14 H_STATE C! H_ALIGN_X EXIT
  THEN
  23 H_STATE C!
  H_FACE @ 0< IF 5 H_X -! 1 H_FACE ! ELSE 6 H_X +! -1 H_FACE ! THEN ;
