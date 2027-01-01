\ The giant spider's web ball: it falls, and is a web where it touches something or after its time. mobs-giant.fth, MWEBFLIES
PRIM WEB_LANDS -
: WEB-FLIES
  32 LOOK-AROUND MMOVE  51 FALLS
  OVYH C@ C>S 0< 0= IF  OVYH C@ 6 U< 0= IF 6 Y-SPEED! THEN  THEN      \ at most 6 pixels a step
  MCL C@ MCR C@ OR MCT C@ OR MCB C@ OR IF WEB_LANDS EXIT THEN
  TICK IF WEB_LANDS THEN ;
