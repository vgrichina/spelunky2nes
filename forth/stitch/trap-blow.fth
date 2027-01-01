\ A crushing trap has touched him, or not. oPlayer1.gml 1920-1945, game-smash.fth
\ TMOVED: how many touch him. Of the nearest: TO_LEFT, he is not right of its middle; TO_DIR, the way it goes, 1 down.
BVAR TMOVED  BVAR TO_LEFT  BVAR TO_DIR  BVAR TA  BVAR TW
PRIM TR_THIRD -A      \ 0, 1 or 2 by chance
PRIM TR_FLIES AY-     \ his speed in whole pixels: to the side, up or down
PRIM TR_HURT -        \ ten hearts
PRIM TR_LETGO -       \ he drops what he holds
: BLOW
  TMOVED C@ 0= IF EXIT THEN
  TR_THIRD 4 + TA C!
  TO_LEFT C@ IF  0 TA C@ - TA C!  THEN
  250 TW C!  TO_DIR C@ 1 = IF 4 TW C! THEN
  TA C@ TW C@ TR_FLIES
  TR_HURT  TR_LETGO ;
