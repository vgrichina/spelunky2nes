\ The giant spider on the ceiling: it waits until the hero is under it, or it was hurt. oGiantSpiderHang.gml, reference/creatures.js.
PRIM GHANG_DIES -     \ something solid is in it
PRIM GHANG_NEAR -C    \ the hero is nearer than 90
PRIM GHANG_BORN -     \ the same slot becomes the giant spider
PRIM MGTOUCH YA-  BVAR MAY
: CELL-IN-IT?   MFY C@ 8 AND IF  MW1 C@ 32 AND  ELSE  MW0 C@ 2 AND  THEN ;      \ at (x+16, y+8)
: UNDER-IT?     MDX @ 9 - 15 U< ;                                               \ x + 9 .. x + 23
: STAYS         24 MAY C!  3 0 MGTOUCH ;
: GIANT-HANGS
  0 LOOK-AROUND
  CELL-IN-IT? IF GHANG_DIES EXIT THEN
  16 8 MPOINT IF GHANG_DIES EXIT THEN
  OHP C@ 10 U< IF GHANG_BORN EXIT THEN
  MW0 C@ 64 AND 0= IF                                                           \ nothing holds it any more
    0 -16 MPOINT 0= IF GHANG_BORN EXIT THEN
  THEN
  FIND-HERO
  UNDER-IT? IF  MDYH C@ 0= IF  MDYL C@ IF  GHANG_NEAR IF GHANG_BORN EXIT THEN  THEN THEN THEN
  STAYS ;
