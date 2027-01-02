\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Mark the ice under the hero's picture, row by row.
BVAR H_R  BVAR H_R1  BVAR H_C  BVAR H_C0  BVAR H_C1
PRIM HL_MARK -
: HERO-TOUCH-ICE
  BEGIN H_R1 C@ H_R C@ U< 0= WHILE
    H_C0 C@ H_C C!
    BEGIN HL_MARK H_C C@ H_C1 C@ = 0= WHILE
      H_C C@ 1+ H_C C!
    REPEAT
    H_R C@ 1+ H_R C!
  REPEAT ;
