\ Positions for effects and shop signs.
BFIELD EFF_YL  BFIELD EFF_YH
PAIR EFFECT-Y EFF_YL EFF_YH
WVAR SPRY
BVAR GPX  BVAR FACING
: EFFECT-Y-POSITION  EFFECT-Y @ SPRY ! ;
: SIGN-ORIGIN  0 GPX C!  0 FACING C! ;
: ABOVE-GOODS  12 SPRY -! ;

\ The link offsets accumulate quarters rounded to the nearest pixel.
BVAR GX  BVAR GX+1  BVAR GY  BVAR GY+1
: CHAIN-ROUNDING
  2 GX C!  2 GY C!
  0 GX+1 C!  0 GY+1 C!  0 FACING C! ;
