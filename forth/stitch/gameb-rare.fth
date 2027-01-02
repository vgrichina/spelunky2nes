\ Five spare steps to start drawing rubble, one to keep drawing it.
BVAR LATE  BVAR LASTLATE  BVAR SPARE  BVAR EFF_SEEN  BVAR EFF_ANY
: RUBBLE-FITS
  0 EFF_ANY C!
  LATE C@ LASTLATE C@ = IF
    EFF_SEEN C@ 1 AND SPARE C@ 5 U< 0= OR IF
      SPARE C@ IF 1 EFF_SEEN C! EXIT THEN
    THEN
  THEN
  0 EFF_SEEN C! ;
