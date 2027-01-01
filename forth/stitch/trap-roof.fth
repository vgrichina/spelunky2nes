\ A piece of the ceiling comes down a pixel in four steps, until a pixel is left; the last one too, as it is a cell then. game-smash.fth
BVAR TA
PRIM TR_DEPTH -A      \ steps to its next pixel
PRIM TR_DEEPEN A-     \ keep them
PRIM TR_LOWER -       \ a pixel down
PRIM TR_STANDS -T     \ is there something a pixel below it?
PRIM TR_JAMMED -      \ it has come down
PRIM TR_MORE -T       \ is it more than a pixel away from the grid?
PRIM TR_SEALS -C      \ it is a cell of the ceiling now; false if something has filled that cell
PRIM TR_RISES -       \ a pixel up again
: ROOF
  TR_DEPTH TA C!
  TA C@ IF  TA C@ 1- TR_DEEPEN EXIT  THEN
  3 TR_DEEPEN  TR_LOWER
  TR_STANDS 0= IF EXIT THEN
  TR_JAMMED
  TR_MORE IF EXIT THEN
  TR_LOWER
  TR_SEALS 0= IF TR_RISES THEN ;
