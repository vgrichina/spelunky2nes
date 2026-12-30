\ The skeleton's rules: oFakeBones.gml, oSkeleton.gml, reference/creatures.js. STATUS of both: 0 waits, 1 goes.
\ Bones lie there until the hero comes. 20 steps later they get up: then they are another creature.
: SETTLED?     OEXTRA C@ 0<>  UNCHANGED? AND ;                      \ on the floor
: HERO-COMES?  ( he is 1 to 15 lower, from 55 to the left to 71 to the right )
  MDYH C@ 0=  MDYL C@ 1- 255 AND 15 U< AND  MDX @ 55 + 127 U< AND ;
: GETS-UP
  FIND-HERO  HERO-RIGHT? IF 1 ELSE 0 THEN FACING C!
  20 TIMER C!  0 OEXTRA C!  0 X-SPEED!  0 Y-SPEED!  A-SKELETON BECOMES ;
: BONES
  STATUS C@ 0= IF  FIND-HERO  HERO-COMES? IF  1 STATUS C!  20 TIMER C!  THEN THEN
  STATUS C@ IF  TICK IF GETS-UP EXIT THEN  THEN
  SETTLED? IF EXIT THEN
  $10 LOOK-AROUND  MMOVE  51 FALLS  MLANDS  MOVING? IF 0 ELSE MCB C@ THEN OEXTRA C! ;   \ a bullet can push them

\ It walks to a wall and back, but not where it is shut in on both sides. Bank 16: MSTRIP, a block off the grid beside its body?
PRIM MSTRIP A-C  PRIM MSKULL -  PRIM MRATTLES -
: SHUT-LEFT?   ( at x-2 )   MFX C@ 2 U< IF $88 ELSE $44 THEN  MB C@ AND 0<>  254 MSTRIP OR ;
: SHUT-RIGHT?  ( at x+17 )  MFX C@ 15 U< IF $22 ELSE $11 THEN  MB C@ AND 0<>  17 MSTRIP OR ;
: FALLS-APART  DIES MSKULL ;
: WAITS        TICK IF 1 STATUS C! THEN ;
: TURNS        SHUT-LEFT? IF  SHUT-RIGHT? IF EXIT THEN  THEN  TURNS-AT-WALL ;
: WALKS        BUMPED? IF TURNS THEN  1 0 GOES ;
: SKELETON
  KILLED-MOVING?  HAS-LIVES? 0= OR IF FALLS-APART EXIT THEN         \ a ray or a wave takes his lives and no more
  MLANDS  STATUS C@ IF WALKS ELSE WAITS THEN  HERO-IN-REACH? IF MRATTLES THEN ;
