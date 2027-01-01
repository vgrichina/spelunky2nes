\ The Ice Caves drip: one cell of the picture is looked at every four steps. game-particles.fth, FX_ICE_DRIP
BVAR GIVEN  BVAR SPARE  BVAR DRIP_ON
PRIM DRIP_CELL -C      \ whose turn it is: what it is goes to DRIP_ON. No: outside the level
PRIM DRIP_UNDER -C     \ is there nothing under it?
PRIM DRIP_FALLS A-     \ from that many pixels below its top
: ON? ( kind -- f ) DRIP_ON C@ = ;
: DRIPS
  GIVEN C@ 0= IF EXIT THEN  SPARE C@ 9 U< IF EXIT THEN     \ only when the last step had time left
  DRIP_CELL 0= IF EXIT THEN
  IK_ICEBOTTOM ON? IF 4 DRIP_FALLS EXIT THEN
  IK_THINICE ON? IF 9 DRIP_FALLS EXIT THEN
  IK_ICE ON? IF  DRIP_UNDER IF 15 DRIP_FALLS THEN  THEN ;
