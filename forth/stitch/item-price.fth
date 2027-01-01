\ An item of the level that has just woken, see item-shop.fth: OEXTRA was its price, or the face of a die, and goes to OANIM.
BFIELD OTYPE  BFIELD OEXTRA  BFIELD OANIM  BFIELD OFL  BVAR IG_VOID  BVAR SHOP_GOODS
: A?           ( type -- f ) OTYPE C@ = ;
: PRIZE-ONLY   OEXTRA C@ 2 AND IF  3 OANIM C!  ELSE  0 OANIM C!  THEN ;     \ a shopkeeper was angry before it woke: the prize stays one
: PRICE
  OEXTRA C@ IF
    1 SHOP_GOODS C!
    IG_VOID C@ 128 AND IF  IT_DICE A? 0= IF PRIZE-ONLY EXIT THEN  THEN
    OEXTRA C@ OANIM C!
  THEN ;
CALLED PRICE
: WOKEN
  OTYPE C@ IT_DICE U< 0= IF                                                \ nugget and flare crate have none
    OTYPE C@ IT_PARAPICKUP 1+ U< IF PRICE ELSE  IT_ANKH A? IF PRICE THEN  THEN
  THEN
  0 OEXTRA C!  OFL C@ 32 OR OFL C! ;
