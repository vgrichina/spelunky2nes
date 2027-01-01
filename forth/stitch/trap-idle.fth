\ A crushing trap waits for him, and sets off when he is in its rows or columns. game-smash.fth
\ TE: its block, FF if it rests as a cell. TK: 1 he is in its rows, 2 in its columns.
BVAR TE  BVAR TA  BVAR TK
PRIM TR_DEPTH -A      \ steps that it still waits
PRIM TR_DEEPEN A-     \ keep them
PRIM TR_REACH -C      \ is he less than 180 half pixels away, both ways?
PRIM TR_LINES -A      \ the lines he is in, for TK
PRIM TR_WAY -A        \ 0 right, 1 down, 2 left, 3 up, 4 nowhere: trap-way.fth
PRIM TR_CROWDED -C    \ are five under way already?
PRIM TR_LOOSE -C      \ it is a block now; false if there is no room for one
PRIM TR_GOES -        \ it sets off, the way TV
: IDLE
  TE C@ 128 U< IF
    TR_DEPTH TA C!
    TA C@ IF
      TA C@ 1- TA C!  TA C@ TR_DEEPEN
      TA C@ IF EXIT THEN
    THEN
  THEN
  TR_REACH 0= IF EXIT THEN
  TR_LINES TK C!  TK C@ 0= IF EXIT THEN
  TR_WAY 4 U< 0= IF EXIT THEN
  TR_CROWDED IF EXIT THEN
  TE C@ 128 AND IF  TR_LOOSE 0= IF EXIT THEN  THEN
  TR_GOES ;
