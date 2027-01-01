\ Caveman, shopkeeper or damsel in the hero's hands: where they are, and when they come to. mobs-giant.fth, MCARRIED
BVAR H_STATE  BVAR HE_VXL  BVAR HE_VXH  BVAR HE_FACES  WVAR MQX  BVAR MD
PRIM HELD_X -  PRIM HELD_Y -         \ MD pixels from the hero, across or down
PRIM MSTOPS -   PRIM MLOSE -  PRIM MLADY_SPEAR -
: LADY? ( -- f ) OTYPE C@ MT_DAMSEL = ;
: LOWER                  \ 2 lower while he ducks and is slower than 2 pixels a step
  H_STATE C@ 12 = 0= IF EXIT THEN
  HE_VXH C@ $FE = IF  HE_VXL C@ 0= IF EXIT THEN
  ELSE  HE_VXH C@ 2 + $FF AND 4 U< 0= IF EXIT THEN  THEN
  MD C@ 2 + MD C! ;
CALLED LOWER
: HELD-DOWN    LADY? IF 0 MD C! ELSE -12 MD C! THEN  LOWER  HELD_Y ;
: HELD-ACROSS  LADY? IF 4 MD C! ELSE -4 MD C! THEN
  HE_FACES C@ C>S 0< IF MD C@ 8 - MD C! THEN  HELD_X ;
: IS-CARRIED
  HELD-DOWN HELD-ACROSS  OSTATUS C@ 2 OR OSTATUS C!  MSTOPS
  STATUS C@ 98 = IF HAS-LIVES? IF  TICK IF
    OTYPE C@ MT_SHOPKEEPER = IF 2 STATUS C! ELSE 0 STATUS C! THEN
    0 MQX !  MLOSE EXIT  THEN THEN THEN
  MLADY_SPEAR ;
