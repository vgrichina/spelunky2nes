\ A creature that sleeps or begins in the next step: game-mobs.fth. X = slot.
\ One that hung became a spider, and bones a skeleton: what stuck in them falls off.
BFIELD CPIC  BVAR H_ATTACHED_COUNT
PRIM COUNT_BODY -      \ once for each one who dies
PRIM LETS_LOOSE -      \ whatever sticks in this one
: IS-A? ( type -- f ) OTYPE C@ = ;
: LOOKS? ( list -- f ) CPIC C@ = ;      \ by the picture it still has
: NEW-ONE
  T_CAVEMAN IS-A? IF COUNT_BODY EXIT THEN        \ one may be killed in his sleep, by a blast out of sight
  T_DAMSEL IS-A? IF COUNT_BODY EXIT THEN
  H_ATTACHED_COUNT C@ 0= IF EXIT THEN
  $E0 IS-A? IF  6 LOOKS? IF LETS_LOOSE THEN  EXIT  THEN
  $E1 IS-A? IF  64 LOOKS? IF LETS_LOOSE THEN  EXIT  THEN
  $E2 IS-A? IF  CPIC C@ 18 - $FF AND 3 U< IF LETS_LOOSE THEN  THEN ;
