\ He carries a living damsel to the exit: she is saved. MOBS-STEP does it for one that walks. game-mobs.fth, HER_OUT
\ X = what he holds
BVAR HELD  BVAR HELD_HI  BVAR H_DEAD  BVAR MRESCUED  BVAR HLEVEL  BFIELD OXF  BFIELD OTIMERL  BFIELD OHOLDER
PRIM HER_DOOR -C  PRIM HER_PLACE -  PRIM HER_PICTURE -
: HER-OUT
  OTYPE C@ T_DAMSEL = 0= IF EXIT THEN
  OHP C@ 1 - 255 AND 127 U< 0= IF EXIT THEN            \ she is dead
  H_DEAD C@ IF EXIT THEN
  HER_DOOR 0= IF EXIT THEN
  HER_PLACE  0 OVXL C!  0 OVXH C!  0 OVYL C!  0 OVYH C!
  0 OHOLDER C!  4 OXF C!  16 OTIMERL C!
  255 HELD C!  255 HELD_HI C!
  MRESCUED C@ 1+ MRESCUED C!
  HLEVEL C@ 16 = IF HER_PICTURE THEN ;                 \ ordinary caves build the list after STEP-RESULT
