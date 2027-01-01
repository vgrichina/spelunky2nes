\ The rules of the piranha and the dead fish: oPiranha.gml, `fish` in reference/area-jungle.js. Bank 44, area-fish.fth.
\ STATUS: 0 swims to and fro, 1 hunts him, 2 pauses, 3 hunts a caveman or a shopkeeper; TIMER is then the steps until it may bite again.
BVAR AHERO
PRIM ASWIMSON -  PRIM AWAITS -  PRIM ASWIMTO -  PRIM ATOUCH -  PRIM AWATERY AY-C
PRIM FISH_SEES -  PRIM FISH_HUNGRY -C  PRIM FISH_DRIES -
PRIM PREY_CHASED -C  PRIM PREY_NEAR -C  PRIM PREY_STOPS -  PRIM PREY_BITTEN -      \ the one in slot MQX
: NEAR-PREY?   ( -- f ) AHERO C@ ;                                   \ he swims nearer than 90
: PIRANHA?     ( -- f ) OTYPE C@ AT_PIRANHA = ;
: NOTICES-HIM  NEAR-PREY? IF  OTYPE C@ AT_DEADFISH = IF  1 STATUS C! EXIT  THEN  H_DEAD C@ 0= IF  1 STATUS C!  THEN  THEN ;
: ROAMS        ASWIMSON  NOTICES-HIM  PIRANHA? IF  FISH_HUNGRY IF  3 STATUS C!  0 TIMER C!  THEN  THEN ;
: HUNTS        NEAR-PREY? IF  H_DEAD C@ 0= IF  ASWIMTO EXIT  THEN  THEN  AWAITS ;
: PAUSES       TIMER C@ IF  WAITS-ON EXIT  THEN  0 STATUS C!  ROLL TOPBIT 1 XOR FACING C! ;
: FEEDS        \ a pixel to its prey, and a bite when it is near and may bite again
  TIMER C@ AHERO C!  PREY_CHASED 0= IF AWAITS THEN
  PREY_NEAR IF  PREY_STOPS
    AHERO C@ 0= IF  PREY_BITTEN  STATUS C@ 3 = IF 10 TIMER C! THEN  THEN  THEN ;
: EATS         TIMER C@ IF WAITS-ON THEN  FISH_HUNGRY IF FEEDS ELSE AWAITS THEN ;
: FISH
  HAS-LIVES? 0= IF  DIES EXIT  THEN
  FISH_SEES
  STATUS C@ 0= IF  ROAMS  ELSE  STATUS C@ 1 = IF  HUNTS  ELSE  STATUS C@ 2 = IF  PAUSES  ELSE  EATS  THEN THEN THEN
  4 4 AWATERY IF ATOUCH ELSE FISH_DRIES THEN ;
