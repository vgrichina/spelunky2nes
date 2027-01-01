\ Does the end of a bullet touch a brick that comes before creatures and things? It is 2 x 2: up to four cells.
BVAR IG_LEVEL  BVAR BF_FLAGS  BVAR IG_X0+1
PRIM BF_KIND -A       \ what is in this cell, 0 outside
PRIM BF_NEXT -C       \ to the next cell; false behind the last
: SHIP-WALL  BF_FLAGS C@ 32 AND IF  0 IG_X0+1 C!  THEN ;              \ looks like a brick, but its turn comes after a jar's
: EARLY
  1 IG_X0+1 C!
  BF_KIND IK_BRICK = IF
    IG_LEVEL C@ 1- 252 AND 8 = IF SHIP-WALL THEN  EXIT  THEN          \ levels 9-12
  BF_KIND IK_SHOPBRICK = IF EXIT THEN
  BF_KIND IK_BRICKWET = IF EXIT THEN
  BF_KIND IK_RUBYBRICK = IF EXIT THEN
  0 IG_X0+1 C! ;
: BULLET-MEETS
  BEGIN  EARLY  IG_X0+1 C@ IF EXIT THEN  BF_NEXT WHILE REPEAT ;
