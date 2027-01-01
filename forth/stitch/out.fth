\ After a thing in the air has moved: does it stop, fall on, or has it hit something in its way? oItem.gml, step. item-wake.fth, IG-OUT
\ IG_CONTACT: 1 floor, 2 ceiling, 4 a side. X = the thing
BVAR IG_CONTACT  BVAR IG_SIDES  BFIELD OVXL  BFIELD OVXH
PRIM OUT_HARD -  PRIM OUT_EASY -  PRIM OUT_FALLS -
: OUT-ENDS
  IG_SIDES C@ IF  IG_CONTACT C@ 4 OR IG_CONTACT C!  OVXL C@ OVXH C@ OR IF OUT_HARD EXIT THEN  THEN
  IG_CONTACT C@ 2 AND IF  OVYH C@ C>S 0< IF OUT_HARD EXIT THEN  THEN
  IG_CONTACT C@ 1 AND IF                                                   \ on the floor: below a tenth of a pixel it stops
    OVYH C@ IF  OVYH C@ C>S 0< 0= IF OUT_HARD EXIT THEN  THEN
    OVXH C@ IF  OVXH C@ 255 = 0= IF OUT_HARD EXIT THEN  OVXL C@ 231 U< IF OUT_HARD EXIT THEN
    ELSE  OVXL C@ 26 U< 0= IF OUT_HARD EXIT THEN  THEN
    0 OVXL C!  0 OVXH C!  0 OVYL C!  0 OVYH C!  OUT_EASY EXIT  THEN
  OUT_FALLS
  OVYH C@ C>S 0< 0= IF  OVYH C@ 8 U< 0= IF 8 OVYH C!  0 OVYL C! THEN  THEN  \ at most 8 pixels a step
  OUT_EASY ;
