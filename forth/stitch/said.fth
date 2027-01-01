\ What the items' code has noted in IG_SAY becomes a message: game-say.fth.
BVAR IG_SAY  BVAR IG_MURDER  BVAR GX  BVAR GX1  BVAR GY
PRIM TALK A-           \ this text, without a large number
PRIM TALK_NUMBER A-    \ this text with the number in GX, GY, GX1
PRIM TALK_TIMES AY-    \ the number: a price that grows by 500 a level
PRIM TALK_KISS A-      \ the number: 5000 a level, so many times
PRIM DICE_SUM -        \ the dice are added to GX
: SAYS? ( n -- f ) IG_SAY C@ = ;
: SAID-WHAT
  IG_SAY C@ 0= IF EXIT THEN
  0 GY C!  0 GX1 C!  0 GX C!
  IG_SAY C@ C>S 0< IF  1 GX C!  THEN             \ bit 7: his own sacrifice, the damsel
  IG_SAY C@ 127 AND IG_SAY C!
  2 SAYS? IF  $E8 3 TALK_TIMES  THEN
  4 SAYS? IF  $E8 3 TALK_TIMES  THEN
  6 SAYS? IF  GX C@ IF 3 TALK_KISS ELSE 1 TALK_KISS THEN  THEN   \ too poor for what he held: the damsel's price
  IG_SAY C@ 8 - $FF AND 2 U< IF  DICE_SUM  THEN
  IG_MURDER C@ IF  IG_SAY C@ 10 - $FF AND 3 U< IF
    0 IG_SAY C!  SAY_CRIMES TALK  EXIT  THEN THEN
  IG_SAY C@ TALK_NUMBER  0 IG_SAY C! ;
