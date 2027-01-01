\ The room of scores: what he looks at, and which door he takes. scores.fth, bank 85. The answer is in GTMP.
BVAR GTMP  BVAR H_X  BVAR H_Y  BVAR H_BLOCKS  BVAR NEWDOWN  BVAR SC_PUSHED
BVAR PRIZE_ALL                                   \ 3: he has the gold cup for everything
BVAR BEST_TIME0  BVAR BEST_TIME1                 \ 0: never won
: FLOOR    \ on the floor: the best of each kind, more if he has won, and what the block hides
  1 GTMP C!
  BEST_TIME0 C@ BEST_TIME1 C@ OR IF  $21 GTMP C!  THEN
  SC_PUSHED C@ IF EXIT THEN
  H_BLOCKS C@ 113 U< IF EXIT THEN
  GTMP C@ $40 OR GTMP C! ;
: ROOM-SHOWS
  H_Y C@ 156 U< 0= IF  FLOOR EXIT  THEN
  H_Y C@ 64 U< IF  2 GTMP C! EXIT  THEN
  H_Y C@ 96 U< IF  4 GTMP C! EXIT  THEN
  H_Y C@ 128 U< IF  8 GTMP C! EXIT  THEN
  PRIZE_ALL C@ 3 = IF  $80 GTMP C!  ELSE  16 GTMP C!  THEN ;
: ROOM-DOOR  \ 1 to the title, 2 the changing room, 0 none. He stands in the middle of it
  0 GTMP C!
  H_X C@ 16 - 255 AND 16 U< IF
    H_Y C@ 176 - 255 AND 16 U< IF  24 H_X C!  1 GTMP C!  THEN
    EXIT
  THEN
  PRIZE_ALL C@ 3 = 0= IF EXIT THEN
  NEWDOWN C@ 8 AND 0= IF EXIT THEN               \ up
  H_X C@ 48 - 255 AND 16 U< 0= IF EXIT THEN
  H_Y C@ 144 - 255 AND 16 U< IF  56 H_X C!  2 GTMP C!  THEN ;
