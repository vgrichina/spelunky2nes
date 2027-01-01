\ Where the item in his hands is: 4 in front of him, at a height that depends on what it is, lower while he ducks. It has no speed of its own.
BVAR H_STATE  BVAR H_FACE+1  WVAR H_X  WVAR H_Y  BVAR H_VX  BVAR H_VX+1
BFIELD OXL  BFIELD OXH  BFIELD OYL  BFIELD OYH  PAIR OX OXL OXH  PAIR OY OYL OYH
PRIM IG_HEAVY_REG A-C
: LOWER          ( n -- ) IG_SPEED C@ + ANSWER ;
: IN-FRONT       H_FACE+1 C@ 128 AND IF  H_X @ 4 - OX !  ELSE  H_X @ 4 + OX !  THEN ;
: HOW-LOW        \ IG_SPEED: 2 while he ducks and is slower than 2 pixels a step, either way, else 0
  0 ANSWER  H_STATE C@ 12 = 0= IF EXIT THEN
  H_VX+1 C@ 2 U< IF 2 ANSWER EXIT THEN  H_VX+1 C@ 255 = IF 2 ANSWER EXIT THEN
  H_VX+1 C@ 254 = IF  H_VX C@ IF 2 ANSWER THEN  THEN ;
: TWICE          IG_SPEED C@ LOWER  4 LOWER ;                     \ jars and skulls go down twice as far
: OFFSET         \ and the height of the thing itself, counted from 4 above his middle
  IT_JAR KIND? IF TWICE EXIT THEN  IT_SKULL KIND? IF TWICE EXIT THEN
  IT_DICE KIND? IF 2 LOWER EXIT THEN
  IT_GOLDIDOL KIND? IF 4 LOWER EXIT THEN
  IG_TYPE C@ IT_FISHBONE U< IF  IG_TYPE C@ IT_LAMPITEM U< 0= IF 4 LOWER EXIT THEN  THEN     \ from the lamp on: as the idol
  IG_TYPE C@ IG_HEAVY_REG 0= IF 6 LOWER THEN ;
: AT-HEIGHT      HOW-LOW OFFSET  H_Y @ 4 - OY !  IG_SPEED C@ OY @ + OY ! ;
: STILL          0 OVXL C!  0 OVXH C!  0 OVYL C!  0 OVYH C! ;
: CARRIED        IN-FRONT  AT-HEIGHT  STILL ;
