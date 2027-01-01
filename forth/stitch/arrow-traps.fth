\ The arrow traps' step: which of them see something move, and those shoot.
BVAR TCOUNT  BVAR TLOADED  BVAR H_DEAD
PRIM AT_CLEAR -T      \ no trap has seen anything yet; has the map or a trap changed?
PRIM TCHANGED -       \ then look again how far each of them sees
PRIM TMARKROWS -      \ the rows with a loaded trap
PRIM AT_MOVES -T      \ does he move?
PRIM AT_HERO -        \ who sees him, the falling blocks, the boulder, a moving thing
PRIM AT_BLOCKS -
PRIM AT_BOULDER -
PRIM AT_THINGS -
PRIM AT_SHOOT -       \ all that have seen something
: ARROW-TRAPS
  TCOUNT C@ 0= IF EXIT THEN
  AT_CLEAR IF TCHANGED THEN
  TMARKROWS
  TLOADED C@ 0= IF EXIT THEN
  H_DEAD C@ 0= IF  AT_MOVES IF AT_HERO THEN  THEN
  AT_BLOCKS  AT_BOULDER  AT_THINGS  AT_SHOOT ;
