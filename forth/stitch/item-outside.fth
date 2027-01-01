\ What is for sale and has left the shop, after item-walk.fth. oItem.gml:58-80, oDice.gml:25-32: no longer for sale, and its keeper minds.
BVAR IG_VOID  BVAR SHOP_GOODS  BVAR IG_ANGRY  BVAR IG_KEEPERS  BVAR IG_LADY  BVAR SHOP_BEST
PRIM SHOP_CLEAR -  PRIM SHOP_FIND A-C  PRIM SHOP_SLOT_IN -C  PRIM SHOP_SEEN -C  PRIM SHOP_MINDS -
: NO-PRICE     OTYPE C@ IT_PASTE U< 0= IF  0 OANIM C!  THEN ;        \ dice and the damsel are below
: LOOK         SHOP_SLOT_IN 0= IF  SHOP_SEEN IF  NO-PRICE SHOP_MINDS  THEN  THEN ;
CALLED LOOK
: WARE         133 MARKED? 0= IF                                     \ gone, out of view, at rest
  IT_DICE IT? IF LOOK EXIT THEN  OANIM C@ 1 = IF LOOK THEN  THEN ;
CALLED WARE
: SORT-OUT
  OTYPE C@ IT_DICE U< IF EXIT THEN
  OTYPE C@ IT_PARAPICKUP 1+ U< IF WARE EXIT THEN
  IT_ANKH IT? IF WARE EXIT THEN
  IT_BOMB IT? IF  IT_BOMB SHOP_BEST C!  THEN ;                       \ BOMB-WATCH asks
: OUTSIDE
  IG_VOID C@ 1 AND IF  SHOP_GOODS C@ IF SHOP_CLEAR THEN  THEN
  IG_ANGRY C@ IG_KEEPERS C@ = IF EXIT THEN                           \ all of them already
  0 SHOP_BEST C!
  IG_LADY C@ IF  IT_DAMSEL SHOP_FIND IF LOOK THEN  THEN
  0 IG_J C!
  BEGIN  IG_COUNT C@ MORE?  WHILE  TAKE SORT-OUT  REPEAT ;
