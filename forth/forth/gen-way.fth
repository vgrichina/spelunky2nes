\ gen-way.fth: how a level of 5-16 begins: its size, its border and the way through it, for all areas (scrInitLevel
\ 78-166, scrLevelGen). In bank 32, with tables of its own (AREA way of compiler/gen-areas-tables.js): the numbers
\ 80 and 81, a wall and one that nothing breaks, are the same in all areas.
FAST-WORDS ../forth/gen-words.fth
FAST-WORDS ../forth/gen-area-words.fth
BVAR BORDERLOOK  BVAR MARKETWAY  BVAR VOIDLOOK
FAST: MARK2  ( mark -- ) HFLAGS2 C@ OR HFLAGS2 C! ;
FAST: EDGE   AIM  CC C@ Q_lushB SOLIDPUT  RANDOM ;                    \ RANDOM: gold in it? The look stays all the same
PRIM EDGE -
FAST: BORDER \ in the order of the original, column by column; the 43rd has two blocks. The ice has no floor
  HFLAGS3 C@ 2 AND IF 4 ELSE AREANR C@ THEN BORDERLOOK OF CC C!     \ 4: City of Gold
  0 COL C! BEGIN
    0 ROW C!  EDGE
    COL C@ 0= COL C@ 41 = OR IF
      BEGIN ROW C@ 1+ ROW C!  EDGE  ROW C@ BOTTOM C@ = UNTIL
    ELSE AREANR C@ 1 = 0= IF BOTTOM C@ ROW C!  EDGE THEN THEN
    COL C@ 1+ COL C!  COL C@ 43 = UNTIL ;
FAST: AREA   ( -- n ) LEVEL C@ 9 U< IF 0 ELSE LEVEL C@ 13 U< IF 1 ELSE 2 THEN THEN ;
FAST: LAKE?  ( -- f ) AREANR C@ 0= HSTATE2 C@ 2 AND 0= AND IF LAKES CHANCE ELSE 0 THEN ;
FAST: SIZED \ which area, and its height. A lake? That is the first roll of a level
  AREA AREANR C!  AREANR C@ DUP + DUP + DUP + DUP + AOFF C!
  AREANR C@ 1 = IF 38 ELSE LAKE? IF 1 LAKE C!  1 HFLAGS2 C!  42 ELSE 34 THEN THEN HROWS C!
  HROWS C@ 1- BOTTOM C! ;
: MARKET?    ( -- f ) HSTATE C@ 8 AND 0 =  HSTATE2 C@ 2 AND  AND ;
FAST: MARKET-WAY
  0 TK C! BEGIN TK C@ MARKETWAY OF TK C@ PATH OF!  TK C@ 1+ TK C!  TK C@ 16 = UNTIL
  0 STARTX C!  3 ENDX C!  1 MKT C!  HSTATE C@ 8 OR HSTATE C!  4 MARK2 ;
: SHORES \ under the last row of rooms: the lake's upper and lower half
  4 BEGIN 1 -  8 OVER PATH 12 + + C!  7 OVER PATH5 + C!  DUP 0 = UNTIL DROP ;
: LAKE-ROOMS
  SHORES
  0 3 RAND BEGIN DUP ENDX C@ = WHILE DROP 0 3 RAND REPEAT  9 SWAP PATH5 + C! ;
FAST: GRAVEYARD?  CEMETERIES CHANCE IF 1 CEM C!  2 MARK2 THEN ;
FAST: ABYSS \ the ice: its side walls go on below the map, a row of blocks lies at y = 640, the last two rows are black
  36 ROW C! BEGIN
    0 COL C!  AIM
    BEGIN  ROW C@ 36 - VOIDLOOK OF SELF LOOK!  STEP  COL C@ 42 = UNTIL
    ROW C@ 1+ ROW C!  ROW C@ 38 = UNTIL
  38 BOTTOM C! ;
FAST: DEEPROW
  40 ROW C!  0 COL C!
  BEGIN  AIM  0 ENTRY  Q_lush SELF KIND!  RANDOM  COL C@ 1+ COL C!  COL C@ 43 = UNTIL
  37 BOTTOM C! ;
HEX
: MOAI?    ( -- f ) \ I1
  LEVEL C@ 9 = IF O_L215 ODDS? EXIT THEN
  LEVEL C@ A = IF O_L216 ODDS? EXIT THEN
  LEVEL C@ B = IF O_L217 ODDS? EXIT THEN -1 ;
: ICE-ROOMS \ scrLevelGen 212-237: moai, alien ship or yeti lair
  HSTATE2 C@ 4 AND 0 = IF
    MOAI? IF  HSTATE2 C@ 4 OR HSTATE2 C!  10 MARK2
      6  L220A L220Z RAND L220BA L220BZ RAND ROOMAT C! THEN EXIT THEN
  O_L222 ODDS? IF  20 MARK2
    L224A L224Z RAND L225A L225Z RAND ROOMAT  7 OVER C!  1 +
    BEGIN DUP 3 AND WHILE DUP 3 AND 3 = IF 9 ELSE 8 THEN OVER C! 1 + REPEAT DROP
    EXIT THEN
  O_L234 ODDS? IF 40 MARK2 1 MKT C! THEN ;
: PIT-ROOMS ( n -- n ) \ T1, scrLevelGen 71-88: the sacrifice pit takes a whole column, before the path is found
  PITS ODDS? IF
    BEGIN DUP STARTX C@ = WHILE DROP 0 3 RAND REPEAT
    7 OVER 0 ROOMAT C!  8 OVER 1 ROOMAT C!  8 OVER 2 ROOMAT C!  9 OVER 3 ROOMAT C!
    80 MARK2  1 IDOL C!  1 DAMSEL C! THEN ;
: TEMPLE-PATH \ MAKE-PATH of gen-rules.fth, with the pit, and with Lady Xoc's room in the City of Gold
  0 3 RAND DUP STARTX C! PX C!  1 HERE-ROOM C!  0 3 RAND PIT-ROOMS DROP  WAY-DOWN
  HFLAGS3 C@ IF 6 0 3 RAND 2 ROOMAT C! THEN ;
: OLMEC-WAY \ O2: planned as in every level, but for the numbers of its rooms and the rolls it is all in vain
  MAKE-PATH  HSTATE2 C@ 8 AND IF 6 0 3 RAND 2 ROOMAT C! THEN  MAKE-SHOP ;
: PHASE-WAY
  HLEVEL C@ 10 = IF OLMEC-WAY EXIT THEN
  HLEVEL C@ 3 AND 1 = IF HSTATE C@ FD AND HSTATE C! THEN
  SEEDED SIZED PLANES
  AREANR C@ 2 = IF
    HSTATE2 C@ 8 AND IF 2 HFLAGS3 C! THEN
    BORDER TEMPLE-PATH MAKE-SHOP  0 RMX C! 0 RMY C! EXIT THEN
  AREANR C@ 1 = IF ABYSS BORDER DEEPROW MAKE-PATH ICE-ROOMS MAKE-SHOP
  ELSE
    BORDER
    MARKET? IF 0 3 RAND DROP 0 3 RAND DROP MARKET-WAY
    ELSE MAKE-PATH  LAKE C@ IF LAKE-ROOMS THEN  MAKE-SHOP THEN
    GRAVEYARD?
  THEN  0 RMX C! 0 RMY C! ;
DECIMAL
