\ gen-area-words.fth: what the rules of levels 5-15 can ask and do besides gen-words.fth, for FAST: words. The kinds of a cell
\ are the numbers Q_ here. A class is such a number too, but 0 for all solids. Two rows lie above the map, -2 and -1.
BVAR WALLTYPE  BVAR HROWS  BVAR STARTX  BVAR HSTART  BVAR HSTARTROW  BVAR HSTATE2  BVAR HFLAGS2  BVAR HFLAGS3
BVAR MASKS  BVAR CAVE  BVAR ROOMCOL  BVAR ROOMROW  BVAR GRAVE_LOOK  BVAR COVER_LUSH
BVAR SQUARES  BVAR PICS  BVAR COVER_DARK  BVAR ICE_LOOK  BVAR MOAI_NUMBER  BVAR MOAI_LOOK

INLINE MARKS! ab-     \ ( marks place -- )
NES: ldy @2 | sta (MB),y
GBC: -
: UPPER?   ( n -- f ) 2 + ROW C@ 2 + 255 AND SWAP U< ;         \ does this row lie above row n of the map?
: WET?     ( place -- f ) MARKS 128 AND ;
: ROOF?    ( -- f ) 0 UPPER? IF 0 ELSE ABV2 SOLID? THEN ;      \ is the second cell above solid? Over the sky is nothing
: ALTAR?   ( kind -- f ) DUP Q_sacAltarLeft = SWAP Q_sacAltarRight = OR ;
: STONE?   ( place -- f ) KIND Q_temple - 255 AND STONES U< ;  \ a wall of the temple
: GOLDCITY? ( -- f ) HFLAGS3 C@ 2 AND ;
: CAVELOOK ( row -- look ) 3 AND DUP + DUP + COL C@ 3 AND + CAVE OF ;     \ of the wall behind COL
: ROOM-BELOW? ( -- f ) \ two free cells without water, and not at the bottom
  ROW C@ 4 + 255 AND HROWS C@ U<  BLW SOLID? BLW2 SOLID? OR 0= AND  BLW WET? BLW2 WET? OR 0= AND ;
: SCARAB   ( -- ) 21 BELOW 10 + EXTRA C!  T_scarab BLW BEAST ;
: AWAY?    ( -- f ) \ is this cell more than 64 pixels from the entrance?
  COL C@ HSTART C@ APART TK C!  ROW C@ HSTARTROW C@ APART TL C!
  TK C@ 5 U< TL C@ 5 U< AND IF 16 TK C@ SQUARES OF TL C@ SQUARES OF + U< ELSE -1 THEN ;
: INSHOP   ( -- f ) \ is this cell in a shop?
  ROW C@ 2 + ROOMROW OF TK C!  TK C@ 16 U< IF TK C@ COL C@ ROOMCOL OF + PATH OF 4 - 255 AND 2 U< ELSE 0 THEN ;
: SEAM     ( -- f ) COL C@ 254 AND DUP 10 = OVER 20 = OR SWAP 30 = OR ;    \ do two rooms meet here?
: WALL     ( number sort -- ) DUP WALLTYPE C!  WALL_LOOK OF SWAP SOLIDPUT  INSIDE ;   \ sort 0 or 3, of WALL_LOOK

\ the list of all that was made
PRIM ENTRY A-  PRIM GONE -  PRIM SEEK AY-C
\ A creature or a picture at a place, a plant where nothing is, which look the water has there
PRIM BEAST AY-  PRIM FACING -  PRIM PIC Y-  PRIM COVERUP AY-  PRIM SHADE AY-
\ where is this cell?
PRIM NEARDOOR -  
\ rules of gen-plants.fth
PRIM WEBUP -  PRIM ALCOVE -  PRIM TREASURES -  PRIM SPEARS -  PRIM TREE -  PRIM SURFACE -  PRIM TOMBLORD -
PRIM STONELOOK -
