\ Slots run short, after item-walk.fth. What is still buried in a wall far away has not changed since the level made it: it gives its slot
\ back, and wakes anew when he comes, or a blast. Called with IG_J = 0.
BVAR IG_REMOVED  BVAR GB_BLASTS  BVAR BL_ON  BFIELD OEXTRA  BFIELD OSOURCE
PRIM GB_NOTE -C       \ remembers the cell of this explosion; false: too many of them
PRIM GB_WINDOW -      \ where things wake just now
PRIM GB_AWAY -C       \ is it out of there, and more than 3 cells from each explosion?
PRIM GB_FORGET -      \ the level has not made it yet
: PUSHED?      OVXL C@ OVXH C@ OR OVYL C@ OR OVYH C@ OR ;           \ by a blast, but its wall still stands
: GIVE-UP
  OFL C@ 38 AND 32 = 0= IF EXIT THEN                                 \ buried, no creature, no part of the background
  OSTATUS C@ 131 AND 1 = 0= IF EXIT THEN                             \ at rest, and nothing has changed beside it
  OEXTRA C@ IF EXIT THEN
  PUSHED? IF EXIT THEN
  OSOURCE C@ 160 U< 0= IF EXIT THEN                                  \ made by the level
  GB_AWAY IF  128 MARK GB_FORGET  THEN ;
: GIVE-BACK
  0 IG_REMOVED C!  0 GB_BLASTS C!
  BL_ON C@ IF EXIT THEN                                              \ the boulder may open any wall
  BEGIN  IG_COUNT C@ MORE?  WHILE
    TAKE  IT_EXPLOSION IT? IF  GB_NOTE 0= IF EXIT THEN  THEN  REPEAT
  GB_WINDOW  0 IG_J C!
  BEGIN  IG_COUNT C@ MORE?  WHILE  TAKE GIVE-UP  REPEAT ;
