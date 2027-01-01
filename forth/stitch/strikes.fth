\ A ray or a wave hits the hero: area-cells.fth. First the rays, and if none has stunned him the waves.
BVAR H_STUN  BVAR H_STIMER  BVAR MGONE  WVAR H_HP
PRIM STRIKE_FINDS A-C  PRIM STRIKE_THROWS -
: LOSES          ( n -- ) \ a dead man loses nothing more
  H_HP @ 1- 0< IF DROP EXIT THEN
  H_HP @ SWAP - H_HP !  H_HP @ 1- 0< IF 1 H_DEAD C! ELSE 0 H_DEAD C! THEN ;
: RAY-ENDS       255 OTYPE C!  0 OFL C!  1 MGONE C! ;
: STRIKES
  AT_LASER STRIKE_FINDS IF  20 H_STIMER C!  3 LOSES  STRIKE_THROWS  RAY-ENDS  THEN
  H_STUN C@ H_DEAD C@ OR IF EXIT THEN
  AT_PSYCHICWAVE STRIKE_FINDS IF  40 H_STIMER C!  1 LOSES  STRIKE_THROWS  THEN ;
