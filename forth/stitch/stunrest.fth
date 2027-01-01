\ One of the mines' creatures lies or flies stunned: it comes to on the floor; a dead one stays. mobs-big.fth
PRIM MBOUNCE -
: STUN-PASSES
  MBOUNCE
  HAS-LIVES? IF
    ON-FLOOR? IF  TICK IF 0 STATUS C! THEN  THEN  EXIT     \ the time runs only on the floor
  THEN
  MOVING? IF EXIT THEN
  99 STATUS C!
  ON-FLOOR? IF  OEXTRA C@ 64 OR OEXTRA C!  THEN ;
