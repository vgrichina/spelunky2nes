\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Apply the lava or abyss death at the end of the step.
BVAR HL_LAVA  BVAR H_LYING
: HERO-BURNS
  HL_LAVA C@ IF 1 H_DEAD C!  0 H_LYING C! THEN ;
