\ What Kali says to a gift: scrGetFavorMsg.gml. item-altar.fth, part 12. The answer is in IG_TMP; 20 gives a thing, 23 life.
BVAR IG_TMP  BVAR FAVOUR_LO  BVAR FAVOUR_HI        \ the favour, with a sign
BVAR KALI_GIFT                                   \ how many gifts he has had
BVAR ALTAR_BOMBS  BVAR ALTAR_BOMBS_HI
PRIM KA_OWES -N                                  \ is the favour less than 32 for each gift?
: ANGRY        \ -15 and more: 16
  15 IG_TMP C!  FAVOUR_HI C@ 255 = IF  FAVOUR_LO C@ 241 U< 0= IF  16 IG_TMP C!  THEN THEN ;
: MUCH         \ 64 and more
  KALI_GIFT C@ 3 U< 0= IF
    KA_OWES IF  24 IG_TMP C!  ELSE  23 IG_TMP C!  THEN EXIT
  THEN
  23 IG_TMP C!
  ALTAR_BOMBS_HI C@ IF EXIT THEN
  ALTAR_BOMBS C@ 80 U< 0= IF EXIT THEN
  3 KALI_GIFT C!  99 ALTAR_BOMBS C!  22 IG_TMP C! ;
: FAVOUR-SAYS
  FAVOUR_HI C@ $80 AND IF  ANGRY EXIT  THEN
  FAVOUR_HI C@ IF  MUCH EXIT  THEN
  FAVOUR_LO C@ 64 U< 0= IF  MUCH EXIT  THEN
  FAVOUR_LO C@ 0= IF  17 IG_TMP C! EXIT  THEN
  FAVOUR_LO C@ 32 U< 0= IF
    KALI_GIFT C@ 2 U< IF  2 KALI_GIFT C!  20 IG_TMP C!  ELSE  21 IG_TMP C!  THEN EXIT
  THEN
  FAVOUR_LO C@ 16 U< IF  18 IG_TMP C! EXIT  THEN
  KALI_GIFT C@ IF  19 IG_TMP C!  ELSE  1 KALI_GIFT C!  20 IG_TMP C!  THEN ;
CALLED MUCH
