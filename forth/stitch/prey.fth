\ The man trap's meal: the end of `manTrapTouch` in reference/area-jungle.js. Bank 42, area-mantrap.fth.
\ MSGY: whom it has found, 0 a caveman, 1 a damsel, 2 a shopkeeper. AR2: bit 1 a living shopkeeper is in it, bits 3 and 4 whom its picture shows
RFIELD AR2  BVAR MVOID
PRIM PREY_TURN -C  PRIM PREY_FOUND -C  PRIM PREY_EATEN -  PRIM PREY_LIVES -C  PRIM PREY_DISARM -  PRIM PREY_GONE -  PRIM PREY_LAST -C
: IN-IT          ( bits -- ) AR2 C@ OR AR2 C! ;
: KEEPER-EATEN   24 IN-IT  PREY_LIVES IF 2 IN-IT THEN  PREY_DISARM  PREY_GONE
  PREY_LAST IF MVOID C@ 1+ MVOID C! THEN ;                   \ nothing has a price any more
: EATS-PREY
  STATUS C@ 97 U< 0= IF EXIT THEN                            \ it eats already, or is stunned
  PREY_TURN 0= IF EXIT THEN  PREY_FOUND 0= IF EXIT THEN
  PREY_EATEN
  MSGY C@ 2 = IF KEEPER-EATEN EXIT THEN
  MSGY C@ 0= IF 16 IN-IT ELSE 8 IN-IT THEN  PREY_GONE ;
