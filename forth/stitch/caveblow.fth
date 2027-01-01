\ Does a blow count for a caveman, and how long is he stunned? game-particles.fth
\ HIT_BY: 0 whip, 1 machete, 2 mattock, 3 stomp, 4 thing, 5 bullet, 6 blast
BVAR HIT_BY  BVAR HIT_FLY  BFIELD OXF  BFIELD OTIMERL
PRIM BLOW_COUNTS -     \ the last word: the answer is yes
PRIM BLOW_MISSES -     \ the last word: the answer is no
: CAVE-BLOW
  OXF C@ 98 U< 0= IF                             \ stunned already: only a machete, bullet or blast
    HIT_BY C@ 1 = 0= IF  HIT_BY C@ 5 - $FF AND 2 U< 0= IF  BLOW_MISSES EXIT  THEN THEN THEN
  98 OXF C!  98 HIT_FLY C!  200 OTIMERL C!
  HIT_BY C@ 4 U< IF  OSTATUS C@ 191 AND OSTATUS C!  THEN
  HIT_BY C@ 5 = IF  20 OTIMERL C!  THEN
  BLOW_COUNTS ;
