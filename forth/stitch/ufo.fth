\ The saucer's rule: `ufo` in reference/area-ice.js. Bank 47, area-ufo.fth.
\ STATUS: 0 seeks his height, 1 flies to and fro over him, 2 fires. AYB: bits 0-5 steps of its pictures, 6 he was near once, 7 to the left
\ AYA: how far he has gone from his middle, signed. MD: how far he may
BFIELD AYB  BFIELD AYA  BVAR MD  PAIR MDY MDYL MDYH
PRIM ADY -  PRIM AWALLED -C  PRIM ARIGHT1 -  PRIM ALEFT1 -  PRIM UFO_NEAR -C  PRIM UFO_FIRES -  PRIM UFO_CRASHES -
: TURNS         AYB C@ 128 XOR AYB C! ;
: FROM-ZERO     MD C@ 32 = IF 0 AYA C! THEN ;                \ while he seeks: the hero is on that side
: TO-THE-RIGHT
  1 X-SPEED!  AYA C@ 1+ AYA C!
  AYA C@ 128 AND IF EXIT THEN  AYA C@ MD C@ U< IF EXIT THEN
  TURNS
  MDXH C@ 128 AND IF EXIT THEN  MDXH C@ MDXL C@ OR IF FROM-ZERO THEN ;
: TO-THE-LEFT
  -1 X-SPEED!  AYA C@ 1- AYA C!
  AYA C@ 128 AND 0= IF EXIT THEN  0 AYA C@ - 255 AND MD C@ U< IF EXIT THEN
  TURNS
  MDXH C@ 128 AND IF FROM-ZERO THEN ;
: OFF-RIGHT     ALEFT1  AYB C@ 128 OR AYB C!  MD C@ AYA C! ;
CALLED DRIFTS
: DRIFTS        \ to and fro; a wall turns him. AWALLED: one on his right too, seen from one pixel on
  AYB C@ 128 AND IF TO-THE-LEFT ELSE TO-THE-RIGHT THEN
  MCL C@ IF
    AWALLED IF  ARIGHT1 OFF-RIGHT EXIT  THEN
    ARIGHT1  AYB C@ 127 AND AYB C!  0 MD C@ - AYA C!  EXIT
  THEN
  MCR C@ IF OFF-RIGHT THEN ;
: NEXT-STATE    STATUS C@ 1+ STATUS C! ;
: HOVERS
  0 Y-SPEED!  64 MD C! DRIFTS  ADX                                \ it may have moved
  HERO-IN-COLUMN? IF  NEXT-STATE  46 SOUND!  THEN
  MDYH C@ 0= IF  MDYL C@ 97 U< IF EXIT THEN  THEN
  0 STATUS C! ;                                              \ he is above it, or more than 96 below
: BLASTS        AHALT  AP_UFO 1 + SHOWS  UFO_FIRES ;
: SEEKS         \ up and down till it turns round: then it is at his height
  MDY @ 48 - 0< IF  OVYH C@ 2 = IF NEXT-STATE THEN  -2 Y-SPEED!
  ELSE  OVYH C@ 254 = IF NEXT-STATE THEN  2 Y-SPEED!  THEN
  32 MD C! DRIFTS ;
: PICTURES      \ 16 steps, the firing one 40; after it he flies on
  AYB C@ 1+ AYB C!
  AYB C@ 63 AND 16 U< IF EXIT THEN
  APIC C@ AP_UFO = 0= IF  AYB C@ 63 AND 40 U< IF EXIT THEN
    STATUS C@ 1- STATUS C!  APIC C@ 1- APIC C!  THEN
  AYB C@ 192 AND AYB C! ;
: NOTICES       \ a sound when he comes nearer than 160 for the first time
  AYB C@ 64 AND IF EXIT THEN
  UFO_NEAR IF  AYB C@ 64 OR AYB C!  45 SOUND!  THEN ;          \ sndAlien
: UFO
  0 LOOK-AROUND  WALL-MOVES  ADX ADY
  HAS-LIVES? 0= IF  UFO_FIRES  UFO_CRASHES EXIT  THEN        \ who dies still fires
  NOTICES
  STATUS C@ 0= IF  HERO-SWIMS? 0= IF  HERO-DEAD? 0= IF SEEKS THEN  THEN
  ELSE  STATUS C@ 2 = IF BLASTS ELSE HOVERS THEN  THEN
  MEETS-HERO  PICTURES ;
