\ Does the gold door open? oGoldDoor.gml: the sceptre that he holds touches it, and he wears the crown. game-beasts.fth, bank 67
BVAR H_GEAR_HI  BVAR IG_SAY
PRIM GB_SCEPTRE -T     \ does he hold the sceptre?
PRIM GB_DOORX -A       \ from 7 to the left of the door to the sceptre, 255: far away
PRIM GB_DOORY -A       \ from 4 above it
PRIM GB_OTHER A-T      \ is its cell of another kind?
PRIM GB_BECOMES A-T    \ an exit with this look. No: the queue is full, the next step tries again
PRIM GB_UNCOVERS -     \ the exit will show when the trap has left
PRIM GB_OPENED -       \ the sceptre is gone, and the sound
: GOLD-DOOR
  GB_SCEPTRE 0= IF EXIT THEN
  GB_DOORX 31 U< 0= IF EXIT THEN                 \ more than 8 to its left, less than 24
  GB_DOORY 25 U< 0= IF EXIT THEN                 \ 5 above, 21 below
  H_GEAR_HI C@ 32 AND 0= IF  GB_SAY_FITS IG_SAY C! EXIT  THEN
  GB_GOLDDOOR GB_OTHER IF
    GB_SMASH GB_OTHER IF EXIT THEN               \ a smash trap rests before it: it opens all the same
    GB_UNCOVERS GB_OPENED EXIT
  THEN
  GB_EXIT_TEMPLE GB_BECOMES IF  GB_OPENED  THEN ;
