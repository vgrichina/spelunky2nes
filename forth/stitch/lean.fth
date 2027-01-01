\ The platforms of ice that fall once he has stood on them long enough: which he stands on, and how long still. hero-later.fth
\ A record: column, row, time. Time 0, it waits to fall; 128 added, he stands on it in this step.
BVAR HF_I  BVAR HF_COUNT  BVAR HL_T
PRIM HL_FEET_ROW -C  PRIM HL_LEFT_CELL -  PRIM HL_RIGHT_CELL -T  PRIM HL_KIND -B
PRIM HL_LISTED -C  PRIM HL_APPEND -  PRIM HL_RECORD -  PRIM HL_TIME -  PRIM HL_FORGET -
CALLED STANDS-ON
: STANDS-ON      \ the cell H_C, H_R
  HL_KIND K_FALL = 0= IF EXIT THEN
  HL_LISTED IF  HL_T C@ IF HL_T C@ 128 OR HL_T C! HL_TIME THEN  EXIT THEN
  HF_COUNT C@ 48 U< IF 148 HL_T C! HL_APPEND THEN ;
: COUNTS         \ down while he stands there, up to 20 again when he has left: then it is forgotten
  HL_RECORD
  HL_KIND K_FALL = 0= IF HL_FORGET EXIT THEN
  HL_T C@ IF
    HL_T C@ 128 AND IF  HL_T C@ 127 AND 1- HL_T C!
    ELSE  HL_T C@ 1+ HL_T C!  HL_T C@ 20 U< 0= IF HL_FORGET EXIT THEN  THEN
    HL_TIME
  THEN  HF_I C@ 3 + HF_I C! ;
: LEAN
  HL_FEET_ROW IF  HL_LEFT_CELL STANDS-ON  HL_RIGHT_CELL IF STANDS-ON THEN  THEN
  0 HF_I C!  BEGIN HF_I C@ HF_COUNT C@ U< WHILE COUNTS REPEAT ;
