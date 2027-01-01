\ Which picture list a snake, a bat, bones or a skeleton shows: GTMP. game-mobs.fth, ONE_CREATURE
\ OXF is what it does, 0: nothing yet. CPIC is the list it has shown until now
BVAR GTMP  BFIELD OXF  BFIELD CPIC
: SHOW  ( list -- ) GTMP C! ;
: BY-SIDE  FACING C@ IF GTMP C@ 1+ GTMP C! THEN ;
CALLED BY-SIDE
: SMALL-LOOK
  OTYPE C@ T_SNAKE = IF  2 SHOW  OVXL C@ OVXH C@ OR 0= IF 1 SHOW THEN  EXIT THEN
  OTYPE C@ T_BAT = IF    3 SHOW  OXF C@ IF  4 SHOW BY-SIDE THEN  EXIT THEN
  OTYPE C@ T_BONES = IF  18 SHOW  OXF C@ IF  19 SHOW BY-SIDE THEN  EXIT THEN
  OXF C@ IF 24 SHOW EXIT THEN
  CPIC C@ SHOW
  CPIC C@ 21 - 255 AND 2 U< IF EXIT THEN             \ it is still getting up
  23 SHOW
  CPIC C@ 21 - 255 AND 107 U< 0= IF 21 SHOW BY-SIDE THEN ;   \ it has just come to be, in the bones' place or another
