\ A crushing trap at rest: which way does it go? TV = 0 right, 1 down, 2 left, 3 up, 4 nowhere. The first that is open wins.
BVAR TV  BVAR TK
PRIM TR_LINE -A       \ 1 for left and right, 2 for up and down; TK has the lines he is in
PRIM TR_AHEAD -T      \ is he on this side of it? Neither, if he is level with it
PRIM TR_BLOCKED -T    \ is there a wall on this side?
: WHICH-WAY
  0 TV C!
  BEGIN
    TR_LINE TK C@ AND IF
      TR_AHEAD IF  TR_BLOCKED 0= IF EXIT THEN  THEN
    THEN
    TV C@ 1+ TV C!
  TV C@ 4 U< WHILE REPEAT ;
