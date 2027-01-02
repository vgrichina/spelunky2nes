\ Advance the clock and flash before the other creatures act.
BVAR OLFLAGS  BVAR OLFX_COUNT  BVAR H_DEAD
PRIM age_trails -

: ACTOR-CLOCK
  START-CLOCK
  OLFX_COUNT C@ IF age_trails THEN
  OLFLAGS C@ 4 AND 0= IF EXIT THEN
  COUNT-DOWN
  H_DEAD C@ IF CRUSHED THEN ;
