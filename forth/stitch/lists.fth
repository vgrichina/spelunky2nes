\ Which list of pictures the shopkeeper and the damsel show: objects/oShopkeeper.gml, objects/oDamsel.gml
\ X = slot; the number of the list goes to GTMP
BVAR GTMP  BFIELD OXF  BFIELD CPIC
PRIM IN_HAND -T        \ true: the hero does not hold this one
PRIM LIES_BY Y-        \ a dead one that still moves: one of the four lists from Y on
PRIM FALLS_BY Y-       \ the same for a stunned one
: SHOWS  ( list -- ) GTMP C! ;
: SHOWN? ( list -- f ) CPIC C@ = ;
: STATE? ( n -- f ) OXF C@ = ;
: WALKS? ( -- f ) OVXL C@ OVXH C@ OR 0<> ;
: KEEPER-LOOKS
  IN_HAND 0= IF  36 SHOWS  HAS-LIVES? IF 35 SHOWS THEN  EXIT  THEN
  99 STATE? IF  43 SHOWS  39 LIES_BY  EXIT  THEN
  98 STATE? IF
    STEADY? 0= IF  39 FALLS_BY EXIT  THEN
    37 SHOWS                                  \ image_speed stays that of the attack
    31 SHOWN? IF EXIT THEN  44 SHOWN? IF EXIT THEN  37 SHOWN? IF EXIT THEN
    38 SHOWS EXIT  THEN
  3 STATE? IF
    34 SHOWS
    34 SHOWN? IF EXIT THEN  31 SHOWN? IF EXIT THEN  44 SHOWN? IF EXIT THEN
    33 SHOWS EXIT  THEN
  2 STATE? IF  44 SHOWS  WALKS? IF 31 SHOWS THEN  EXIT  THEN
  32 SHOWS  WALKS? IF 30 SHOWS THEN ;
: LADY-LOOKS
  56 SHOWS  4 STATE? IF EXIT THEN
  45 SHOWS  IN_HAND 0= IF EXIT THEN
  99 STATE? IF  59 SHOWS  50 LIES_BY  EXIT  THEN
  2 STATE? IF
    WALKS? IF  50 FALLS_BY EXIT  THEN
    48 SHOWS                                  \ image_speed stays that of the run
    47 SHOWN? IF EXIT THEN  48 SHOWN? IF EXIT THEN
    49 SHOWS EXIT  THEN
  47 SHOWS  1 STATE? IF EXIT THEN
  3 STATE? IF  54 SHOWS  FACING C@ IF 55 SHOWS THEN  EXIT  THEN
  6 STATE? IF  57 SHOWS  FACING C@ IF 58 SHOWS THEN  EXIT  THEN
  46 SHOWS ;
