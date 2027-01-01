\ What he takes by touching it: the nearest piece of treasure, and one of each kind of supplies. After item-walk.fth.
BVAR IG_VOID  WVAR IG_X  WVAR IG_Y  WVAR IG_VX  WVAR IG_BEST  WVAR IG_SPEED  WVAR IG_DISTANCE
INLINE GOT? W-F       \ ( slot|-1 -- f ) is it a slot?
NES: lda @1H | asl a | lt
GBC: -
PRIM COLLECT_NEXT -C         \ X = the next item near his box, if there is one
PRIM COLLECT_FARTHER -C      \ IG_SPEED = how far it is; not nearer than IG_DISTANCE?
PRIM COLLECT_MISSES -C       \ do the boxes not touch, or is its middle in a wall?
: SHUT-IN?   ( -- f ) OFL C@ 32 AND IF  OSTATUS C@ 1 AND  ELSE  0  THEN ;
: HIS?       ( -- f ) OANIM C@ 0= IF  1  ELSE  OANIM C@ 3 = IF  1  ELSE  IG_VOID C@ 1 AND  THEN THEN ;  \ with a price only once the shopkeeper is angry
: GEM        COLLECT_FARTHER IF EXIT THEN  COLLECT_MISSES IF EXIT THEN  ITS-SLOT IG_BEST !  IG_SPEED @ IG_DISTANCE ! ;
: BAG        IG_X @ GOT? IF EXIT THEN  COLLECT_MISSES IF EXIT THEN  ITS-SLOT IG_X ! ;
: BOX        IG_Y @ GOT? IF EXIT THEN  COLLECT_MISSES IF EXIT THEN  ITS-SLOT IG_Y ! ;
: PILE       IG_VX @ GOT? IF EXIT THEN  COLLECT_MISSES IF EXIT THEN  ITS-SLOT IG_VX ! ;
: SUPPLY     IT_BOMBBAG IT? IF BAG EXIT THEN  IT_BOMBBOX IT? IF BOX EXIT THEN  IT_ROPEPILE IT? IF PILE THEN ;
: CHOOSE     SHUT-IN? IF EXIT THEN  TREASURE? IF GEM EXIT THEN  HIS? IF SUPPLY THEN ;
: COLLECTS   BEGIN COLLECT_NEXT WHILE CHOOSE REPEAT ;
