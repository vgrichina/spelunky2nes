\ A whole stone door in column TA: both its cells become wall that is still drawn as the door, and comes down. game-smash.fth
\ The lower half first; if there is no room for one more block, the rest stays as it is.
BVAR TA  BVAR GXROW   \ the row that TR_DOORAT and TR_BRICKED mean
PRIM TR_DOORAT A-C    \ is the door there whole? GXROW: its upper cell
PRIM TR_BRICKED A-C   \ that cell is a block now, which looks like half A; false if there is no room
: OPENS
  TA C@ TR_DOORAT 0= IF EXIT THEN
  GXROW C@ 1+ GXROW C!  64 TR_BRICKED 0= IF EXIT THEN
  GXROW C@ 1- GXROW C!  65 TR_BRICKED IF EXIT THEN ;
