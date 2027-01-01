\ A saucer's ray or Olmec's wave meets a creature: `beamed` in reference/area-ice.js. Banks 47, area-ufo.fth.
BVAR AREA_NUMBER  BVAR TDIRTY
PRIM ALESS A-  PRIM MREMOVE -
: WEAKENED      \ three lives less. The magma man's have no sign
  OTYPE C@ AT_MAGMAMAN = IF
    LIVES C@ 3 U< IF  0 LIVES C!  ELSE  LIVES C@ 3 - LIVES C!  THEN
  ELSE  3 ALESS  THEN ;
: SUMMONED?     ( -- f ) AREA_NUMBER C@ 4 = OTYPE C@ MT_SPIDER = AND ;          \ Olmec's spiders would go on with lives below 0
: FLUNG         -1 X-SPEED!  -6 Y-SPEED! ;
: BEAMED
  WEAKENED
  SUMMONED? IF  HAS-LIVES? 0= IF MREMOVE EXIT THEN  THEN
  FLUNG
  OTYPE C@ MT_CAVEMAN = IF  HAS-LIVES? 0= IF  STATUS C@ 98 U< IF 99 STATUS C! THEN  THEN THEN     \ the mines' code does not ask for his lives
  OFL C@ 1 AND 0= IF  TDIRTY C@ 1+ TDIRTY C!  THEN ;                            \ asleep, and now it has a speed: the traps look again
