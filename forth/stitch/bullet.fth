\ A bullet after its move: reference/creatures.js. It ends at a creature, at a wall or after 100 steps; MFATE is 1 already.
PRIM BULLET_MEETS -C  PRIM BULLET_STOPS -
: AT-A-WALL?   ( -- f ) MCL C@ MCR C@ OR  MCT C@ OR  MCB C@ OR 0<> ;
: FLIES-ON     0 MFATE C! ;
: BULLET
  BULLET_MEETS IF EXIT THEN
  AT-A-WALL? IF  BULLET_STOPS EXIT  THEN
  TIMER C@ 101 U< IF  FLIES-ON  THEN ;
