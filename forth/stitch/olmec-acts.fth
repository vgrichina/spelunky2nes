\ What Olmec does in this step, by OLSTATE. reference/area-olmec.js, olmec.fth. LOW: not 0, he stands on something.
\ 255 the view goes to him, 254 he waits for his clock, 0 rests, 1 jumps, 2 flies to the hero, 4 sinks in lava,
\ 5 hangs over the hero, 6 comes down, 7 throws balls.
BVAR OLSTATE  BVAR OLVIEW  BVAR OLWAIT  BVAR OLNEXT  BVAR OLCOUNT  BVAR OLTOGGLE  BVAR LOW
BVAR OLPULL  BVAR OLSLAMMED  BVAR OLCARRIES  BVAR OLFLAGS  WVAR OLVY
PRIM OLFALLS -        \ he stops falling if he stands
PRIM OLRECOVER -      \ the flight to the hero
PRIM OLSTOPX -        \ no speed to the side
PRIM OLSTOPS -        \ no speed at all
PRIM OLSHAKES A-      \ the picture shakes for so many steps
PRIM OLSLAMIT A-      \ a slam so far below his top
PRIM OLROLL2 -C       \ one time in two
PRIM OLTHROW -        \ one ball
PRIM OL_FLASHES -     \ the flash in his middle
PRIM OLSOUND A-
: VIEW-GOES
  OLVIEW C@ 176 U< IF  OLVIEW C@ 2 + OLVIEW C!  OLFALLS EXIT  THEN
  100 OLWAIT C!  1 OLNEXT C!  254 OLSTATE C!  OLFALLS ;
: RESTS
  OLCOUNT C@ IF OLCOUNT C@ 1- OLCOUNT C! THEN
  OLCOUNT C@ 0= IF 1 OLSTATE C! THEN
  1 OLTOGGLE C!  OLFALLS ;
: JUMPS
  LOW C@ IF  -1024 OLVY !  EXIT  THEN
  10 OLCOUNT C!  2 OLSTATE C!  50 OLSOUND ;
: SINKS         OLSTOPX  26 OLVY !  0 OLPULL C!  10 OLSHAKES  41 OLSOUND ;
: HANGS
  OLCOUNT C@ IF  OLCOUNT C@ 1- OLCOUNT C!  EXIT  THEN
  1280 OLVY !  0 OLSLAMMED C!  51 OLPULL C!  6 OLSTATE C! ;
: ASLEEP?       OLFLAGS C@ 3 AND ;      \ all sleep, or the hero is crushed
: COMES-DOWN
  0 OLCARRIES C!
  LOW C@ 0= IF EXIT THEN
  OLSLAMMED C@ 0= IF  1 OLSLAMMED C!  5 OLSHAKES  64 OLSLAMIT  EXIT  THEN
  0 OLSTATE C!
  OLROLL2 IF  ASLEEP? 0= IF 7 OLSTATE C! THEN  THEN
  OLSTOPS  60 OLCOUNT C!
  ASLEEP? IF  50 OLWAIT C!  5 OLNEXT C!  THEN ;
: THROWS        OL_FLASHES  OLTHROW OLTHROW OLTHROW  0 OLSTATE C!  48 OLSOUND ;
: ACTS
  OLSTATE C@ 254 = IF OLFALLS EXIT THEN
  OLSTATE C@ 128 AND IF VIEW-GOES EXIT THEN
  OLSTATE C@ 0= IF RESTS EXIT THEN
  OLSTATE C@ 1 = IF JUMPS EXIT THEN
  OLSTATE C@ 2 = IF OLRECOVER EXIT THEN
  OLSTATE C@ 4 = IF SINKS EXIT THEN
  OLSTATE C@ 5 = IF HANGS EXIT THEN
  OLSTATE C@ 6 = IF COMES-DOWN EXIT THEN
  THROWS ;
