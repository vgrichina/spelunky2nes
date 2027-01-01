\ How far the hero has fallen, and what the landing costs him: hero.fth, at the end of his step.
BVAR H_GEAR_LO  BVAR H_FLIGHT  BVAR H_STATE  BVAR H_STUN  BVAR H_BOUNCED  BVAR FX_DUST
WVAR H_VY  WVAR H_FALL  WVAR H_WALLHURT  WVAR H_HP  WVAR H_STIMER
PRIM H_GEAR_FALL -C  PRIM H_LANDS_HARD -C
BVAR H_N         \ what it costs him
: HURTS
  H_HP @ H_N C@ - H_HP !  FX_DUST C@ 1+ FX_DUST C!
  H_HP @ 1- 0< IF 1 H_DEAD C! THEN
  1 H_STUN C!  1 H_BOUNCED C!  60 H_STIMER +!  64768 H_VY ! ;          \ up again by 3
: FALLS-ON       1 H_FALL +!  H_WALLHURT @ 0= IF EXIT THEN
  H_FALL @ 17 U< IF EXIT THEN  0 H_WALLHURT ! ;
: COST           \ 17 steps one life, 33 two, 49 ten
  H_FALL @ 33 U< IF 1 H_N C! EXIT THEN  H_FALL @ 49 U< IF 2 H_N C! EXIT THEN  10 H_N C! ;
: LANDS          H_LANDS_HARD IF  H_FALL @ 17 U< 0= IF COST HURTS THEN  THEN  0 H_FALL ! ;
: FALL-DAMAGE
  H_GEAR_LO C@ 48 AND H_FLIGHT C@ OR IF  H_GEAR_FALL IF EXIT THEN  THEN \ cape, parachute, jetpack
  H_VY @ 1- 0< 0= IF  H_STATE C@ 14 = 0= IF FALLS-ON EXIT THEN  THEN   \ 14: he climbs
  LANDS ;
