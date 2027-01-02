\ Half-open bounds for a point test before the exact collision check.
WVAR IG_X0  WVAR IG_X1  WVAR IG_Y0  WVAR IG_Y1
WVAR H_X  WVAR H_Y  WVAR BOX2
BVAR BOX2+2  BVAR BOX2+3  PAIR BOX-Y BOX2+2 BOX2+3
BVAR SIZE2  BVAR SIZE2+2

: PICKUP-BOUNDS
  H_X @ 12 U< IF 0 IG_X0 ! ELSE H_X @ 12 - IG_X0 ! THEN
  H_Y @ 10 U< IF 0 IG_X1 ! ELSE H_Y @ 10 - IG_X1 ! THEN
  H_X @ 13 + IG_Y0 ! H_Y @ 11 + IG_Y1 ! ;
: COARSE-BOUNDS
  BOX2 @ 12 - IG_X0 ! IG_X0 @ 0< IF 0 IG_X0 ! THEN
  BOX-Y @ 12 - IG_X1 ! IG_X1 @ 0< IF 0 IG_X1 ! THEN
  BOX2 @ 12 + IG_Y0 ! SIZE2 C@ IG_Y0 +!
  BOX-Y @ 12 + IG_Y1 ! SIZE2+2 C@ IG_Y1 +! ;
