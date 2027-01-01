\ Which of its pictures a thing shows that has several: OFACE. game-step.fth, for all things near him
BVAR GTMP              \ its kind, then how many steps its pictures take, 1/30 s each
PRIM TURN_ROLLS -C     \ is it faster than 2 pixels a step?
PRIM FX_FLARE -        \ a spark
: IS?            ( kind -- f ) GTMP C@ = ;
: DIE-TURNS            \ it rolls while it is fast, then until it lies. 0 lies, else the picture
  TURN_ROLLS IF
    FACING C@ 1+ FACING C!  FACING C@ 7 U< 0= IF 1 FACING C! THEN  EXIT
  THEN
  OVYL C@ OVYH C@ OR 0= IF 0 FACING C! THEN ;
: HOW-MANY
  IT_FLARECRATE IS? IF 15 GTMP C! EXIT THEN                \ image_speed 0.2
  IT_TELEPORTER IS? IF 16 GTMP C! EXIT THEN                \ 1
  IT_FLARE 128 - IS? IF FX_FLARE 20 GTMP C! EXIT THEN      \ 0.3 of two
  GTMP C@ IT_FISHBONE 128 - U< IF  GTMP C@ IT_LAMPITEM 128 - U< 0= IF 3 GTMP C! EXIT THEN  THEN    \ lamps that have fallen
  0 GTMP C! ;                                              \ one picture, or a side
: THING-TURNS
  OFL C@ 2 AND IF EXIT THEN
  OTYPE C@ 127 AND GTMP C!
  IT_DICE IS? IF DIE-TURNS EXIT THEN
  HOW-MANY  GTMP C@ 0= IF EXIT THEN
  FACING C@ 1+ FACING C!  FACING C@ GTMP C@ U< 0= IF 0 FACING C! THEN ;
