\ MCOST for the shopkeeper: has he something in his hands that is not paid, and who will go after him? After item-walk.fth.
BVAR IG_COST  BVAR IG_KEPT  BVAR IG_HELD+1  BVAR SHOP_ROOM  BVAR SHOP_STYLE  BVAR SHOP_BEST+1  BFIELD OEXTRA
PRIM SHOP_HELD_PRICED -C
PRIM SHOP_HERO_IN -C  \ is he in a shop? SHOP_ROOM says in which
PRIM SHOP_NEXT -C     \ X = the next shopkeeper who lives; SHOP_BEST+1 counts
PRIM SHOP_HIS_ROOM -A \ the shop this shopkeeper stands in
PRIM SHOP_FOLLOWS -   \ his bit in IG_KEPT
: FOLLOWER
  OEXTRA C@ 7 AND 6 = IF EXIT THEN                                   \ he keeps the dice
  SHOP_HIS_ROOM SHOP_STYLE C@ = IF  SHOP_FOLLOWS  THEN ;
: IN-HIS-HANDS
  0 IG_COST C!  0 IG_KEPT C!
  IG_HELD+1 C@ 128 AND IF EXIT THEN
  SHOP_HELD_PRICED 0= IF EXIT THEN
  1 IG_COST C!
  SHOP_HERO_IN 0= IF EXIT THEN
  SHOP_ROOM C@ SHOP_STYLE C!  0 SHOP_BEST+1 C!
  BEGIN  SHOP_NEXT  WHILE  FOLLOWER  REPEAT ;
