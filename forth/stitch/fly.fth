\ The fly of the tomb lord, after its step: `fly` in reference/area-temple.js. Bank 51, area-lord.fth, with giants.fth.
\ It goes on until it is out of the view, at a wall, or meets somebody: him first, then the first creature, a damsel last.
PRIM FLY_AWAY -C  PRIM FLY_AT_WALL -C  PRIM FLY_AT_HIM -C  PRIM FLY_THROWS_HIM -  PRIM FLY_HITS_ANOTHER -C
PRIM MREMOVE -  PRIM AFX_AT AY-
: WOUNDS-HIM     \ two lives, a dead man none
  H_HP @ 1- 0< IF EXIT THEN
  H_HP @ 2 - H_HP !  H_HP @ 1- 0< IF 1 H_DEAD C! THEN ;
: FLY-MEETS
  FLY_AWAY IF MREMOVE EXIT THEN
  FLY_AT_WALL IF  8 SOUND!  34 0 AFX_AT  MREMOVE EXIT THEN            \ a puff of smoke
  FLY_AT_HIM IF  WOUNDS-HIM FLY_THROWS_HIM  MREMOVE EXIT THEN
  FLY_HITS_ANOTHER IF MREMOVE THEN ;
