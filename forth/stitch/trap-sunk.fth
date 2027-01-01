\ A crushing trap in the lava sinks a pixel in 20 steps, until there is lava at its top. game-smash.fth
BVAR TA
PRIM TR_DEPTH -A      \ steps since its last pixel; 10 to 29
PRIM TR_DEEPEN A-     \ keep them
PRIM TR_LOWER -       \ a pixel down
PRIM TR_DROWNED -C    \ is there lava just above it?
PRIM TR_GONE -        \ it is no more
: SUNK
  TR_DEPTH 1+ TA C!
  TA C@ 30 U< 0= IF  TA C@ 20 - TA C!  TR_LOWER  THEN
  TA C@ TR_DEEPEN
  TR_DROWNED IF TR_GONE THEN ;
