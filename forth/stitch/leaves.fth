\ Does he leave through the exit? game-rules.fth.
BVAR H_DEAD  BVAR H_STUN  BVAR H_WHIPPING  BVAR IN  WVAR ANIMAT  BVAR MODE  BVAR MODETIME  BVAR IDOLOUT
PRIM H_IS_GROUND -N    \ true: he stands, runs, ducks or looks up
PRIM EXIT_HERE -C      \ true: he is in front of an exit
PRIM IN_ITS_MIDDLE -   \ he is put there, and LEAVES? answers yes
: FREE? ( -- f ) H_DEAD C@ H_STUN C@ OR H_WHIPPING C@ OR 0= ;
: LEAVES-NOW
  FREE? IF  IN C@ 8 AND IF  H_IS_GROUND IF  EXIT_HERE IF
    IN_ITS_MIDDLE  0 ANIMAT !  1 MODE C!
    32 MODETIME C!  EXIT              \ 16 pictures, half a picture a step
  THEN THEN THEN THEN
  0 IDOLOUT C! ;
