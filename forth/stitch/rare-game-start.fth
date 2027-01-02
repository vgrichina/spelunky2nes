\ Record the position found by the altar scan.
BVAR GX  BVAR GY  BVAR ALTARCOL  BVAR ALTARROW
: ALTAR-POSITION
  GX C@ ALTARCOL C!  GY C@ ALTARROW C! ;
