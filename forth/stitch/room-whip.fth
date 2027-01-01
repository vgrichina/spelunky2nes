\ His whip in the title and scores rooms: 12 steps from the press on, as hero-actions.fth counts them. room.fth
\ H_STATE: 10 stands, 11 runs, 12 and 13 ducks or looks up, 24 turns over an edge.
BVAR H_WHIPPING  BVAR H_WHIPTIMER  BVAR H_STATE  BVAR NEWDOWN  BVAR IN
BVAR TL_FACING         \ 255: he looks left
BVAR TL_SWING          \ the side the whip comes from
: STARTS
  NEWDOWN C@ 64 AND 0= IF EXIT THEN  H_STATE C@ 24 = IF EXIT THEN
  IN C@ 4 AND IF  H_STATE C@ 10 U< 0= IF  H_STATE C@ 14 U< IF EXIT THEN  THEN THEN     \ down and B on the ground is no whip
  1 H_WHIPPING C!  13 H_WHIPTIMER C! ;
: ROOM-WHIP
  H_WHIPPING C@ 0= IF  STARTS  H_WHIPTIMER C@ 0= IF EXIT THEN  THEN
  H_WHIPTIMER C@ 1- H_WHIPTIMER C!
  H_WHIPTIMER C@ 2 U< IF 0 H_WHIPPING C! THEN
  H_WHIPTIMER C@ 7 = IF TL_FACING C@ TL_SWING C! THEN
  H_WHIPTIMER C@ 11 = IF TL_FACING C@ 255 XOR TL_SWING C! THEN ;
