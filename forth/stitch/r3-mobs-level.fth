\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
BVAR AREA_NUMBER  BVAR M_TRAP_BYTES  BVAR M_TRAP_STATE
: LEVEL-CLEAR
  RESET-MOBS
  AREA_NUMBER C@ 3 = IF 255 M_TRAP_BYTES C!  0 M_TRAP_STATE C! THEN ;
