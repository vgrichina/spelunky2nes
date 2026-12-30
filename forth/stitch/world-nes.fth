\ The dictionary, second part, NES: what a creature can ask and do. world-gbc.fth has the same words for the Game Boy.
\ A name with ? gives a truth value, -1 or 0: bits that mean yes end in 0<>.
\ Memory: the tables of forth/forth/mobs.fth, X is the creature. MLOAD and MSTEPS have run.
BFIELD MSTAT  BFIELD MTIME  BFIELD OFACE  BFIELD OVXL  BFIELD OVXH
BVAR MFX  BVAR MW0  BVAR MW1  BVAR MT  BVAR MT2  BVAR MCL  BVAR MCR  BVAR MRH  BVAR MR
BFIELD OVYL  BFIELD OVYH
BVAR MCT  BVAR MCB  BVAR MDXL  BVAR MDXH  BVAR MDYL  BVAR MDYH  BVAR MABX  BVAR MABY  BVAR MSGX  BVAR MSGY  BVAR H_DEAD  BVAR H_TOP
PAIR MDX MDXL MDXH      \ the hero's place less the creature's, by MDIST, which has run too for bat and spiders
PRIM MROLL -A   PRIM MROLLN A-A   PRIM MCEILING -T   PRIM MPOINT AY-C
PRIM MWITHIN A-N   PRIM MREACHES A-N   PRIM MDIRECTION -  BFIELD OTYPE  BFIELD OFL  BFIELD OSOURCE   PRIM MTOUCH -

: STATUS MSTAT ;    \ what it is doing
: TIMER  MTIME ;    \ steps
: FACING OFACE ;    \ 1 right, 0 left
: ROLL   ( -- 0..255 ) MROLL ;
: BELOW  ( n -- 0..n-1 ) MROLLN ;
: 1-IN-100? ( -- f ) MROLL DUP 2 U< SWAP 2 = MR C@ $90 U< AND OR ;   \ a 16-bit number under 656
: BUMPED? ( -- f ) MCL C@ MCR C@ OR 0<> ;                                  \ a wall stopped it
: LOOK-DOWN ( -- ) MFX C@ COLUMN MT C!  MT C@ MW1 C@ AND $F0 AND MT2 C! ;   \ before the next four
: FLOOR-LEFT?  MT2 C@ 0<> ;                \ at x-1, y+16
: FLOOR-RIGHT? MW1 C@ $20 AND 0<> ;       \ at x+16, y+16
: WALL-LEFT?   MW0 C@ MT C@ AND $0F AND 0<> ;
: WALL-RIGHT?  MW0 C@ 2 AND 0<> ;
: X-SPEED! ( signed -- ) OVXH C!  0 OVXL C! ;                         \ whole pixels a step
: STAND    ( -- ) 0 OVXH C! ;                                         \ only after X-SPEED! in the same step

\ --- whole tasks, for all creatures. The routines are in mobs.fth ---
BFIELD OHP  BVAR MFATE  BVAR MNB  BVAR MBOX  BVAR MFY
PRIM MLOAD A-   PRIM MSTEPS -   PRIM MMOVE -   PRIM MFALL A-   PRIM MCENTRE -C   PRIM MCRUSHED -C   PRIM MFEET -   PRIM MDIST -   PRIM MMEET -
: LIVES        OHP ;
: LOOK-AROUND  ( 16 * its box -- ) MLOAD ;                            \ the cells round it
: MOVES        MSTEPS ;                                               \ and stops at walls
: FALLS        ( gravity -- ) MFALL ;                                 \ in 1/256 pixels a step, up to 10
: STUCK?       ( -- f ) MCENTRE ;                                     \ in something solid, or fell on spikes
: SQUASHED?    ( -- f ) MCRUSHED ;                                    \ solid at x+8, y+8
: LANDS        MCB C@ IF 0 OVYL C! 0 OVYH C! THEN ;                   \ no speed down on the floor
: STEADY?      ( -- f ) OVYL C@ OVYH C@ OR 0= ;                       \ no speed up or down
: BLOCKS-NEAR? ( -- f ) MNB C@ 0<> ;                                  \ blocks between the cells: ask MPOINT about them
: MEETS-BLOCKS BLOCKS-NEAR? IF MFEET THEN ;                                 \ they count as walls and floor
: FIND-HERO    MDIST ;
: DIES         MFATE C@ 1 + MFATE C! ;                                \ gone after this step
: HAS-LIVES?   ( -- f ) LIVES C@ 0<>  LIVES C@ C>S 0< 0= AND ;
: TICK         ( -- f ) TIMER C@ 1 - TIMER C!  TIMER C@ 0= ;          \ counts a step: it was the last one
: WAITS-ON     TIMER C@ 1- TIMER C! ;                                \ the same without a question
: TIME-LEFT?   ( -- f ) TIMER C@ 0<>  TIMER C@ C>S 0< 0= AND ;
: MIDDLE       ( -- mask ) MFX C@ 15 AND 8 U< IF $44 ELSE $22 THEN ;         \ the column of x+8, for MW0 and MW1

