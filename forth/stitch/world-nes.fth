\ The dictionary, second part, NES: what a creature can ask and do. world-gbc.fth has the same words for the Game Boy.
\ Memory: the tables of forth/forth/mobs.fth, X is the creature. MLOAD and MSTEPS have run.
BFIELD MSTAT  BFIELD MTIME  BFIELD OFACE  BFIELD OVXL  BFIELD OVXH
BVAR MFX  BVAR MW0  BVAR MW1  BVAR MT  BVAR MT2  BVAR MCL  BVAR MCR  BVAR MRH  BVAR MR
BFIELD OVYL  BFIELD OVYH
BVAR MCT  BVAR MCB  BVAR MDXL  BVAR MDXH  BVAR MDYL  BVAR MDYH  BVAR MAX  BVAR MAY  BVAR MSGX  BVAR MSGY  BVAR H_DEAD  BVAR H_TOP
PAIR MDX MDXL MDXH      \ the hero's place less the creature's, by MDIST, which has run too for bat and spiders
PRIM MROLL -A   PRIM MROLLN A-A   PRIM MCEILING -T   PRIM MPOINT AY-C
PRIM MWITHIN A-N   PRIM MREACHES A-N   PRIM MDIRECTION -   PRIM MBECOME A-   PRIM MTOUCH -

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

\ --- bat and spiders ---
: Y-SPEED! ( signed -- ) OVYH C!  0 OVYL C! ;
: X-SPEED-AND-HALF! ( n -- ) OVXH C!  128 OVXL C! ;                   \ n + 1/2: -3 is 2.5 to the left
: 1-IN-4?  ( -- f ) MROLL 64 CU< ;
: 0-TO-3   ( -- n ) MROLL TOP2BITS ;
: ON-FLOOR?       MCB C@ ;             \ what its last move touched
: UNDER-CEILING?  MCT C@ ;
: WALL-AT-LEFT?   MCL C@ ;
: WALL-AT-RIGHT?  MCR C@ ;
: CEILING? ( -- f ) MCEILING ;                                        \ solid at x+8, y-1
: HELD?    ( -- f ) MW0 C@ $40 CAND  0 -16 MPOINT || ;                \ solid at x, y-16
: A-SPIDER $E0 ;
: BECOMES    ( kind -- ) MBECOME ;                                    \ another creature from the next step on, the last in the order
: TOUCH-HERO MTOUCH ;

\ --- where the hero is ---
: HERO-DEAD?      H_DEAD C@ ;
: HERO-RIGHT?     ( -- f ) MDX @ 8 - 0< 0= ;                          \ of its middle, or there
: HERO-IN-COLUMN? ( -- f ) MDXH C@ 0=  MDXL C@ &&  MDXL C@ 16 CU< && ;   \ x+1 to x+15
: HERO-BELOW?     ( n -- f ) MDYH C@ 0= SWAP MDYL C@ CU< && ;         \ more than n, and less than 256
: HERO-DOWN?      ( n -- f ) MDYH C@ 0=  MDYL C@ &&  SWAP 10 C+ H_TOP C@ C+ MDYL C@ CU< 0= && ;   \ lower, and less than n from its feet to his head
: HERO-NEAR?      ( n -- f ) MREACHES ;                               \ less than n between the boxes of a spider and the hero; n up to 160
: HERO-WITHIN?    ( n -- f ) MWITHIN ;                                \ less than n from its middle to his. After it the next ones know the way
: FLY-TO-HERO     MAX C@ MAY C@ COR 0= IF  0 X-SPEED!  0 Y-SPEED!  ELSE  MDIRECTION  THEN ;   \ speed 1
: LEFT-OR-RIGHT   ( -- -1 or 1 ) MSGX C@ 1 COR ;
: UP-OR-DOWN      ( -- -1 or 1 ) MSGY C@ 1 COR ;
: LOOK-AT-HERO    MSGX C@ 1 C+ FACING C! ;
: WALL-TOWARDS-HERO?  ( -- f ) MSGX C@  MCL C@ &&  MSGX C@ 0= MAX C@ &&  MCR C@ &&  || ;
: FLOOR-TOWARDS-HERO? ( -- f ) MSGY C@  MCT C@ &&  MSGY C@ 0= MAY C@ &&  MCB C@ &&  || ;
: HERO-ASIDE?     ( n -- f ) DUP MDXL C@ C+ SWAP DUP C+ 1 C+ CU< 0= ;   \ more than n to a side; only if he is within 160
