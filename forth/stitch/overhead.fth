\ What appears at a creature or a chest: puffs, a heart, a cry for help. game-rare.fth
BVAR GPX  BVAR GI  BFIELD CPIC
PRIM PUFF_OUT A-       \ this one, GPX - 8 to the right and GI above: a puff 1, to the sides 2 and 3, a heart 4, a cry 5
: LADYS ( -- list ) CPIC C@ 127 AND ;
: OVERHEAD
  8 GPX C!  0 GI C!
  OTYPE C@ T_DAMSEL = IF
    LADYS 56 = IF EXIT THEN
    LADYS 56 U< IF  16 GI C!  5 PUFF_OUT EXIT  THEN
    8 GI C!  16 GPX C!  LADYS 57 = IF 0 GPX C! THEN  4 PUFF_OUT EXIT  THEN
  OTYPE C@ IT_LOCKEDCHEST = IF  2 PUFF_OUT  3 PUFF_OUT EXIT  THEN
  1 PUFF_OUT ;
