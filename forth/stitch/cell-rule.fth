\ Does this cell stay as it is? Water runs out or makes waves, plants fall with what holds them. area-cells.fth ACHECK.
\ Cells next to it by number: 0 above, 1 left, 2 right, 4 below; by place: 1 above, 42 left, 44 right.
BVAR CKIND  BVAR CR
PRIM AHOLDS A-C       \ that cell, by number, is water or solid
PRIM ASIDE A-C        \ that cell, by number, is solid or a push block fills it
PRIM ATOPAT A-C       \ that cell, by place, is the surface of water
PRIM ATREEAT A-C      \ by place: a tree
PRIM ACLASSAT A-A     \ by place: its class. 16 liquid, 32 tree or leaves
PRIM AKINDCLASS A-A     \ the class of a kind; the low four bits: what it needs
PRIM AISWATER -C      \ this cell is water, not its surface
PRIM AREA_KIND -A     \ what is left when it goes: what was hidden in it, water, or nothing
PRIM ADRYOF A-A       \ what is left of a liquid kind
PRIM ABECOMES A-      \ the cell gets this kind; those around it are asked later
PRIM AWAVETOP -         \ it becomes the surface
CALLED GOES
: GOES          AREA_KIND ABECOMES ;
: NEEDS         CKIND C@ AKINDCLASS 15 AND ;
CALLED PLANT
: PLANT         \ 1 tree or grave: on something. 2 branch: beside a tree. Leaves: 3 held on the right, 4 on the left, 5 on both sides
  NEEDS 0= IF EXIT THEN
  NEEDS 1 = IF  4 ASIDE 0= IF GOES THEN  EXIT  THEN
  NEEDS 2 = IF  42 ATREEAT IF EXIT THEN  44 ATREEAT IF EXIT THEN  GOES EXIT  THEN
  NEEDS 4 = 0= IF  44 ACLASSAT 32 AND 0= IF GOES EXIT THEN  THEN
  NEEDS 3 = 0= IF  42 ACLASSAT 32 AND 0= IF GOES THEN  THEN ;
: RUNS-OUT      CKIND C@ ADRYOF ABECOMES ;
: WATER
  CR C@ 32 U< IF
    1 AHOLDS 0= IF RUNS-OUT EXIT THEN
    2 AHOLDS 0= IF RUNS-OUT EXIT THEN
    4 AHOLDS 0= IF RUNS-OUT EXIT THEN
  THEN
  AISWATER 0= IF PLANT EXIT THEN
  42 ATOPAT IF AWAVETOP EXIT THEN
  44 ATOPAT IF AWAVETOP EXIT THEN
  1 ACLASSAT 16 AND IF EXIT THEN
  0 ASIDE IF EXIT THEN
  AWAVETOP ;
: SETTLES       CKIND C@ AKINDCLASS 16 AND IF WATER EXIT THEN  PLANT ;
