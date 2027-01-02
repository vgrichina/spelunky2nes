\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Spike shoes and ducking keep him from slipping.
BVAR HL_COL  BVAR H_STATE  BVAR H_GEAR_LO  BVAR H_XF  BVAR H_YF
: HERO-SLIPPING
  HL_COL C@ 2 AND 0= IF EXIT THEN
  H_STATE C@ 12 = IF EXIT THEN
  H_GEAR_LO C@ HG_SPIKES AND IF EXIT THEN
  5 H_XF C!  6 H_YF C! ;