\ --- bat and spiders ---
: Y-SPEED! ( signed -- ) OVYH C!  0 OVYL C! ;
: X-SPEED-AND-HALF! ( n -- ) OVXH C!  128 OVXL C! ;                   \ n + 1/2: -3 is 2.5 to the left
: 1-IN-4?  ( -- f ) MROLL 64 U< ;
: 0-TO-3   ( -- n ) MROLL TOP2BITS ;
: ON-FLOOR?       MCB C@ 0<> ;             \ what its last move touched
: UNDER-CEILING?  MCT C@ 0<> ;
: WALL-AT-LEFT?   MCL C@ 0<> ;
: WALL-AT-RIGHT?  MCR C@ 0<> ;
: CEILING? ( -- f ) MCEILING ;                                        \ solid at x+8, y-1
: HELD?    ( -- f ) MW0 C@ $40 AND  0 -16 MPOINT OR ;                \ solid at x, y-16
: A-SPIDER   $E0 ;
: A-SKELETON $E2 ;
: A-ZOMBIE   85 ;  : A-FIRE-FROG 89 ;
: BECOMES    ( kind -- ) 0 STATUS C!  OTYPE C!  $0A OFL C!  $FF OSOURCE C!  2 MFATE C! ;   \ another creature from the next step on, the last in the order
: TOUCH-HERO MTOUCH ;

\ --- caveman and skeleton, bank 16: mobs-big.fth ---
BFIELD OEXTRA  BFIELD OSTATUS  BVAR MB
PRIM MSTAND -C  PRIM MSTILL -T  PRIM MLANDS -  PRIM MTURN -  PRIM MSPEED YA-  PRIM MREACH -C
: KILLED-MOVING?  ( -- f ) MSTAND ;                                   \ moves and falls by 0.6 a step: into something solid, or on spikes
: MOVING?         ( -- f ) MSTILL ;                                   \ it has a speed
: TURNS-AT-WALL   MTURN ;
: GOES            ( pixels 256ths -- ) MSPEED ;                       \ a step, the way it looks
: HERO-IN-REACH?  ( -- f ) MREACH ;                                   \ finds him too
: UNCHANGED?      ( -- f ) OSTATUS C@ 2 AND 0= ;                      \ the cells round it, since it last looked

\ --- levels 5 to 16, banks 40 to 52: area-base.fth ---
BFIELD APIC  BVAR AGRAV  BVAR AWET  BVAR ASWIM  BVAR OLDNOISE
PRIM ACOMMON A-  PRIM AMOVE -  PRIM ACRUSHED -C  PRIM ASWIMS A-C  PRIM ACLOSER A-N  PRIM ADX -  PRIM AROLL4 -A
: FEELS         ( gravity -- ) ACOMMON ;                              \ lava and spikes take its lives; in water it is lighter
: SINKS         AGRAV C@ FALLS ;                                      \ with the weight that FEELS found
: WALL-MOVES    AMOVE ;                                               \ MOVES, for the boxes of these levels
: CRUSHED?      ( -- f ) ACRUSHED ;                                   \ solid at x+8, y+8
: IN-WATER?     ( x and y of its middle -- f ) AWET C@ 1 AND 0<>  SWAP ASWIMS AND ;
: HERO-SWIMS?   ( -- f ) ASWIM C@ 0<> ;
: HERO-CLOSER?  ( n -- f ) ACLOSER ;                                  \ n: square of the pixels between the pictures, / 256
: FACES-HERO    ( he may be far away ) ADX  MDXH C@ TOPBIT 1 XOR FACING C! ;
PRIM ATOUCH -  PRIM ASOLID AY-C  PRIM AFARTURN -T  PRIM ASIDES -  PRIM AFORWARD A-  PRIM AFLIP -
: MEETS-HERO    ATOUCH ;                                              \ he lands on it, or is bitten
: SOLID-AT?     ( x y -- f ) ASOLID ;                                 \ of the pixel that far from it
: FAR-ONES-TURN? ( -- f ) AFARTURN ;                                  \ in a late step those far away take turns
: LOOKS-ASIDE   ASIDES ;                                              \ before the next one. The same bits: MSGX left, MSGY right
: AHEAD         ( -- bits ) FACING C@ IF MSGY C@ ELSE MSGX C@ THEN ;   \ 1 floor, 2 a wall
: WALKS-ON      ( pixels a step -- ) AFORWARD ;                       \ the way it looks
: TURNS-ROUND   AFLIP ;
: REBOUNDS       WALL-AT-RIGHT? IF -1 X-SPEED! THEN  WALL-AT-LEFT? IF 1 X-SPEED! THEN ;   \ frogs, zombies and the monkey
PRIM AHALT -  PRIM AFACES A-  PRIM AUPWARD A-
PRIM AUNHELD -T  PRIM AGOES -  PRIM AICEWAITS -
: FREE?         AUNHELD ;                                             \ not in the hero's hands
: SHOWS         ( picture -- ) APIC C! ;
: SOUND!        ( n -- ) OLDNOISE C! ;
: QUIET?        ( -- f ) OLDNOISE C@ 0= ;                             \ a blow in this step is heard first

