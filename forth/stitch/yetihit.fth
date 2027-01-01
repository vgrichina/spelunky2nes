\ A blow against a yeti. BLOW_ANSWER: 0 nothing more, 1 the rest is as with any other, 2 only the thing's speed. area-common.fth, YETI_HIT
\ BLOW_KIND: 0 and 3 whip, 4 a thing, 5 a bullet, 6 a blast, others up to 3 blades. AYA: over 15 while it still feels the last one
BVAR BLOW_KIND  BVAR BLOW_ANSWER  BFIELD AYA  BFIELD OVXL  BFIELD OVXH  BFIELD OVYH
PRIM ALESSBY -  PRIM LIES_FOR A-  PRIM UP_BY A-  PRIM THROWN_AWAY -
: YETI-HIT
  1 BLOW_ANSWER C!
  BLOW_KIND C@ 6 = IF EXIT THEN
  BLOW_KIND C@ 5 = IF  STATUS C@ 99 = IF EXIT THEN  20 LIES_FOR EXIT  THEN
  BLOW_KIND C@ 4 = IF  2 BLOW_ANSWER C!  STATUS C@ 98 = IF EXIT THEN  ALESSBY 200 LIES_FOR 250 UP_BY EXIT  THEN
  0 BLOW_ANSWER C!
  BLOW_KIND C@ 6 U< 0= IF EXIT THEN
  AYA C@ 16 U< 0= IF EXIT THEN
  AYA C@ 160 OR AYA C!
  254 UP_BY  0 OVXL C!  1 OVXH C!                      \ the whip only pushes it
  BLOW_KIND C@ IF  BLOW_KIND C@ 3 = 0= IF  ALESSBY 200 LIES_FOR  253 OVYH C!  2 OVXH C!  THEN THEN
  THROWN_AWAY ;
