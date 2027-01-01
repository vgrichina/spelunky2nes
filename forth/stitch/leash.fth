\ The ball and chain hold him back: between his speeds and his move. Bank 15, game-ball.fth.
BVAR BALLS  WVAR FARX  BVAR FARXH  BVAR FARYH          \ how far the ball is from him
BVAR CELL  BVAR LASTCELL                               \ the same without the sign, across and down
WVAR H_VX  BVAR H_VXH  WVAR H_VY  BVAR H_VYH  WVAR H_FALL  BVAR H_INPUT
BVAR ORIG  BVAR ORIG_Y                                 \ which way he went, if his speed was too small to keep
PRIM CHAIN_TAUT -C     \ measures the chain: may it be taut?
PRIM BALL_SWINGS -     \ a quarter of his speed, the other way
: TAUT? ( n -- f ) 25 U< 0= ;
: HOLDS-X
  H_VX @ IF  H_VXH C@ FARXH C@ XOR $80 AND IF EXIT THEN
  ELSE  ORIG C@ 0= IF EXIT THEN  ORIG C@ FARXH C@ XOR $80 AND IF EXIT THEN  THEN
  0 H_VX !  0 ORIG C! ;
: HANGS                \ on the chain, with the ball above him
  0 H_FALL !
  FARX @ 0= IF EXIT THEN
  FARXH C@ $80 AND IF 2 ELSE 1 THEN H_INPUT C@ AND IF EXIT THEN      \ he holds against it
  H_VX @ IF  BALL_SWINGS EXIT  THEN
  ORIG C@ IF EXIT THEN
  FARXH C@ $80 AND IF 1 ELSE $FF THEN H_VXH C! ;
CALLED HANGS
: HOLDS-Y
  H_VY @ IF  H_VYH C@ FARYH C@ XOR $80 AND IF EXIT THEN  H_VYH C@ $80 AND 0= IF HANGS THEN
  ELSE  ORIG_Y C@ 0= IF EXIT THEN  ORIG_Y C@ FARYH C@ XOR $80 AND IF EXIT THEN  ORIG_Y C@ $80 AND 0= IF HANGS THEN  THEN
  0 H_VY ! ;
: LEASH
  BALLS C@ 0= IF EXIT THEN
  CHAIN_TAUT 0= IF EXIT THEN
  CELL C@ TAUT? IF HOLDS-X THEN
  LASTCELL C@ TAUT? IF HOLDS-Y THEN ;
