\ A new level: in which of its 4 x 4 rooms are the shops? THINGS has four bytes for each thing: what, column, row, more.
BVAR IG_SHOP  BVAR SHOP_DICE  BVAR SHOP_DICE+1  BVAR SHOP_SP  BVAR IG_R
PRIM SHOP_THING Y-A   \ byte Y of this thing
PRIM SHOP_ONWARD -C   \ to the next one; false behind the last
PRIM SHOP_QUARTER A-A \ 1-10, 11-20, 21-30, 31- : 0 to 3
PRIM SHOP_STOREY A-A  \ 1-8, 9-16, 17-24, 25- : 0, 4, 8, 12
PRIM SHOP_OPENS -     \ IG_SHOP = 4 * row + column joins IG_ROOMS
: HIS-SHOP
  3 SHOP_THING IG_R C!                                               \ from MOBS_INIT: bits 0-2 his shop, bit 6 he guards the exit
  IG_R C@ 64 AND IF EXIT THEN
  2 SHOP_THING SHOP_STOREY SHOP_SP C!
  1 SHOP_THING SHOP_QUARTER SHOP_SP C@ OR IG_SHOP C!
  SHOP_OPENS
  IG_R C@ 7 AND 6 = IF  IG_SHOP C@ SHOP_DICE C!  THEN
  IG_R C@ 7 AND 7 = IF  7 SHOP_DICE+1 C!  THEN ;                     \ kisses
: FIND-SHOPS
  BEGIN  0 SHOP_THING IF
    0 SHOP_THING IT_SHOPKEEPER = IF HIS-SHOP THEN
  ELSE EXIT THEN  SHOP_ONWARD WHILE REPEAT ;
