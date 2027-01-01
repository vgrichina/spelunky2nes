\ The saucer's rule: `ufo` in reference/area-ice.js. Bank 47, area-ufo.fth.
\ STATUS: 0 seeks his height, 1 flies to and fro over him, 2 fires. AYB: bits 0-5 steps of its pictures, 6 he was near once, 7 to the left
BFIELD AYB  PAIR MDY MDYL MDYH
PRIM ADY -  PRIM ADRIFTS A-  PRIM UFO_NOTICES -  PRIM UFO_FIRES -  PRIM UFO_CRASHES -
: NEXT-STATE    STATUS C@ 1+ STATUS C! ;
: HOVERS
  0 Y-SPEED!  64 ADRIFTS  ADX                                \ it may have moved
  HERO-IN-COLUMN? IF  NEXT-STATE  46 SOUND!  THEN
  MDYH C@ 0= IF  MDYL C@ 97 U< IF EXIT THEN  THEN
  0 STATUS C! ;                                              \ he is above it, or more than 96 below
: BLASTS        AHALT  AP_UFO 1 + SHOWS  UFO_FIRES ;
: SEEKS         \ up and down till it turns round: then it is at his height
  MDY @ 48 - 0< IF  OVYH C@ 2 = IF NEXT-STATE THEN  -2 Y-SPEED!
  ELSE  OVYH C@ 254 = IF NEXT-STATE THEN  2 Y-SPEED!  THEN
  32 ADRIFTS ;
: PICTURES      \ 16 steps, the firing one 40; after it he flies on
  AYB C@ 1+ AYB C!
  AYB C@ 63 AND 16 U< IF EXIT THEN
  APIC C@ AP_UFO = 0= IF  AYB C@ 63 AND 40 U< IF EXIT THEN
    STATUS C@ 1- STATUS C!  APIC C@ 1- APIC C!  THEN
  AYB C@ 192 AND AYB C! ;
: UFO
  0 LOOK-AROUND  WALL-MOVES  ADX ADY
  HAS-LIVES? 0= IF  UFO_FIRES  UFO_CRASHES EXIT  THEN        \ who dies still fires
  UFO_NOTICES
  STATUS C@ 0= IF  HERO-SWIMS? 0= IF  HERO-DEAD? 0= IF SEEKS THEN  THEN
  ELSE  STATUS C@ 2 = IF BLASTS ELSE HOVERS THEN  THEN
  MEETS-HERO  PICTURES ;
