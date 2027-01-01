\ The hero of the later levels in water: how much of his speed up or down is left. hero-later.fth
\ Flags of a cell: 16 water, 32 lava. H_YF: 2 is 0.5, 8 is 0.9, 6 at the surface; see HL_MULY.
BVAR HL_F  BVAR H_FLIGHT  BVAR H_STATE  BVAR H_YF  BVAR ASWIM
WVAR H_VY
PRIM HL_AT A-B         \ ( down -- flags ) of the cell so far below him
: IN-FLUID
  0 HL_AT HL_F C!
  HL_F C@ 32 AND IF EXIT THEN
  HL_F C@ 16 AND 0= IF 0 ASWIM C! EXIT THEN
  H_FLIGHT C@ 254 AND H_FLIGHT C!                          \ no cape in water
  H_STATE C@ 16 = IF  H_VY @ 0< 0= IF  H_VY @ 0= 0= IF 2 H_YF C! EXIT THEN  THEN THEN      \ he sinks
  247 HL_AT 16 AND IF 8 H_YF C! ELSE 6 H_YF C! THEN ;
