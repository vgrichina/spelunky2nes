\ Where the item in his hands is: 4 in front of him, at a height that depends on what it is, lower while he ducks. It has no speed of its own.
BVAR IG_TYPE  BVAR IG_SPEED  BVAR H_STATE  BVAR H_FACE+1  WVAR H_X  WVAR H_Y  BVAR H_VX  BVAR H_VX+1
BFIELD OXL  BFIELD OXH  BFIELD OYL  BFIELD OYH  BFIELD OVXL  BFIELD OVXH  BFIELD OVYL  BFIELD OVYH  PAIR OX OXL OXH  PAIR OY OYL OYH
PRIM IG_HEAVY_REG A-C
: KIND?          ( type -- f ) IG_TYPE C@ = ;
: LOWER          ( n -- ) OY @ + OY ! ;
: IN-FRONT       H_FACE+1 C@ 128 AND IF  H_X @ 4 - OX !  ELSE  H_X @ 4 + OX !  THEN ;
: STOOP          2 IG_SPEED C! ;
: HOW-LOW        \ IG_SPEED: 2 while he ducks and is slower than 2 pixels a step, either way, else 0
  0 IG_SPEED C!  H_STATE C@ 12 = 0= IF EXIT THEN
  H_VX+1 C@ 2 U< IF STOOP EXIT THEN  H_VX+1 C@ 255 = IF STOOP EXIT THEN
  H_VX+1 C@ 254 = IF  H_VX C@ IF STOOP THEN  THEN ;
: STOOPED        IG_SPEED C@ LOWER ;
: AT-HEIGHT
  HOW-LOW  H_Y @ OY !  STOOPED
  IT_JAR KIND? IF STOOPED EXIT THEN                                \ jars and skulls go down twice as far
  IT_SKULL KIND? IF STOOPED EXIT THEN
  IT_GOLDIDOL KIND? IF EXIT THEN
  IG_TYPE C@ IT_FISHBONE U< IF  IG_TYPE C@ IT_LAMPITEM U< 0= IF EXIT THEN  THEN     \ from the lamp on: at his middle, as the idol
  IT_DICE KIND? IF -2 LOWER EXIT THEN
  IG_TYPE C@ IG_HEAVY_REG IF -4 LOWER ELSE 2 LOWER THEN ;
: STILL          0 OVXL C!  0 OVXH C!  0 OVYL C!  0 OVYH C! ;
: CARRIED        IN-FRONT  AT-HEIGHT  STILL ;
