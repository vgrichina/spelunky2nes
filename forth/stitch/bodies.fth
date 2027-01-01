\ A caveman or damsel who dies keeps the slot: counted here, once for each. game-mobs.fth, COUNT_BODY and LADY_SAYS
BVAR OLDNOISE  BVAR GTMP  BVAR MEN_DEAD  BVAR LADIES_DEAD  BFIELD OXF  BFIELD CWAIT  BFIELD CPIC
: NOISE  ( n -- ) OLDNOISE C! ;
: BODY-COUNTS
  OXF C@ 99 = 0= IF EXIT THEN
  CWAIT C@ 128 AND IF EXIT THEN                          \ counted before
  CWAIT C@ 128 OR CWAIT C!
  OTYPE C@ T_CAVEMAN = IF
    20 NOISE  OSTATUS C@ 64 AND IF EXIT THEN
    MEN_DEAD C@ 255 = 0= IF MEN_DEAD C@ 1+ MEN_DEAD C! THEN  EXIT
  THEN
  21 NOISE  OFL C@ 64 AND IF EXIT THEN                   \ her landing has counted already, even if she was hit again
  LADIES_DEAD C@ 255 = 0= IF LADIES_DEAD C@ 1+ LADIES_DEAD C! THEN ;
\ GTMP = her new pictures, CPIC the old ones
: LADY-CRIES
  GTMP C@ 56 = IF 28 NOISE EXIT THEN
  GTMP C@ 48 U< IF EXIT THEN
  GTMP C@ 56 U< 0= IF EXIT THEN
  GTMP C@ 54 U< IF                                       \ thrown, or hit: only when that begins
    CPIC C@ 48 U< 0= IF  CPIC C@ 54 U< IF EXIT THEN  THEN
  THEN
  21 NOISE ;
