\ Do the spikes under him turn red? He dies on them, or falls into them dead: oPlayer1.gml 1961-1982
WVAR H_VY  BVAR H_STUN  WVAR H_FALL
PRIM REDDEN_UNDER -
: REDDENS              \ only going down, and stunned or after 5 steps in the air
  H_VY @ 0< IF EXIT THEN  H_VY @ 0= IF EXIT THEN
  H_STUN C@ 0= IF  H_FALL @ 5 U< IF EXIT THEN  THEN
  REDDEN_UNDER ;
