\ A fly of the tomb lord meets a creature: 2 lives, and it is thrown up, stunned. area-lord.fth, bank 51
BVAR TDIRTY  BVAR MFLY  WVAR MQX
PRIM ALESS A-          \ so many lives less
PRIM AFLY_SPEED -      \ sideways as fast as the fly
PRIM AFLY_HELD -T      \ does he hold it?
PRIM AFLY_HAWK -       \ a hawkman: no 256 steps more on the floor
PRIM MLOSE -  PRIM MTHIRD -
: IT? ( type -- f ) OTYPE C@ = ;
: LADY-HIT
  AFLY_HELD IF  0 MQX !  MLOSE  AFLY_SPEED  THEN
  MTHIRD  -6 Y-SPEED!  2 STATUS C!  2 MFLY C!  120 TIMER C! ;
: FLY-HITS
  AT_MAGMAMAN IT? IF                                       \ his lives have no sign
    LIVES C@ 2 U< IF  0 LIVES C!  ELSE  LIVES C@ 2 - LIVES C!  THEN
  ELSE  2 ALESS  THEN
  0 X-SPEED!  AFLY_SPEED  -4 Y-SPEED!
  OFL C@ 1 AND 0= IF  TDIRTY C@ 1+ TDIRTY C!  THEN         \ it was asleep: as in AREA_HIT
  OSTATUS C@ 2 OR OSTATUS C!
  MT_DAMSEL IT? IF LADY-HIT EXIT THEN
  AT_HAWKMAN IT? IF AFLY_HAWK THEN
  8 OLDNOISE C!  98 MFLY C!
  MT_CAVEMAN IT? IF  STATUS C@ 98 U< IF  HAS-LIVES? 0= IF  99 MFLY C!  THEN THEN THEN   \ the mines' code does not ask for his lives
  MFLY C@ STATUS C!
  AT_MAGMAMAN IT? IF  APIC C@ AQ_MAGMAMAN 2 + = IF EXIT THEN  THEN     \ a dying one goes on dying: oMagmaMan.gml:42-48
  20 TIMER C! ;
