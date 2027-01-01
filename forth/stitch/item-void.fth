\ At the end of a step: does anybody still sell here? After item-walk.fth.
BVAR IG_VOID  BVAR ROWS  BVAR MKMADE  BVAR IG_KEEPERS  BVAR SHOP_GOODS  BVAR IG_LADY  BVAR IG_THIEF  BVAR IG_MURDER
PRIM SHOP_LIVES -C    \ is there a shopkeeper left?
PRIM SHOP_CLEAR -     \ nothing is for sale any more
: FALLEN                                                             \ the ice caves let him fall out of the room
  IG_VOID C@ IF EXIT THEN
  ROWS C@ 38 = 0= IF EXIT THEN
  MKMADE C@ IG_KEEPERS C@ = 0= IF EXIT THEN                          \ one who has yet to wake still counts
  SHOP_LIVES 0= IF  1 IG_VOID C!  THEN ;
: UNSOLD
  SHOP_GOODS C@ IG_LADY C@ OR 0= IF EXIT THEN
  IG_VOID C@ 1 AND  IG_THIEF C@ OR  IG_MURDER C@ OR IF  SHOP_CLEAR  THEN ;
: STILL-SELLS
  FALLEN UNSOLD
  IG_VOID C@ IF  128 IG_VOID C!  THEN ;                              \ once only, oShopkeeper.gml:396-403: item-price.fth asks bit 7
