\ A spear that is out strikes one of the later creatures: area-cells.fth, before its step.
BFIELD OSTATUS  BVAR MFLY
PRIM SPEAR_MEETS -C  PRIM SPEAR_STUNS -C  PRIM SPEAR_THROWS -  PRIM SPEAR_BLEEDS A-  PRIM ALESS A-
: STUNNED        98 STATUS C!  98 MFLY C!  OTYPE C@ MT_SHOPKEEPER = IF 5 TIMER C! ELSE 200 TIMER C! THEN ;
: STRUCK
  SPEAR_MEETS 0= IF EXIT THEN
  SPEAR_STUNS IF
    HAS-LIVES? 0= IF EXIT THEN                                         \ a dead one is not struck again
    STUNNED  SPEAR_THROWS  130 SPEAR_BLEEDS
  ELSE  129 SPEAR_BLEEDS  THEN
  8 SOUND!  OSTATUS C@ 66 OR OSTATUS C!                                \ remember the spear, and no old motion
  2 ALESS ;
