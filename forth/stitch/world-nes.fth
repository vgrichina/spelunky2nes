\ The dictionary, second part, NES: what a creature can ask and do. world-gbc.fth has the same words for the Game Boy.
\ Memory: the tables of forth/forth/mobs.fth, X is the creature. MLOAD and MSTEPS have run.
BFIELD MSTAT  BFIELD MTIME  BFIELD OFACE  BFIELD OVXL  BFIELD OVXH
BVAR MFX  BVAR MW0  BVAR MW1  BVAR MT  BVAR MT2  BVAR MCL  BVAR MCR  BVAR MRH  BVAR MR
PRIM MROLL -A   PRIM MROLLN A-A

: STATUS MSTAT ;    \ what it is doing
: TIMER  MTIME ;    \ steps
: FACING OFACE ;    \ 1 right, 0 left
: ROLL   ( -- 0..255 ) MROLL ;
: BELOW  ( n -- 0..n-1 ) MROLLN ;
: 1-IN-100? ( -- f ) MROLL DUP 2 CU< SWAP 2 C= MR C@ $90 CU< && || ;   \ a 16-bit number under 656
: BUMPED? ( -- f ) MCL C@ MCR C@ COR ;                                  \ a wall stopped it
: LOOK-DOWN ( -- ) MFX C@ COLUMN MT C!  MT C@ MW1 C@ CAND $F0 CAND MT2 C! ;   \ before the next four
: FLOOR-LEFT?  MT2 C@ ;                \ at x-1, y+16
: FLOOR-RIGHT? MW1 C@ $20 CAND ;       \ at x+16, y+16
: WALL-LEFT?   MW0 C@ MT C@ CAND $0F CAND ;
: WALL-RIGHT?  MW0 C@ 2 CAND ;
: X-SPEED! ( signed -- ) OVXH C!  0 OVXL C! ;                         \ whole pixels a step
: STAND    ( -- ) 0 OVXH C! ;                                         \ only after X-SPEED! in the same step
