\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
BVAR MC0  BVAR MC1
PAIR SHOT-VY MC0 MC1
: SHOT-VERTICAL
  MROLL MC0 C!  MROLL MT C!  MC0 C@ MT C@ - SHOT-VY ! ;

BVAR MMURDER  BVAR MOLD
PRIM MEIGHT -  PRIM MROLL4 -A
: KEEPER-DEATH-ROLL
  1 MMURDER C!  MEIGHT  MROLL4 1+ MOLD C! ;
