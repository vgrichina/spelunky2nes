\ He has taken the idol: what is left of the ceiling above it comes down, and the door nearest to him opens. game-smash.fth
\ TR_IDOLC: column of the idol, 128 or more if the level has no such room. TR_DOWN: 3, they have just begun.
BVAR TR_IDOLC  BVAR TN  BVAR TK  BVAR AIDOL  BVAR TR_DOWN  BVAR TA  BVAR TW  PAIR TR_OFF TA TW
PRIM TR_ABOVE A-C  PRIM TR_COMES -C  PRIM TR_QUAKE A-  PRIM TR_SIDE -  PRIM TR_DOORAT A-C  PRIM TR_OPEN A-
CALLED OPENS-LEFT
: OPENS-LEFT     \ if the nearer one is broken, the other
  TR_IDOLC C@ 4 - TR_DOORAT IF  TR_IDOLC C@ 4 - TR_OPEN EXIT  THEN
  TR_IDOLC C@ 3 + TR_OPEN ;
: OPENS-RIGHT
  TR_IDOLC C@ 3 + TR_DOORAT IF  TR_IDOLC C@ 3 + TR_OPEN EXIT  THEN  OPENS-LEFT ;
: CEILING        \ six cells; TK: how many fall
  0 TK C!  0 TN C!
  BEGIN  TN C@ 6 U<  WHILE
    TR_IDOLC C@ TN C@ + 3 - TR_ABOVE IF  TR_COMES IF TK C@ 1+ TK C! THEN  THEN
    TN C@ 1+ TN C!
  REPEAT ;
: TAKEN
  TR_IDOLC C@ 128 AND IF EXIT THEN
  CEILING  TK C@ 0= IF EXIT THEN
  0 AIDOL C!  3 TR_DOWN C!  20 TR_QUAKE
  TR_SIDE                                  \ TR_OFF: he is so far right of the left door's side; 0 to 127, both open
  TR_OFF @ 0< IF OPENS-LEFT EXIT THEN
  TR_OFF @ 128 U< IF OPENS-LEFT THEN  OPENS-RIGHT ;
