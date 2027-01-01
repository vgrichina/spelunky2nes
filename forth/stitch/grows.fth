\ A plant comes in at the left edge of the credits, if there are not too many for the sprites: credits.fth, bank 62.
BVAR EN_K  BVAR EN_NIGHT
PRIM EN_ROLL A-A                                 \ 0 .. A-1
PRIM CR_GROWN A-C                                \ are there A of the kind EN_K already?
PRIM CR_PUTS -                                   \ one more of it, in a free place
: GROWS-NOW     \ 1 a palm, 2 a shrub
  8 EN_ROLL 0= IF  1 EN_K C!  ELSE
    12 EN_ROLL IF EXIT THEN  2 EN_K C!
  THEN
  EN_K C@ 1 = IF
    EN_NIGHT C@ IF  4 CR_GROWN IF EXIT THEN  ELSE  3 CR_GROWN IF EXIT THEN  THEN
  ELSE
    EN_NIGHT C@ IF  2 CR_GROWN IF EXIT THEN  ELSE  1 CR_GROWN IF EXIT THEN  THEN
  THEN
  CR_PUTS ;
