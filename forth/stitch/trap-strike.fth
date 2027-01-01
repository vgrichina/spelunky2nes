\ A crushing trap on its way, one step. TS: bits 0-1 its way, bit 4 it has struck something. TV: its speed, TK: a wall was in its way.
BVAR TS  BVAR TV  BVAR TK
PRIM TR_KEEP -        \ remember where it was
PRIM TR_AGAINST -A    \ is a wall where it goes?
PRIM TR_ONWARD -      \ TV half pixels on
PRIM TR_INSIDE -T     \ is it in a wall there?
PRIM TR_BACK A-       \ so many half pixels back
PRIM TR_LORD -C       \ does it touch a tomb lord?
PRIM TR_WASFREE -T    \ was nothing beside it on any side before this step?
PRIM TR_RESTS -       \ it waits 50 steps
: STRUCK  TS C@ 16 OR TS C! ;
: STRIKE
  TR_KEEP  TR_AGAINST TK C!
  TS C@ 16 AND 0= IF  TV C@ 8 U< IF  TV C@ 1+ TV C!  THEN THEN
  TR_ONWARD
  TK C@ IF  STRUCK  TR_INSIDE IF 6 TR_BACK ELSE 2 TR_BACK THEN  THEN
  TR_LORD IF STRUCK THEN
  TS C@ 16 AND IF
    0 TV C!
    TK C@ 0= IF  TR_WASFREE IF  TS C@ 3 AND TS C!  TR_RESTS  THEN THEN
  THEN ;
