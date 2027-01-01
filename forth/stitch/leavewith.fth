\ He goes through the exit with a thing in his hands. game-mobs.fth, LEAVE-WITH. X = the thing, which leaves his hands
BVAR BOMBS  BVAR CARRY  BFIELD OHOLDER  BFIELD OTIMERL  BFIELD OTIMERH
PRIM LIGHT_THING -C
: LEAVES-WITH
  0 OHOLDER C!
  OTYPE C@ IT_BOMB = IF
    OTIMERL C@ OTIMERH C@ OR IF EXIT THEN                \ one that burns stays here
    BOMBS C@ 99 U< IF BOMBS C@ 1+ BOMBS C! THEN          \ any other goes back into his bag
    0 OTYPE C! EXIT
  THEN
  LIGHT_THING IF  OTYPE C@ CARRY C!  0 OTYPE C!  THEN ;  \ to the next level
