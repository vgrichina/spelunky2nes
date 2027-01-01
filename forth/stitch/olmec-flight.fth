\ Olmec has jumped: he flies to the hero, and hangs still when he is over him. reference/area-olmec.js, olmec.fth.
\ GX, GY and GXF, GYF: how far the hero is right of him and below him, whole pixels and 1/256.
BVAR OLSTATE  BVAR OLCOUNT  BVAR OLTOGGLE  BVAR LOW  BVAR OLPULL  BVAR OLFLAGS  BVAR GXF  BVAR GYF
WVAR OLVX  WVAR OLVY  WVAR GX  WVAR GY
PRIM OLSTOPX -        \ no speed to the side
PRIM OLSTOPS -        \ no speed at all
PRIM OLFARTHER -      \ makes GX .. GYF
PRIM OLROLLN A-A      \ 0 .. A - 1
PRIM OLSOUND A-
: LANDS         33 OLSOUND  0 OLSTATE C!  OLSTOPS  61 OLROLLN 40 + OLCOUNT C! ;
: WHICH-WAY     \ not if the hero is over his 65 pixels
  OLSTOPX
  GX @ 0< IF  -64 OLVX !  EXIT  THEN
  GX @ 64 U< IF EXIT THEN
  GX @ 64 = IF  GXF C@ 0= IF EXIT THEN  THEN
  64 OLVX ! ;
: TO-RIGHT      64 OLVX +! ;
: TO-LEFT       64 OLVX -! ;
: SWAYS         \ faster while OLTOGGLE is 1, then slower, and so on
  OLVX @ 0= IF EXIT THEN
  OLVX @ 0< IF  OLTOGGLE C@ IF TO-LEFT ELSE TO-RIGHT THEN
  ELSE          OLTOGGLE C@ IF TO-RIGHT ELSE TO-LEFT THEN  THEN
  OLVX @ 511 + 1023 U< IF EXIT THEN
  1 OLTOGGLE C@ - OLTOGGLE C! ;
CALLED HANGS
: HANGS         5 OLSTATE C!  OLSTOPS  0 OLPULL C!  20 OLCOUNT C! ;
: HUNTS         \ the hero is lower, beneath him, and he does not go left with 1 or more
  GY @ 0< IF EXIT THEN
  GY @ 0= IF  GYF C@ 0= IF EXIT THEN  THEN
  GX @ 64 U< 0= IF EXIT THEN
  GX @ 0= IF  GXF C@ 0= IF EXIT THEN  THEN
  OLVX @ 0< IF  OLVX @ -255 U< IF EXIT THEN  THEN
  HANGS ;
: FLIES-ON
  LOW C@ IF LANDS EXIT THEN
  OLFARTHER
  OLCOUNT C@ IF
    OLCOUNT C@ 1- OLCOUNT C!
    OLCOUNT C@ 0= IF WHICH-WAY THEN
  ELSE SWAYS THEN
  OLFLAGS C@ 3 AND IF  OLVY @ 0< 0= IF HANGS EXIT THEN  THEN   \ nobody to hunt: at the top of the jump
  HUNTS ;
