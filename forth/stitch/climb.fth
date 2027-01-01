\ What shows on him: puffs, bubbles, and his picture on a rope or a ladder. game-rare.fth.
BVAR FX_DUST  BVAR OLDHP  BVAR H_HP  BVAR ASWIM  BVAR FX_SWAM  BVAR LTIME  BVAR AREA_NUMBER  BVAR GIVEN
BVAR GHOST_LOOT_WAITING  BVAR H_STATE  BVAR H_ROPECOUNT  BVAR IN  BVAR ANIM
PRIM FX_HERO -  PRIM FX_ICE_DRIP -  PRIM FX_SWIM_FRAME -  PRIM FX_KAPALA -
PRIM LOOT_GEMS -       \ a diamond of the ghost gets its slot when one has opened up
PRIM ON_ROPE -C        \ is it a rope he climbs, not a ladder?
: DROPS                \ every 4 steps in the ice, every 8 in the water of the Jungle
  LTIME C@ 3 AND 0= IF
    AREA_NUMBER C@ 2 = IF  FX_ICE_DRIP EXIT  THEN
    AREA_NUMBER C@ 1 = IF  LTIME C@ 7 AND 0= IF  GIVEN C@ IF FX_SWIM_FRAME THEN  THEN THEN
  THEN ;
: PUFFS
  FX_DUST C@ 0= IF
    OLDHP C@ H_HP C@ = 0= IF  OLDHP C@ H_HP C@ - $FF AND 99 U< IF  FX_HERO EXIT  THEN THEN
    ASWIM C@ FX_SWAM C@ = IF  DROPS EXIT  THEN
  THEN  FX_HERO ;
CALLED PUFFS
: CLIMB                \ scripts/characterSprite.gml 185-191
  PUFFS  FX_KAPALA
  GHOST_LOOT_WAITING C@ IF LOOT_GEMS THEN
  H_STATE C@ 14 = IF
    A_CLIMB ANIM C!
    H_ROPECOUNT C@ IF  ON_ROPE IF
      A_ROPE ANIM C!  IN C@ 4 AND IF  A_ROPEDOWN ANIM C!  THEN  THEN THEN
  THEN ;
