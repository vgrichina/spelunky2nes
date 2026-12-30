\ gen-words.fth: what the rules of the level generators can ask and do, for FAST: words (forth/stitch/README.md).
\ A place is one of SELF LEFT RIGHT ABV ABVL ABVR ABV2 BLW BLW2: the current cell or one of its neighbours. A cell has a
\ kind, a look and marks. Odds are numbers of the tables ODDS_LOW and ODDS_HIGH. Truth is carry clear in most routines.
BVAR COL  BVAR ROW  BVAR CELLNR  BVAR LETTER  BVAR DOORK  BVAR RMX  BVAR RMY  BVAR EXTRA  BVAR LEVEL  BVAR DARK  BVAR HSTATE

INLINE KIND b-A       \ ( place -- kind ) 0 is air
NES: ldy @1 | lda (KB),y
GBC: -
INLINE LOOK b-A       \ ( place -- look )
NES: ldy @1 | lda (LB),y
GBC: -
INLINE MARKS b-A      \ ( place -- marks )
NES: ldy @1 | lda (MB),y
GBC: -
INLINE KIND! ab-      \ ( kind place -- )
NES: ldy @2 | sta (KB),y
GBC: -
INLINE LOOK! ab-      \ ( look place -- )
NES: ldy @2 | sta (LB),y
GBC: -
INLINE MARK ab-       \ ( bits place -- ) more marks
NES: ldy @2 | ora (MB),y | sta (MB),y
GBC: -
INLINE SOLID? b-F     \ ( place -- f ) while a level is made, solid kinds have bit 7
NES: ldy @1 | lda (KB),y | asl a | ge
GBC: -
: OPEN?    ( place -- f ) SOLID? 0= ;

INLINE OF aV-A        \ ( n table -- byte ) the n-th byte of a table, or of an array in memory
NES: tay | lda @2,y
GBC: -
INLINE OF! abV-       \ ( byte n array -- )
NES: ldy @2 | sta @3,y
GBC: -
INLINE ITEM b-A       \ ( n -- byte ) of the thing NEXTITEM has found: 0 type, 1 column, 2 row
NES: ldy @1 | lda (SRCP),y
GBC: -
INLINE ITEM! ab-      \ ( byte n -- )
NES: ldy @2 | sta (SRCP),y
GBC: -

\ random numbers, gen-base.fth
PRIM RANDOM -  PRIM CHANCE Y-N  PRIM WINS Y-N  PRIM BELOW A-A
\ things: type in the accumulator, here or in the cell above
PRIM PUT A-  PRIM PUTABOVE A-  PRIM FIRSTITEM -  PRIM NEXTITEM -N
\ the current cell
PRIM AIM -  PRIM DOWN -  PRIM UP -  PRIM STEP -  PRIM NEXTCELL -N  PRIM OPENROOM -
\ a block, or something soft where nothing is yet
PRIM SOLIDPUT BA-  PRIM SOFTPUT BA-
PRIM BREAKS -T
\ rules of gen-rules.fth
PRIM INSIDE -  PRIM LINKS -  PRIM BONES -  PRIM RUBBLE -  PRIM DOORAT Y-  PRIM COMMON -
BVAR LINK  BVAR TK  BVAR TL  BVAR HSTART  BVAR HSTARTROW
: CHAIN    ( first -- ) LINK C! LINKS ;                        \ what lies above this block, out of a list of odds and things

: HOARD    ( -- ) \ scrTreasureGen for the free cell above: a rock, a jar, or more, by how closed in it is
  IN100 CHANCE IF T_rock PUTABOVE EXIT THEN
  IN40 CHANCE IF T_jar PUTABOVE EXIT THEN
  ROOF? 0= ABVL SOLID? AND ABVR SOLID? AND IF TUNNEL EXIT THEN
  ROOF? ABVL SOLID? ABVR SOLID? OR AND IF ALCOVE ELSE IN_OPEN CHAIN THEN ;
: DOORWAY  ( f -- ) \ here is the entrance, or the exit
  IF 0 DOORAT L_sEntrance ELSE 4 DOORAT L_sExit THEN DOORK C@ SOFTPUT ;
: APART    ( a b -- n ) - 255 AND CABS ;                         \ how many columns or rows
: NEAR-START? ( -- f ) \ is this cell within 48 pixels of the entrance, or 144 in its row?
  COL C@ HSTART C@ APART TK C!  ROW C@ HSTARTROW C@ APART TL C!
  TL C@ 0= IF TK C@ 9 U< EXIT THEN
  TL C@ 3 U< IF TK C@ 3 U< EXIT THEN
  TL C@ 3 = TK C@ 0= AND ;
: NIGHT    ( -- ) HSTATE C@ 6 AND 0= IF DARKNESS CHANCE IF HSTATE C@ 2 OR HSTATE C!  1 DARK C! THEN THEN ;  \ a run has one dark level
: TYPEABOVE ( -- type ) RMY C@ IF RMY C@ DUP + DUP + RMX C@ + PATH_ABOVE OF ELSE 255 THEN ;     \ of the room above
: TEMPLEPLANT ( -- ) \ on a wall of the temple
  O_W250 CHANCE IF 0 COVER_TEMPLE OF ABV COVERUP EXIT THEN
  O_W251 CHANCE IF 1 COVER_TEMPLE OF ABV COVERUP THEN ;
: TEMPLELOOKS ( -- ) \ how a wall of the temple looks: 1 none below, 2 on the right, 4 on the left, 8 in the City of Gold
  0 ODDS C!  ROW C@ BOTTOM C@ U< IF BLW MASONRY? 0= IF 1 ODDS C! THEN THEN
  COVERED? IF
    ODDS C@ IF GOLDCITY? IF 1 ELSE 0 THEN TEMPLE_DOWN OF SELF LOOK! THEN EXIT THEN
  STONEPLANT
  RIGHT MASONRY? 0= IF ODDS C@ 2 OR ODDS C! THEN
  LEFT MASONRY? 0= IF ODDS C@ 4 OR ODDS C! THEN
  GOLDCITY? IF ODDS C@ 8 OR ODDS C! THEN
  ODDS C@ TEMPLE_UP OF SELF LOOK! ;
: LETTER?  ( letter -- f ) LETTER C@ = ;                         \ is it this one? For colon words: IS?
: NEXT-RARE ( -- f ) \ on to the next cell of the room with a letter that only few have. COMMON does the others
  BEGIN NEXTCELL WHILE
    CELLNR C@ BUF OF LETTER C!
    LETTER C@ IF LETTER C@ FIRST_RARE U< IF COMMON ELSE -1 EXIT THEN THEN
  REPEAT 0 ;

\ tables, and arrays in memory
BVAR PATH  BVAR PATH_ABOVE  BVAR PATH_FIFTH  BVAR WALL_LOOK  BVAR WALL_ODDS  BVAR BURIED  BVAR CHAIN_ODDS  BVAR CHAIN_THING
BVAR TREASURE  BVAR SAME_AS  BVAR PRIZE_ODDS  BVAR PRIZE  BVAR GOODS  BVAR SHOPSIGN  BVAR BUF  BVAR BOTTOM
BVAR COVER_TEMPLE  BVAR TEMPLE_UP  BVAR TEMPLE_DOWN
