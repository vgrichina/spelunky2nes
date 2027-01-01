\ A stone door falls, one step: a pixel at a time, TV of them, until it stands on something or his head stops it.
BVAR TV
PRIM DOOR_FASTER -    \ TV = its speed, a pixel more in each step, up to 6
PRIM DOOR_STANDS -T   \ is something under it?
PRIM DOOR_LANDS -C    \ it becomes cells again; false if it is not on the grid
PRIM TR_HEAD -C       \ does his head stop it? If there is room he is pushed down
PRIM DOOR_DOWN -      \ a pixel, with its upper half
PRIM DOOR_SHOWS -     \ what is seen of it
: DOOR-FALLS
  DOOR_FASTER
  BEGIN  DOOR_STANDS 0= WHILE
    TV C@ 0= IF  DOOR_SHOWS EXIT  THEN
    TR_HEAD IF  DOOR_SHOWS EXIT  THEN
    TV C@ 1- TV C!  DOOR_DOWN
  REPEAT
  DOOR_LANDS IF EXIT THEN  DOOR_SHOWS ;
