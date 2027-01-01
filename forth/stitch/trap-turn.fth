\ One crushing trap's turn. TE: its block, FF if it rests as a cell. TS of a block: bit 2 it is on its way, bit 3 it sinks.
BVAR TE  BVAR TS
PRIM TR_PLACE -C      \ is there such a trap, and near enough?
PRIM TR_ACTIVE -C     \ is it in view or nearly?
PRIM TR_IDLE -        \ it waits for him
PRIM TR_ATTACK -      \ a step on its way
PRIM TR_SUNK -        \ a step down into the lava
PRIM TR_FLOODED -T    \ is lava behind it?
PRIM TR_LOOSE -C      \ it is a block now; false if there is no room for one
PRIM TR_SINKS -       \ the lava has it
: TRAP-TURN
  TR_PLACE 0= IF EXIT THEN
  TR_ACTIVE 0= IF EXIT THEN
  TE C@ 128 U< IF
    TS C@ 8 AND IF  TR_SUNK EXIT  THEN
    TS C@ 4 AND IF  TR_ATTACK EXIT  THEN
    TR_IDLE EXIT
  THEN
  TR_IDLE
  TR_FLOODED IF  TR_LOOSE IF TR_SINKS THEN  THEN ;
