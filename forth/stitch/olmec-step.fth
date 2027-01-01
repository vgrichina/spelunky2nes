\ One step of Olmec: he carries the hero, moves, meets walls and lava, and then does what his state says.
\ reference/area-olmec.js olmec, olmec.fth. OLFREE: nothing touches him but perhaps the floor.
BVAR OLCARRIES  BVAR OLFREE  BVAR OLSTATE  BVAR OLSTANDS  BVAR LOW  BVAR OLPULL  WVAR OLVX  WVAR OLVY
PRIM OLUNDER -C       \ the hero touches him from any side
PRIM OLRIDES -C       \ the hero is on him or in him
PRIM OLTAKES -        \ the hero goes as far as he does
PRIM OLMOVES -        \ he moves; makes OLFREE
PRIM OLTOP -T         \ something solid above him, left, right, below, in him
PRIM OLLEFT -T
PRIM OLRIGHT -T
PRIM OLBOTTOM -A
PRIM OLIN -T
PRIM OLLAVA A-T       \ lava so far below his top
PRIM OLSLAMIT A-
PRIM OLADDX A-        \ signed
PRIM OLADDY A-
PRIM OLBOUNCED -      \ 0.8 of his speed, the other way
PRIM OLSTOPX -
PRIM OLDIES -
PRIM OLACTS -
PRIM OLBODY -         \ his blocks go where he is
: PULL          OLPULL C@ OLVY +! ;
: FALLS         OLVY @ 0< IF PULL EXIT THEN  OLVY @ 1536 U< IF PULL THEN ;
: MEETS-WALLS
  OLTOP IF  240 OLSLAMIT  1 OLADDY  OLVY @ 0< IF OLBOUNCED THEN  THEN
  OLLEFT IF  1 OLADDX  OLSTOPX  THEN
  OLRIGHT IF  255 OLADDX  OLSTOPX  THEN ;
: TURNS         0 OLVX @ - OLVX ! ;
: LEAVES-WALLS
  OLTOP IF  256 OLVY !  THEN
  OLLEFT IF TURNS ELSE  OLRIGHT IF TURNS THEN  THEN
  OLIN IF  254 OLADDY  THEN ;
: STEPS
  OLCARRIES C@ IF OLTAKES ELSE  OLUNDER IF OLTAKES THEN  THEN
  OLMOVES  FALLS
  OLFREE C@ 0= IF MEETS-WALLS THEN
  64 OLLAVA IF  4 OLSTATE C!  THEN
  254 OLLAVA IF OLDIES EXIT THEN
  0 OLCARRIES C!  OLRIDES IF  1 OLCARRIES C!  THEN
  OLFREE C@ 0= IF  OLBOTTOM LOW C!  THEN
  LOW C@ OLSTANDS C!
  OLACTS
  OLFREE C@ 0= IF LEAVES-WALLS THEN
  OLBODY ;
