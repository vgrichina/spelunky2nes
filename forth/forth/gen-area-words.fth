\ gen-area-words.fth: what the rules of levels 5-15 can ask and do besides gen-words.fth, for FAST: words. The kinds of a cell
\ are the numbers Q_ here. A class is such a number too, but 0 for all solids. Two rows lie above the map, -2 and -1.
BVAR WALLTYPE  BVAR HROWS  BVAR HSTATE2  BVAR HFLAGS2  BVAR HFLAGS3
BVAR MASKS  BVAR CAVE  BVAR ROOMCOL  BVAR GRAVE_LOOK  BVAR COVER_LUSH  BVAR COVER_TEMPLE  BVAR TEMPLE_UP  BVAR TEMPLE_DOWN

: UPPER?   ( n -- f ) 2 + ROW C@ 2 + 255 AND SWAP U< ;         \ does this row lie above row n of the map?
: WET?     ( place -- f ) MARKS 128 AND ;
: ROOF?    ( -- f ) 0 UPPER? IF 0 ELSE ABV2 SOLID? THEN ;      \ is the second cell above solid? Over the sky is nothing
: WALL     ( number sort -- ) DUP WALLTYPE C!  WALL_LOOK OF SWAP SOLIDPUT  INSIDE ;   \ sort 0 or 3, of WALL_LOOK

\ the list of all that was made
PRIM ENTRY A-  PRIM GONE -  PRIM SEEK AY-C
\ A creature or a picture at a place, a plant where nothing is, which look the water has there
PRIM BEAST AY-  PRIM FACING -  PRIM PIC Y-  PRIM COVERUP AY-  PRIM SHADE AY-
\ where is this cell?
PRIM INSHOP -C  PRIM SEAM -C  PRIM AWAY -C  PRIM NEARDOOR -  PRIM CLIMBABLE AY-C
\ rules of gen-plants.fth
PRIM WEBUP -  PRIM ALCOVE -  PRIM TREASURES -  PRIM SPEARS -  PRIM TREE -  PRIM STONELOOK -
