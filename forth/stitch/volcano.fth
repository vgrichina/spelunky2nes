\ A step of the ending's volcano: he and the treasure fly out of it. ending.fth, bank 86
BVAR EN_MANON  BVAR EN_GOLDON  BVAR EN_IMAGE  BVAR EN_NEXT  BVAR EN_ALARM1  BVAR EN_ALARM2
PRIM EN_DUE Y-C        \ does this alarm end now?
PRIM EN_STARTFLY Y-    \ the last place of a thing: 9 he, 19 the treasure
PRIM EN_FLY Y-         \ a thing: 0 he, 10 the treasure
PRIM EN_ROLL A-A
PRIM EN_NEWFLAME -
PRIM EN_KEYS -T        \ B or START?
PRIM EN_GOLDOUT -C     \ has the treasure left the picture below?
PRIM EN_FLAMES -
: VOLCANO-STEP
  0 EN_DUE IF  9 EN_STARTFLY  1 EN_MANON C!  30 EN_ALARM1 C!  THEN
  1 EN_DUE IF  19 EN_STARTFLY  1 EN_GOLDON C!  THEN
  2 EN_DUE IF  EN_NEWFLAME  11 EN_ROLL 10 + EN_ALARM2 C!  THEN
  EN_KEYS IF  2 EN_NEXT C!  THEN
  EN_MANON C@ IF  0 EN_FLY  EN_IMAGE C@ 1+ EN_IMAGE C!  THEN
  EN_GOLDON C@ IF  10 EN_FLY  EN_GOLDOUT IF  2 EN_NEXT C!  THEN THEN
  EN_FLAMES ;
