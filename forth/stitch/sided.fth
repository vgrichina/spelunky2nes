\ Which picture of a thing with two sides: GTMP is added to its first. game-draw.fth, SIDED
\ X is the thing, Y its type and stays. OFACE 1: it lies as he held it when he looked to the left
\ A bow has 4 pictures for each side, and bends in his hands only: objects/oPlayer1.gml, bowStrength
BVAR GTMP  BFIELD OFL  WVAR IG_STRENGTH
PRIM NOT_BOW -T  PRIM IN_HANDS -T
: SIDED-LOOK
  OFL C@ 16 AND 0= IF 0 FACING C! THEN      \ a shotgun that has just dropped lies as it is made
  FACING C@ GTMP C!
  NOT_BOW IF  GTMP C@ IF 1 GTMP C! THEN EXIT  THEN
  GTMP C@ IF 4 GTMP C! THEN
  IN_HANDS 0= IF EXIT THEN
  512 IG_STRENGTH @ U< IF GTMP C@ 1+ GTMP C! THEN
  1536 IG_STRENGTH @ U< IF GTMP C@ 1+ GTMP C! THEN
  2559 IG_STRENGTH @ U< IF GTMP C@ 1+ GTMP C! THEN ;
