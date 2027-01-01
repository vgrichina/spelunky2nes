\ The barrier of the alien ship throws a thing or a creature: `barrierOn` in reference/area-ice.js. Bank 45, area-cold.fth.
BFIELD OTIMERH
PRIM AAWAKE -  PRIM BARRIER_FREES -      \ he no longer holds it
: BOMB?     ( -- f ) OTYPE C@ $E8 = ;
: FLINGS
  BOMB? IF  5 MROLLN 4 + TIMER C!  0 OTIMERH C!  THEN      \ it goes off 4 to 8 steps later
  3 MROLLN $FF XOR 3 - X-SPEED!  -2 Y-SPEED!               \ always to the left, 4 to 6
  AAWAKE  BARRIER_FREES ;
