\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ The hero's saved position and ledge pose.
WVAR H_X  WVAR H_Y  WVAR H_PREVX  WVAR H_PREVY  WVAR H_VY  WVAR H_AY
BVAR H_STATE  BVAR H_INPUT  BVAR H_COL  BVAR H_DIR
: SAVE-HERO-POSITION
  H_X @ H_PREVX !  H_Y @ H_PREVY ! ;
: HERO-HANG-ON
  23 H_STATE C!  0 H_VY !  0 H_AY ! ;
: HERO-HANG-DIRECTION
  H_INPUT C@ 1 AND H_COL C@ 2 AND 0<> AND IF 9 H_DIR C! EXIT THEN
  H_INPUT C@ 2 AND H_COL C@ 1 AND 0<> AND IF 247 H_DIR C! ELSE 0 H_DIR C! THEN ;
