\ One step of gold or a gem: nobody holds it, no rope, no weapon, no fuse. After item-kind.fth.
BFIELD OFL  BVAR IG_REST_TODO
PRIM IG_BURIED_CHECK -T      \ still in its wall?
PRIM OBJECT_VISIBLE -T
PRIM IG_TREASURE_MOTION -A   \ bit 0: it lies on something
: TREASURE-STEP
  OEXTRA C@ IF  OEXTRA C@ 1- OEXTRA C!  THEN                         \ so long he cannot pick it up
  OFL C@ 32 AND IF  IG_BURIED_CHECK IF EXIT THEN  THEN
  OBJECT_VISIBLE 0= IF  OEXTRA C@ 0= IF 4 MARK THEN  EXIT  THEN
  IG_TREASURE_MOTION 1 AND 0= IF EXIT THEN
  OSTATUS C@ 2 AND IF EXIT THEN
  MOVES? IF EXIT THEN
  OEXTRA C@ IF EXIT THEN
  17 MARK  1 IG_REST_TODO C! ;                                       \ at rest: it can become part of the background
