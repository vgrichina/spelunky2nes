\ A shopkeeper's welcome, once for each: objects/oShopkeeper.gml, welcomed. Bank 7, game-say.fth. X = he
BVAR TALKMET  BVAR GTMP  BVAR GX  BVAR GX1  BVAR GY  BFIELD OEXTRA
PRIM KEEPER_BIT A-A    \ OEXTRA: the bit of his number
PRIM TALK_TIMES AY-  PRIM TALK_KISS A-  PRIM TALK_NUMBER A-
: SHOP-KIND ( -- n ) OEXTRA C@ 7 AND ;
: GREETS
  OEXTRA C@ KEEPER_BIT GTMP C!
  TALKMET C@ GTMP C@ AND IF EXIT THEN
  TALKMET C@ GTMP C@ OR TALKMET C!
  0 GX C!  0 GY C!  0 GX1 C!
  SHOP-KIND 6 = IF  $E8 3 TALK_TIMES  THEN       \ the dice house: what a bet costs
  SHOP-KIND 7 = IF  1 TALK_KISS  THEN            \ what a kiss costs
  SHOP-KIND SAY_WELCOME + TALK_NUMBER ;
