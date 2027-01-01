\ The speed of a thing that has touched something solid: moveItem in reference/world.js. item-wake.fth, IG-SPEEDS
\ IG_CONTACT: 1 it lies on something, 2 something is above it, 4 beside it
BVAR IG_CONTACT  BVAR VX_LO  BVAR VX_HI  BVAR VY_LO  BVAR VY_HI  BVAR ITEM_BOUNCE_RATIO
PRIM SPEEDS_FALL -                                  \ gravity, 8 pixels a step at most
PRIM ITEM_NEGATE_X -  PRIM ITEM_NEGATE_Y -
PRIM X_HALF -  PRIM X_SLOWS -  PRIM Y_HALF -  PRIM Y_FIFTHS -      \ times 1/2, 3/10, 1/2, 4/5
: TOUCH? ( bits -- f ) IG_CONTACT C@ AND ;
: STOPS-FALLING 0 VY_LO C!  0 VY_HI C! ;
CALLED STOPS-FALLING
: LANDS                 \ only what falls faster than one pixel a step jumps up again
  ITEM_BOUNCE_RATIO C@ 0= IF STOPS-FALLING EXIT THEN
  VY_HI C@ 0= IF STOPS-FALLING EXIT THEN  VY_HI C@ 128 AND IF STOPS-FALLING EXIT THEN
  VY_HI C@ 1 = IF  VY_LO C@ 0= IF STOPS-FALLING EXIT THEN  THEN
  ITEM_NEGATE_Y Y_HALF ;
: SLIDES                \ slower than a tenth of a pixel: it stops
  VX_HI C@ 0= IF  VX_LO C@ 26 U< IF  0 VX_LO C!  EXIT  THEN THEN
  VX_HI C@ 255 = IF  230 VX_LO C@ U< IF  0 VX_LO C!  0 VX_HI C!  EXIT  THEN THEN
  X_SLOWS ;
: TOUCH-SPEEDS
  4 TOUCH? IF  ITEM_NEGATE_X X_HALF  THEN
  1 TOUCH? 0= IF SPEEDS_FALL THEN
  2 TOUCH? IF  VY_HI C@ 128 AND IF  ITEM_NEGATE_Y Y_FIFTHS  THEN THEN
  1 TOUCH? IF  LANDS SLIDES  THEN ;
