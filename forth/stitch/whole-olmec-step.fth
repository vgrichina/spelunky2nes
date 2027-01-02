\ One actor step after the hero has moved.
BVAR OLFLAGS  BVAR AHEAD  BVAR SELF
PRIM step_result -

: ACTOR-STEP
  OLFLAGS C@ 4 AND 0= IF EXIT THEN
  0 AHEAD C! 0 SELF C!
  STEPS step_result ;
