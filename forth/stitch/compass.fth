\ The compass: an arrow at the edge of the picture, towards the exit: scrDrawHUD.gml 52-74. game-draw.fth, PUT_COMPASS
\ SPRX, SPRY: the exit's place in the picture, then the arrow's. COMPASS_TURN: 64 mirrored
WVAR SPRX  WVAR SPRY  BVAR COMPASS_TURN
PRIM COMPASS_AIMS -C  PRIM COMPASS_DRAWS A-
: AT-SIDE
  SPRY @ 0< IF 19 SPRY ! ELSE
    SPRY @ 240 U< 0= IF 206 SPRY !  F_COMPASS_DOWN_LEFT COMPASS_DRAWS EXIT THEN      \ lower than the picture: into the corner
    SPRY @ 19 U< IF 19 SPRY ! THEN  SPRY @ 210 U< 0= IF 210 SPRY ! THEN  THEN
  F_COMPASS_LEFT COMPASS_DRAWS ;
CALLED AT-SIDE
: COMPASS-SHOWS
  COMPASS_AIMS 0= IF EXIT THEN
  SPRX @ 0< IF  0 COMPASS_TURN C!  8 SPRX !  AT-SIDE EXIT  THEN
  SPRX @ 241 U< 0= IF  64 COMPASS_TURN C!  256 SPRX !  AT-SIDE EXIT  THEN            \ the mirrored piece is 8 left of its origin
  SPRY @ 0< IF EXIT THEN  SPRY @ 240 U< IF EXIT THEN                                \ he sees it
  SPRX @ 4 U< IF 4 SPRX ! THEN                                                      \ the leftmost 8 pixels are not shown
  0 COMPASS_TURN C!  204 SPRY !  F_COMPASS_DOWN COMPASS_DRAWS ;
