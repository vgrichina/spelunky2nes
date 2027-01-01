\ Olmec's yellow balls fly on; at a wall one becomes a creature. reference/area-olmec.js ball, olmec.fth.
\ OLI: the ball looked at, OLJ: the place where it is kept, OLN: how many are still to come.
BVAR OLBALLS  BVAR OLI  BVAR OLJ  BVAR OLN
PRIM OLALLNEAR -      \ every push block counts
PRIM OLPUFFS -        \ every fourth step it leaves a puff behind
PRIM OLFORTH -        \ it goes on by its speed
PRIM OLBACK -         \ and back again
PRIM OLBWALL -T       \ it is in something solid
PRIM OLINSIDE -C      \ it is still in Olmec
PRIM OLROLL2 -C       \ one time in two
PRIM OLROLL4 -A       \ 0 .. 3
PRIM OLROLLN A-A      \ 0 .. A - 1
PRIM OLHATCH A-       \ bat, spider, snake, frog, fire frog
PRIM OLBFALLS -       \ it falls faster, up to 6
PRIM OLKEEPS -        \ it stays: OLI becomes OLJ
: HATCHES
  OLBACK
  OLROLL2 IF  5 OLROLLN OLHATCH  ELSE  OLROLL4 OLHATCH  THEN
  OLALLNEAR ;
: BALL
  OLPUFFS OLFORTH
  OLBWALL IF  OLINSIDE 0= IF HATCHES EXIT THEN  THEN
  OLBFALLS OLKEEPS ;
: BALLS
  OLBALLS C@ 0= IF EXIT THEN
  OLBALLS C@ OLN C!  0 OLI C!  0 OLJ C!  OLALLNEAR
  BEGIN  BALL  OLI C@ 1+ OLI C!  OLN C@ 1- OLN C!  OLN C@ 0= UNTIL
  OLJ C@ OLBALLS C! ;
