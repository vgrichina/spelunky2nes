\ A thrown or stunned body of the later areas against walls and floor: scrCheckCollisions.gml. area-more.fth, after AMOVE.
BVAR MCL  BVAR MCR  BVAR MCT  BVAR MCB           \ solid at its left, right, above, below
PRIM ALOWBOX -                                   \ from now on its box is the lower one
PRIM AX_MORE -  PRIM AX_LESS -  PRIM AY_MORE -   \ one pixel
PRIM AHALF_X -  PRIM AHALF_Y -                   \ back at half the speed
PRIM ADRAG -
: WAKES-UP   OSTATUS C@ 2 OR OSTATUS C! ;
CALLED WAKES-UP
: BODY-LANDS    \ less than 1 stays down, exactly 1 is left as it is, up it goes on
  OVYH C@ 0= IF  0 Y-SPEED! EXIT  THEN
  OVYH C@ $80 AND IF
    OVYH C@ 255 = IF  OVYL C@ IF  0 Y-SPEED!  THEN THEN EXIT
  THEN
  OVYH C@ 1 = IF  OVYL C@ 0= IF EXIT THEN  THEN
  AHALF_Y ;
: BODY-TUMBLES
  ALOWBOX
  MCR C@ MCL C@ OR IF
    MCR C@ IF AX_LESS ELSE AX_MORE THEN  WAKES-UP AHALF_X
  THEN
  MCB C@ IF  BODY-LANDS ADRAG EXIT  THEN
  MCT C@ IF  AY_MORE WAKES-UP  THEN ;
