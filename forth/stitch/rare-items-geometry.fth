\ The lower half of a rope is eight pixels below the upper half.
WVAR IG_SPEED
: ROPE-ADVANCE  IG_SPEED @ 8 + IG_SPEED ! ;

\ A brick piece starts at the middle of its column and row.
BFIELD $00  BFIELD $02
: BRICK-CENTRE  $00 C@ 8 OR $00 C!  $02 C@ 8 OR $02 C! ;
