\ The boulder's starting point is the altar marker, twelve pixels down.
WVAR IG_X  WVAR IG_Y  WVAR BL_STATE
BVAR BL_STATE+2  BVAR BL_STATE+3
PAIR BL_Y BL_STATE+2 BL_STATE+3
: PLACE-BOULDER
  IG_X @ BL_STATE !  IG_Y @ 12 + BL_Y ! ;

\ No prices after the keeper clears the shop. A prize retains its marker.
BFIELD OANIM
: CLEAR-PRICE
  OANIM C@ 2 U< IF 0 ELSE 3 THEN OANIM C! ;

\ Mark the fixture's old arrows before the traps bank runs, then flag new ones.
BVAR ITEM_EPOCH
: TRAP-ARROW?  OTYPE C@ IT_ARROW =  OFL C@ 16 AND 0= AND ;
: MARK-OLD-ARROW
  TRAP-ARROW? IF 2 OANIM C! THEN ;
: MARK-NEW-ARROW
  TRAP-ARROW? IF
    OANIM C@ 2 = IF 0 OANIM C! ELSE 1 OANIM C!  ITEM_EPOCH C@ 1+ ITEM_EPOCH C! THEN
  THEN ;
