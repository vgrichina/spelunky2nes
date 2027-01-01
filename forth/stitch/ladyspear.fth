\ Does a spear trap's spear hit the damsel in slot X, and what it does to her. area-cells.fth, AREA_LADY_SPEAR; oDamsel.gml
BVAR AREA_NUMBER  BVAR ASPEARS  BVAR BLOCKSLEFT  BVAR HIGH  BVAR SIDES  BVAR MFLY
PRIM LADY_HELD -C      \ has he got her?
PRIM HER_FLOOR -C      \ then: is there ground under her?
PRIM SPEARS_NEAR -     \ BLOCKSLEFT: how many touch her; of the nearest one HIGH = steps left, SIDES = her way
PRIM LETS_HER_GO -
PRIM ALESS A-  PRIM AFX_DROPS A-
PRIM SHE_IS_HIT -      \ the last word: the answer is yes
PRIM SHE_IS_SAFE -     \ the last word: the answer is no
: LADY-SPEARED
  AREA_NUMBER C@ 1 AND 0= IF SHE_IS_SAFE EXIT THEN         \ only the jungle and the temple have such traps
  ASPEARS C@ 0= IF SHE_IS_SAFE EXIT THEN
  OTYPE C@ MT_DAMSEL = 0= IF SHE_IS_SAFE EXIT THEN
  STATUS C@ 4 = IF SHE_IS_SAFE EXIT THEN
  STATUS C@ 2 = IF                                         \ stunned: only on the ground
    LADY_HELD IF  HER_FLOOR 0= IF SHE_IS_SAFE EXIT THEN
    ELSE  MCB C@ 0= IF SHE_IS_SAFE EXIT THEN  THEN THEN
  SPEARS_NEAR
  BLOCKSLEFT C@ 0= IF SHE_IS_SAFE EXIT THEN
  HIGH C@ 23 - $FF AND 9 U< 0= IF SHE_IS_SAFE EXIT THEN    \ age 19 to 27, oDamsel.gml 172-193
  LETS_HER_GO
  0 OVXL C!  SIDES C@ OVXH C!  0 OVYL C!  $FA OVYH C!      \ 4 aside, 6 up
  120 TIMER C!  2 STATUS C!  2 MFLY C!
  2 ALESS  $81 AFX_DROPS  8 SOUND!  SHE_IS_HIT ;
