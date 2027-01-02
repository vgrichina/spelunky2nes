\ Where the renderer draws Olmec and whether to show the jewel.
WVAR OA0  WVAR OA2  BVAR OA4  BVAR OA5  WVAR OLY  BVAR OLFLAGS

: HIDE-ACTOR  0 OA0 !  0 OA5 C!  0 OA4 C!  1000 OA2 ! ;
: PICTURE-FLAGS
  OA4 C@ 2 U< 0= IF
    OA4 C@ 4 U< OLY @ 748 U< OR IF 1 OA5 C! THEN
  THEN
  OLFLAGS C@ 192 AND OA5 C@ OR OA5 C! ;
