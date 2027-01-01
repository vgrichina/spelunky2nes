\ What a body on the altar is worth to Kali, in halves: item-altar.fth, part 12. The answer is in IG_TMP.
BVAR IG_TMP  BVAR WORTH_WHO  BVAR WORTH_STATE    \ its type and its state, 99 and more: dead
: BODY-WORTH
  WORTH_WHO C@ IT_DAMSEL = IF  16 IG_TMP C! EXIT  THEN          \ dead or alive
  WORTH_STATE C@ 99 U< IF
    2 IG_TMP C!
    WORTH_WHO C@ IT_SHOPKEEPER = IF  24 IG_TMP C!  THEN
    WORTH_WHO C@ IT_CAVEMAN = IF  4 IG_TMP C!  THEN EXIT
  THEN
  1 IG_TMP C!                                                   \ dead: half as much
  WORTH_WHO C@ IT_SHOPKEEPER = IF  12 IG_TMP C!  THEN
  WORTH_WHO C@ IT_CAVEMAN = IF  2 IG_TMP C!  THEN ;
