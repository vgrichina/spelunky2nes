\ The eye blinks near the black market's door, the faster the nearer: oGame.gml 2_2 and 3_0. game-beasts.fth, bank 67
BVAR H_GEAR_HI  BVAR EXIT2_V  BVAR HUD_RELICS     \ bit 0 of it: the eye is open
BVAR GB_EYETIME  BVAR GTMP
PRIM GB_EYEFAR -C                                 \ too far away? Else GTMP = steps from one blink to the next
: BLINKS
  HUD_RELICS C@ 1 XOR HUD_RELICS C!
  OLDNOISE C@ IF EXIT THEN                        \ a creature's sound goes first
  54 OLDNOISE C!  HUD_RELICS C@ 1 AND IF  53 OLDNOISE C!  THEN ;
: EYE-BLINKS
  H_GEAR_HI C@ 8 AND 0= IF EXIT THEN
  EXIT2_V C@ 2 AND 0= IF EXIT THEN
  GB_EYETIME C@ IF
    GB_EYETIME C@ 1- GB_EYETIME C!
    GB_EYETIME C@ 0= IF  BLINKS  THEN
  THEN
  GB_EYEFAR IF  HUD_RELICS C@ $FE AND HUD_RELICS C! EXIT  THEN
  GB_EYETIME C@ IF  GTMP C@ GB_EYETIME C@ U< 0= IF EXIT THEN  THEN
  GTMP C@ GB_EYETIME C! ;
CALLED BLINKS
