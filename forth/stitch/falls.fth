\ The idol is taken: which of the blocks under it will fall, and in how many steps. area-cells.fth. X is the block
BFIELD FTIME  BFIELD FCOL  BFIELD FROW  BVAR CC  BVAR CR  BVAR AREA_NUMBER
PRIM ATHUMP -
PRIM FALL_FAR -C       \ is the cell CC, CR 90 or more from him?
PRIM FALL_DELAY -A     \ 0 to 40 steps: from the middle to the sides
: FALLS-SOON
  FTIME C@ 128 AND 0= IF EXIT THEN               \ already
  FCOL C@ 0= IF EXIT THEN
  FCOL C@ CC C!  FROW C@ CR C!
  AREA_NUMBER C@ 3 = IF                          \ in the temple all at once, and each one thumps,
    ATHUMP  FALL_FAR IF EXIT THEN                \ however far it is: oPlayer1.gml 1538-1549
    0 FTIME C!  EXIT THEN
  FALL_FAR IF EXIT THEN
  FALL_DELAY FTIME C! ;
