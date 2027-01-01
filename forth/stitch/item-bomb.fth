\ A burning bomb in a shop, after item-walk.fth. oBomb.gml:50-62: nearer than 96 to a shopkeeper, and all of them mind.
BFIELD OTIMERL  BFIELD OTIMERH
PRIM SHOP_SLOT_IN -C  PRIM SHOP_BOMB_NEAR -C  PRIM SHOP_ALL_MIND -
: BURNING?     ( -- n ) OTIMERL C@ OTIMERH C@ OR ;
: IN-SHOP      SHOP_SLOT_IN IF  SHOP_BOMB_NEAR IF  SHOP_ALL_MIND  IG_COUNT C@ IG_J C!  THEN  THEN ;   \ once is enough
: BOMB-WATCH
  0 IG_J C!
  BEGIN  IG_COUNT C@ MORE?  WHILE
    TAKE  IT_BOMB IT? IF
      128 MARKED? 0= IF  BURNING? IF IN-SHOP THEN  THEN
    THEN
  REPEAT ;
