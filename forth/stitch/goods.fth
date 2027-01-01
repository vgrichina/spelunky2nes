\ He holds something with a price, and the shopkeeper waits or goes after him: game-say.fth, bank 7.
BVAR HELD_NONE  BVAR GTMP
PRIM GOODS_PRICE -T    \ GX, GY, GX1 = what it costs, and whether it costs anything
PRIM TALK_WAITS -C     \ there is a shopkeeper who cares
PRIM HELD_TYPE -A
PRIM TALK_NUMBER A-
: WARES
  HELD_NONE C@ C>S 0< IF EXIT THEN
  GOODS_PRICE 0= IF EXIT THEN
  TALK_WAITS 0= IF EXIT THEN
  HELD_TYPE GTMP C!
  GTMP C@ T_DAMSEL = IF  SAY_DAMSEL TALK_NUMBER EXIT  THEN
  GTMP C@ IT_ANKH = IF  SAY_ANKH TALK_NUMBER EXIT  THEN
  GTMP C@ T_PASTE - SAY_GOODS + TALK_NUMBER ;
