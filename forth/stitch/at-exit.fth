\ Does the hero stand on a way out? game-rules.fth, AT_EXIT. GX becomes its middle
BVAR HLEVEL  BVAR HEND_COL  BVAR HEND_ROW
PRIM EXIT_COLUMN A-C   \ ( cell -- f ) is he within 8 pixels of the middle of that column?
PRIM EXIT_ROW A-C      \ and of that row?
PRIM SECOND_DOOR -C    \ the gold door or that of the black market
PRIM HE_LEAVES -  PRIM HE_STAYS -      \ the answers
: AT-EXIT
  HLEVEL C@ 0= IF  PRACTICE_BACK_COL EXIT_COLUMN IF
    PRACTICE_BACK_ROW EXIT_ROW IF HE_LEAVES EXIT THEN  HE_STAYS EXIT  THEN THEN
  SECOND_DOOR IF HE_LEAVES EXIT THEN
  HEND_COL C@ EXIT_COLUMN IF  HEND_ROW C@ EXIT_ROW IF HE_LEAVES EXIT THEN  THEN
  HE_STAYS ;
