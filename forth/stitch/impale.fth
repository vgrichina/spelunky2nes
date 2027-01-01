\ Does he fall into spikes? game-rules.fth.
BVAR H_DEAD  WVAR H_VY  BVAR H_STUN  WVAR H_FALL
PRIM SPIKES_UNDER -    \ answers for SPIKES?: are there any where he is
: IMPALES             \ only going down, and stunned or after 5 steps in the air
  H_DEAD C@ IF EXIT THEN
  H_VY @ 0< IF EXIT THEN  H_VY @ 0= IF EXIT THEN
  H_STUN C@ 0= IF  H_FALL @ 5 U< IF EXIT THEN  THEN
  SPIKES_UNDER ;
