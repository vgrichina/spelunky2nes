\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Falling below the floor and touching lava both end the hero's life.
BVAR HL_LAVA  BVAR H_BOUNCED  BVAR H_WIN_SAFE  BVAR H_WIN_OR  BVAR ASWIM  BVAR HL_T
WVAR H_HP  WVAR H_VX  WVAR H_VY
PRIM HL_BELOW -C  PRIM HL_AT A-A
: HERO-FLUID-STEP
  0 HL_LAVA C!
  HL_BELOW IF
    0 H_VY !  1 HL_LAVA C!
  ELSE
    H_WIN_SAFE C@ IF
      H_WIN_OR C@ 16 AND ASWIM C@ OR 0= IF 0 HL_T C! EXIT THEN
    THEN
    6 HL_AT 18 AND 18 = IF 26 H_VY !  2 HL_LAVA C! THEN
  THEN
  HL_LAVA C@ IF 0 H_HP !  0 H_VX !  1 H_BOUNCED C! THEN
  0 HL_AT 18 AND HL_T C!
  HL_T C@ 16 = IF HL_T C@ ASWIM C! THEN ;
