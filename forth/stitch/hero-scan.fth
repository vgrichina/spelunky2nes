\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Move the push blocks out of the map at the start of a level.
BVAR H_BLOCKCOUNT  BVAR H_WEBCOUNT  BVAR H_C  BVAR H_R  BVAR KINDROW
BVAR H_TILE  BVAR COLS  BVAR ROWS
PRIM H_TILEXY AY-  PRIM scan_push A-
: SCAN-HERO-BLOCKS
  0 H_BLOCKCOUNT C!  0 H_WEBCOUNT C!  0 H_R C!  255 KINDROW C!
  BEGIN
    0 H_C C!
    BEGIN
      H_C C@ H_R C@ H_TILEXY
      H_TILE C@ H_PUSH_KIND = H_BLOCKCOUNT C@ 64 U< AND IF H_BLOCKCOUNT C@ scan_push THEN
      H_C C@ 1+ H_C C!
      H_C C@ COLS C@ U< 0=
    UNTIL
    H_R C@ 1+ H_R C!
    H_R C@ ROWS C@ U< 0=
  UNTIL ;
