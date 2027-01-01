\ What goes by time alone: the coin's turning, the boulder's, and when the ghost comes: oItem.gml, oGame.gml. game-rare.fth, RARE_STEP
BVAR DOLLARTIME  BVAR BL_ON  BVAR MODE  BVAR HLEVEL  BVAR H_GEAR_HI  WVAR LTIME
PRIM BOULDER_TURNS -  PRIM GHOST_COMES -
: RARE-TIMES
  DOLLARTIME C@ 1+ DOLLARTIME C!  DOLLARTIME C@ 10 U< 0= IF 0 DOLLARTIME C! THEN
  BL_ON C@ IF BOULDER_TURNS THEN
  LTIME @ 4501 = 0= IF EXIT THEN                     \ two and a half minutes in a level
  MODE C@ IF EXIT THEN
  HLEVEL C@ 2 U< IF EXIT THEN  HLEVEL C@ 16 = IF EXIT THEN      \ not in the first, not to Olmec
  H_GEAR_HI C@ 32 AND IF EXIT THEN                   \ nor to who wears the Hedjet
  GHOST_COMES ;
