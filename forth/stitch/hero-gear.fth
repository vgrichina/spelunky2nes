\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ The hero's equipment on leaving the ground.
BVAR H_GEAR_LO  BVAR H_FLIGHT  BVAR H_HANG
: DISARM-HERO-GEAR
  H_GEAR_LO C@ 24 AND IF H_FLIGHT C@ HF_PARA_OPEN AND H_FLIGHT C! THEN ;
: HERO-WALK-OFF
  H_GEAR_LO C@ 24 AND IF H_FLIGHT C@ HF_ARMED OR H_FLIGHT C! THEN
  H_GEAR_LO C@ HG_GLOVES AND IF 5 H_HANG C! THEN ;
\ The jetpack thrusts after spending its fuel.
BVAR H_AY+1  BVAR H_STATE  WVAR H_VY  WVAR H_GRAV  WVAR H_RELEASED  WVAR H_JTIME
: HERO-JET-THRUST
  H_AY+1 C@ 2 - H_AY+1 C!
  -256 H_VY !  0 H_GRAV !  0 H_RELEASED !  1 H_JTIME !  15 H_STATE C! ;
