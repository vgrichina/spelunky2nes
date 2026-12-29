\ The same creature as walker.fth with the words of prims.fth: it falls, waits, walks, turns at walls and hurts what it touches.
\ Positions are in 1/16 of a pixel. SOLID? is a building block in assembly: is there a wall at x, y?
BFIELD STATE  BFIELD TIMER  BFIELD FACING  WFIELD X  WFIELD Y  BFIELD VY
WVAR HEROX  WVAR HEROY  BVAR RANDOM  BVAR HURT
PRIM SOLID? WW-B

: TURN    FACING C@ 1 CXOR FACING C! ;
: TICK    ( -- f ) TIMER C@ 1 C- TIMER C!  TIMER C@ 0= ;
: FALL    VY C@ 6 C+ 96 CMIN VY C!  VY C@ Y +C!
          X @ Y @ 128 + SOLID? IF  Y @ $FF80 AND Y !  0 VY C!  THEN ;
: WAIT    TICK IF  1 STATE C!  RANDOM C@ 31 CAND 30 C+ TIMER C!  RANDOM C@ 0< IF TURN THEN  THEN ;
: WALK    FACING C@ IF  12 X -C!  X @ 96 -  ELSE  12 X +C!  X @ 96 +  THEN
          Y @ SOLID? IF TURN THEN
          TICK IF  0 STATE C!  40 TIMER C!  THEN ;
: STUNNED TICK IF  1 STATE C!  60 TIMER C!  THEN ;
: TOUCH   X @ HEROX @ 80 NEAR?  Y @ HEROY @ 80 NEAR? && IF 1 HURT C! THEN ;
: WALKER  FALL
          STATE C@ 0= IF WAIT ELSE STATE C@ 1 C= IF WALK ELSE STUNNED THEN THEN
          TOUCH ;
