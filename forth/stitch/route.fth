\ Where a door of the practice level leads: game-levels.fth
BVAR HLEVEL  BVAR WISH  WVAR H_X
: ROUTES
  HLEVEL C@ IF EXIT THEN
  WISH C@ 4 = IF  10 WISH C! EXIT  THEN          \ the title room
  WISH C@ 1 = IF
    2 WISH C!                                    \ the mines
    H_X @ PRACTICE_BACK_X = IF  10 WISH C!  THEN THEN ;