\ --- alien and man trap: to and fro. STATUS: 0 stands, 1 walks ---
: STANDS        TIMER C@ IF  TICK 0= IF EXIT THEN  THEN  AGOES ;
: WAY-LEFT?     MSGX C@ 1 = ;                                         \ floor there, and no wall
: WAY-RIGHT?    MSGY C@ 1 = ;
: PACES         \ turns at an edge, waits where there is no way, and once in 100 steps
  LOOKS-ASIDE  AHEAD 0= IF TURNS-ROUND THEN
  WAY-LEFT? WAY-RIGHT? OR IF  1 WALKS-ON  ELSE  MSGX C@ 2 AND YES FACING C!  0 X-SPEED!  THEN
  100 BELOW 0= IF AICEWAITS THEN ;

\ --- where the hero is ---
: HERO-DEAD?      H_DEAD C@ 0<> ;
: HERO-RIGHT?     ( -- f ) MDX @ 8 - 0< 0= ;                          \ of its middle, or there
: HERO-IN-COLUMN? ( -- f ) MDXH C@ 0=  MDXL C@ 0<> AND  MDXL C@ 16 U< AND ;   \ x+1 to x+15
: HERO-BELOW?     ( n -- f ) MDYH C@ 0= SWAP MDYL C@ U< AND ;         \ more than n, and less than 256
: HERO-DOWN?      ( n -- f ) MDYH C@ 0=  MDYL C@ 0<> AND  SWAP 10 + H_TOP C@ + 255 AND MDYL C@ U< 0= AND ;   \ lower, and less than n from its feet to his head
: HERO-NEAR?      ( n -- f ) MREACHES ;                               \ less than n between the boxes of a spider and the hero; n up to 160
: HERO-WITHIN?    ( n -- f ) MWITHIN ;                                \ less than n from its middle to his. After it the next ones know the way
: FLY-TO-HERO     MABX C@ MABY C@ OR 0= IF  0 X-SPEED!  0 Y-SPEED!  ELSE  MDIRECTION  THEN ;   \ speed 1
: LEFT-OR-RIGHT   ( -- -1 or 1 ) MSGX C@ 1 OR ;
: UP-OR-DOWN      ( -- -1 or 1 ) MSGY C@ 1 OR ;
: LOOK-AT-HERO    MSGX C@ 1 + FACING C! ;
: WALL-TOWARDS-HERO?  ( -- f ) MSGX C@ 0<>  MCL C@ 0<> AND  MSGX C@ 0= MABX C@ 0<> AND  MCR C@ 0<> AND  OR ;
: FLOOR-TOWARDS-HERO? ( -- f ) MSGY C@ 0<>  MCT C@ 0<> AND  MSGY C@ 0= MABY C@ 0<> AND  MCB C@ 0<> AND  OR ;
: HERO-ASIDE?     ( n -- f ) DUP MDXL C@ + 255 AND SWAP DUP + 1 + U< 0= ;   \ more than n to a side; only if he is within 160
