\ A trial creature for the compiler: it falls, waits, walks, turns at walls and hurts what it touches.
\ Positions are in 1/16 of a pixel. SOLID? is a building block in assembly: is there a wall at x, y?
BFIELD STATE  BFIELD TIMER  BFIELD FACING  WFIELD X  WFIELD Y  BFIELD VY
WVAR HEROX  WVAR HEROY  BVAR RANDOM  BVAR HURT
PRIM SOLID? WW-B

: TURN    FACING C@ 1 XOR FACING C! ;
: AHEAD   ( n -- n or -n ) FACING C@ IF 0 SWAP - THEN ;
: TICK    ( -- f ) TIMER C@ 1 - TIMER C!  TIMER C@ 0= ;
: FALL    VY C@ 6 + 255 AND 96 OVER U< IF DROP 96 THEN VY C!
          VY C@ Y @ + Y !
          X @ Y @ 128 + SOLID? IF  Y @ $FF80 AND Y !  0 VY C!  THEN ;
: WAIT    TICK IF  1 STATE C!  RANDOM C@ 31 AND 30 + TIMER C!  RANDOM C@ C>S 0< IF TURN THEN  THEN ;
: WALK    12 AHEAD X @ + X !
          96 AHEAD X @ + Y @ SOLID? IF TURN THEN
          TICK IF  0 STATE C!  40 TIMER C!  THEN ;
: STUNNED TICK IF  1 STATE C!  60 TIMER C!  THEN ;
: NEAR?   ( a b -- f ) - 80 + 160 U< ;
: TOUCH   X @ HEROX @ NEAR?  Y @ HEROY @ NEAR? AND IF 1 HURT C! THEN ;
: WALKER  FALL
          STATE C@ 0= IF WAIT ELSE STATE C@ 1 = IF WALK ELSE STUNNED THEN THEN
          TOUCH ;
