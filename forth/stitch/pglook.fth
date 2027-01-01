\ What the buttons say while the game is paused: pause.fth, bank 54. Once a picture.
\ GTMP = 255 nothing yet, 0 go on, 2 SELECT alone, 3 or 4 SELECT with B or A held for a second
BVAR GTMP  BVAR PAD  BVAR PG_NEW  BVAR PG_ALONE  BVAR PG_HELD  BVAR PG_WHICH
: NO-SELECT    \ let go of it: that counts if nothing else was pressed with it
  PG_ALONE C@ 1 = IF  2 GTMP C!  THEN
  0 PG_ALONE C!  0 PG_HELD C! ;
: BOTH-HELD
  2 PG_ALONE C!                                  \ letting go of SELECT now makes no new cave
  PAD C@ $C0 AND $C0 = IF  0 PG_HELD C! EXIT  THEN
  PAD C@ $C0 AND PG_WHICH C@ = 0= IF  PAD C@ $C0 AND PG_WHICH C!  0 PG_HELD C! EXIT  THEN
  PG_HELD C@ 1+ PG_HELD C!
  PG_HELD C@ 60 U< IF EXIT THEN
  PG_WHICH C@ C>S 0< IF  4 GTMP C!  ELSE  3 GTMP C!  THEN ;
: PAUSE-KEYS
  255 GTMP C!
  PG_NEW C@ $10 AND IF  0 GTMP C! EXIT  THEN      \ START
  PAD C@ $20 AND 0= IF  NO-SELECT EXIT  THEN
  PG_NEW C@ $20 AND IF  1 PG_ALONE C!  THEN
  PG_ALONE C@ 0= IF EXIT THEN                    \ it was down before he paused
  PAD C@ $C0 AND IF  BOTH-HELD  ELSE  0 PG_HELD C!  THEN ;
