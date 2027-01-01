\ The saucer's wreck: it burns, falls, and bursts on the first thing that it meets. Bank 47, area-ufo.fth
PAIR OVY OVYL OVYH
PRIM AFX_AT AY-  PRIM AFLIES -  PRIM ASEEN -  PRIM APUT AY-  PRIM AHITS AY-C  PRIM ABURSTS -  PRIM MREMOVE -
PRIM WRECK_MEETS -C                              \ is a creature in its way? Not a damsel or a ghost
: WRECK
  37 0 AFX_AT  AFLIES                            \ flames
  OVYH C@ 6 U< IF 154 OVY +! THEN
  ASEEN  0 4 APUT
  14 9 AHITS 0= IF  WRECK_MEETS 0= IF EXIT THEN THEN
  0 0 APUT  ABURSTS  MREMOVE ;
