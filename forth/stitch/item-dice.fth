\ The two dice, after item-walk.fth. oShopkeeper.gml:213-277: they count once both have been thrown and lie still.
\ SHOP_BEST: how many lie there, 0 if one is still to be thrown; + 1: what they show together.
BVAR SHOP_BEST  BVAR SHOP_BEST+1
: THROWN?        ( -- n ) OFRAME C@ 1 AND ;
: COUNT-IT       SHOP_BEST C@ 1+ SHOP_BEST C!  OANIM C@ SHOP_BEST+1 C@ + SHOP_BEST+1 C! ;
: DICE-SHOW
  0 SHOP_BEST C!  0 SHOP_BEST+1 C!  0 IG_J C!
  BEGIN  IG_COUNT C@ MORE?  WHILE
    TAKE  IT_DICE IT? IF
      THROWN? 0= IF  0 SHOP_BEST C! EXIT  THEN
      COUNT-IT
    THEN
  REPEAT ;
