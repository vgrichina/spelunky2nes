\ PONG for the Game Boy Color, written in Forth.
\ You are the left paddle: UP and DOWN. START begins a match; 9 points win it.

\ --- shapes: . is clear, 1 2 3 are colours ---
128 SHAPE BALL       129 SHAPE BIG-GHOST     130 SHAPE SMALL-GHOST
..1111..             ........                ........
.111122.             ..1111..                ........
11111222             .111111.                ...22...
11112222             .111111.                ..2222..
11112223             .111111.                ..2222..
11222233             .111111.                ...22...
.222233.             ..1111..                ........
..2233..             ........                ........

131 SHAPE WALL       132 SHAPE NET
........             ........
........             ..2222..
33333332             ..2222..
22222222             ..2222..
22222222             ..2222..
33333332             ........
........             ........
........             ........

133 SHAPE BAT-TOP    134 SHAPE BAT-MIDDLE    135 SHAPE BAT-END       \ the robot's are these, mirrored
.....22.             ....2221                ....2221
....2211             ....2221                ....2221
....2221             ....2221                ....2221
....2221             ....2221                ....2221
....2221             ....2221                ....3221
....2221             ....2221                ....3221
....2221             ....2221                ....3322
....2221             ....2221                .....33.

136 SHAPE SPARK
........
...2....
...1....
.21112..
...1....
...2....
........
........

\ --- the court, in dots ---
16  CONSTANT CEILING
128 CONSTANT FLOOR            \ the ball's lowest place
112 CONSTANT LOWEST           \ a paddle's lowest place
16  CONSTANT YOUR-SIDE        \ where the ball meets your paddle
136 CONSTANT ROBOT-SIDE
9   CONSTANT ENOUGH           \ points to win

\ --- what moves ---
VARIABLE BALL-X    VARIABLE BALL-Y
VARIABLE SPEED-X   VARIABLE SPEED-Y
VARIABLE YOU       VARIABLE ROBOT          \ the tops of the paddles
VARIABLE YOUR-POINTS   VARIABLE ROBOT-POINTS
VARIABLE AIM       \ where on its paddle a robot wants the ball
VARIABLE REST      \ pictures to wait before the serve
VARIABLE DEMO      \ true: a robot plays your side too
VARIABLE CLOCK     \ counts pictures
VARIABLE RALLY     \ hits since the serve
VARIABLE YOUR-FLASH   VARIABLE ROBOT-FLASH   VARIABLE FLASH   \ pictures that a paddle still glows; FLASH: whose
VARIABLE SPARK-X   VARIABLE SPARK-Y   VARIABLE SPARK-AGE      \ age 0: there are none
VARIABLE SHAKE     \ pictures that the court still shakes

\ --- sounds: voice 1 rings when a paddle hits, voice 2 sings tunes, voice 4 hisses ---
CELLS SCALE 1797 1825 1849 1881 1899 1923 1936 1949 1964 1974 1985 1992 END    \ C D E G A, and up
: PITCH ( pitch register -- )  2DUP C!  1+ SWAP 256 /MOD-U NIP 128 OR SWAP C! ;
: CHIME ( pitch -- )  $40 $FF11 C!  $C3 $FF12 C!  $FF13 PITCH ;
: PIPE ( pitch -- )   $80 $FF16 C!  $A4 $FF17 C!  $FF18 PITCH ;
: HISS ( grain fade -- )  $FF21 C!  $FF22 C!  $80 $FF23 C! ;
: PAN ( voices -- )  $FF25 C! ;            \ left: 16 32 64 128, right: 1 2 4 8
$F2 CONSTANT FROM-LEFT   $2F CONSTANT FROM-RIGHT   $FF CONSTANT ALL-ROUND

: NOTE ( n -- pitch )         \ up the scale and down again
  22 /MOD-U DROP  DUP 11 > IF 22 SWAP - THEN  DUP + SCALE + @ ;
: PING  RALLY @ 1- NOTE CHIME  $31 $61 HISS ;
: TOCK  $54 $71 HISS ;
: CRASH  ALL-ROUND PAN  $63 $D5 HISS ;

\ a tune: pitch and pictures, again and again, then 0
CELLS START-TUNE  1797 5 1881 5 1923 10 0 END
CELLS YOUR-TUNE   1881 5 1923 5 1985 14 0 END
CELLS ROBOT-TUNE  1750 8 1650 8 1546 20 0 END
CELLS WIN-TUNE    1797 8 1849 8 1881 8 1923 16 1881 8 1923 8 1949 8 1985 40 0 END
CELLS LOSE-TUNE   1797 14 1783 14 1767 14 1750 50 0 END
VARIABLE TUNE   VARIABLE HOLD
: SING ( tune -- )  TUNE !  0 HOLD !  ALL-ROUND PAN ;
: SING-ON                     \ once in every picture
  HOLD @ IF -1 HOLD +! EXIT THEN
  TUNE @ IF
    TUNE @ @ IF TUNE @ @ PIPE  TUNE @ 2 + @ HOLD !  4 TUNE +!
    ELSE 0 TUNE ! THEN
  THEN ;

\ --- buttons ---
4   CONSTANT UP
8   CONSTANT DOWN
128 CONSTANT START
: PRESSED? ( button -- f )  PAD AND ;

\ --- paddles ---
: KEEP-IN ( paddle -- )  DUP @ CEILING MAX LOWEST MIN SWAP ! ;
: STEER ( paddle -- )
  UP   PRESSED? IF -2 OVER +! THEN
  DOWN PRESSED? IF  2 OVER +! THEN
  KEEP-IN ;
: CHASE ( paddle -- )         \ one dot towards the ball
  BALL-Y @ AIM @ - OVER @ <
  IF -1 ELSE 1 THEN OVER +!  KEEP-IN ;
: PADDLES
  DEMO @ IF YOU CHASE ELSE YOU STEER THEN
  ROBOT CHASE ;

\ --- the ball ---
: TURN ( speed -- )  DUP @ NEGATE SWAP ! ;
: FLY   SPEED-X @ BALL-X +!  SPEED-Y @ BALL-Y +! ;
: WALLS
  BALL-Y @ CEILING < IF CEILING BALL-Y !  SPEED-Y TURN TOCK THEN
  FLOOR BALL-Y @ <   IF FLOOR   BALL-Y !  SPEED-Y TURN TOCK THEN ;

: MEETS ( paddle -- n )  BALL-Y @ 8 + SWAP @ - ;   \ 0 to 31 is a hit
: SPIN ( n -- speed )         \ the ends of a paddle send the ball off steeply
  DUP 8 <  IF DROP -2 EXIT THEN
  DUP 16 < IF DROP -1 EXIT THEN
  24 < IF 1 ELSE 2 THEN ;
: SPARKLE  8 FLASH @ !  BALL-X @ SPARK-X !  BALL-Y @ SPARK-Y !  1 SPARK-AGE ! ;
: HIT ( paddle -- )
  MEETS DUP 32 U< IF
    SPIN SPEED-Y !  SPEED-X TURN  CLOCK @ 15 AND AIM !
    1 RALLY +!  PING  SPARKLE
  ELSE DROP THEN ;
: BATS
  BALL-X @ YOUR-SIDE  = IF FROM-LEFT  PAN  YOUR-FLASH  FLASH !  YOU   HIT THEN
  BALL-X @ ROBOT-SIDE = IF FROM-RIGHT PAN  ROBOT-FLASH FLASH !  ROBOT HIT THEN ;

: SERVE
  76 BALL-X !  CLOCK @ 63 AND 40 + BALL-Y !
  1 SPEED-Y !  60 REST !  0 RALLY ! ;

\ --- words on the screen ---
VARIABLE COLUMN
: SAY ( text length column -- )          \ on the top line
  COLUMN !
  BEGIN DUP WHILE
    OVER C@ COLUMN @ 0 TILE  1 COLUMN +!  STEP
  REPEAT 2DROP ;
: SCORES
  YOUR-POINTS  @ 48 +  1 0 TILE
  ROBOT-POINTS @ 48 + 18 0 TILE ;

\ --- a match ---
: NEW-MATCH  0 YOUR-POINTS !  0 ROBOT-POINTS !  SCORES  SERVE ;
: SHOW-OFF   -1 DEMO !  S" PRESS START" 4 SAY  NEW-MATCH ;
: PLAY        0 DEMO !  START-TUNE SING  S"            " 4 SAY  NEW-MATCH ;
: PAUSE ( pictures -- )  FOR PICTURE SING-ON NEXT ;
: MATCH-OVER
  DEMO @ 0= IF
    YOUR-POINTS @ ENOUGH = IF WIN-TUNE SING S"  YOU WIN!  " ELSE LOSE-TUNE SING S"  YOU LOSE  " THEN 4 SAY
    180 PAUSE
  THEN SHOW-OFF ;
: POINT ( points -- )
  CRASH  12 SHAKE !  DUP YOUR-POINTS = IF YOUR-TUNE ELSE ROBOT-TUNE THEN SING
  1 OVER +!  SCORES  SERVE
  @ ENOUGH = IF MATCH-OVER THEN ;
: MISSES
  BALL-X @ 0 =   IF ROBOT-POINTS POINT THEN
  BALL-X @ 152 = IF YOUR-POINTS  POINT THEN ;

\ --- drawing: a sprite's place counts from 8 left of and 16 above the screen; 0 hides it ---
2 CONSTANT WHITE-INK   3 CONSTANT GREEN-INK   36 CONSTANT ORANGE-INK   \ 32: mirrored
5 CONSTANT GHOST-INK   6 CONSTANT SPARK-INK   7 CONSTANT GLOW-INK
\ PART ( shape y -- ) draws the sprite number SLOT at ACROSS in this INK, and the next one goes to the next SLOT
: GLOW ( flash ink -- ink )   \ a paddle that has just hit is white
  OVER @ IF GLOW-INK OR  -1 ROT +! ELSE NIP THEN ;
: BAT ( paddle -- )
  @ 16 +  BAT-TOP OVER PART  8 +  BAT-MIDDLE OVER PART  8 +  BAT-END SWAP PART ;
: BATS-SHOW
  1 SLOT !
  YOUR-FLASH  GREEN-INK  GLOW INK C!   16 ACROSS !  YOU BAT
  ROBOT-FLASH ORANGE-INK GLOW INK C!  152 ACROSS !  ROBOT BAT ;
VARIABLE TRAIL-X   VARIABLE TRAIL-Y
: BACK ( speed trail -- )  >R DUP DUP + + NEGATE R> +! ;      \ where the ball was three steps before
: GHOST ( shape n -- )
  SLOT !  SPEED-X @ TRAIL-X BACK  SPEED-Y @ TRAIL-Y BACK
  TRAIL-X @ ACROSS !  REST @ IF 0 ELSE TRAIL-Y @ THEN PART ;
: BALL-SHOW
  BALL-X @ 8 + TRAIL-X !  BALL-Y @ 16 + TRAIL-Y !
  WHITE-INK INK C!  BALL  TRAIL-X @  TRAIL-Y @  0 SPRITE
  GHOST-INK INK C!  BIG-GHOST 7 GHOST  SMALL-GHOST 8 GHOST ;
: SPECK ( dx dy -- )  SPARK-Y @ + 16 +  SWAP SPARK-X @ + 8 + ACROSS !
  SPARK-AGE @ 10 > IF DROP 0 THEN  SPARK SWAP PART ;
: AWAY ( -- dx )  SPARK-AGE @ SPEED-X @ 0< IF NEGATE THEN ;
: SPARKS-SHOW
  SPARK-AGE @ 0= IF EXIT THEN
  SPARK-AGE @ 1+ DUP 13 = IF DROP 0 THEN SPARK-AGE !
  SPARK-INK INK C!
  CLOCK @ 1 AND IF            \ two of the four in each picture
    10 SLOT !  AWAY DUP +  SPARK-AGE @  2DUP SPECK  NEGATE SPECK
  ELSE
    12 SLOT !  AWAY  SPARK-AGE @ DUP +  2DUP SPECK  NEGATE SPECK
  THEN ;
: SHIVER  SHAKE @ IF -1 SHAKE +!  SHAKE @ 2 AND $FF42 C! THEN ;
VARIABLE WORST     \ the latest screen line on which a step ended; from 144 on it costs a picture
: DRAW  BALL-SHOW BATS-SHOW SPARKS-SHOW SHIVER
  $FF44 C@ WORST @ MAX WORST ! ;

: FLOOR-WALL  19 FOR WALL R@ 1- 17 TILE NEXT ;   \ not the corner: the prompt counts there
: COURT
  20 FOR
    WALL R@ 1- 1 TILE   WALL R@ 1- 17 TILE
  NEXT
  15 FOR NET 10 R@ 1+ TILE NEXT ;

\ --- colours: red + 32 * green + 1024 * blue, each 0 to 31 ---
CELLS INKS                    \ light, middle and dark for each ink
$7FFF $7F98 $724E             \ white: the ball
$53F8 $3388 $2203             \ green: you
$435F $121F $0CF2             \ orange: the robot
$65EB $4947 $4947             \ ghost
$2BDF $121F $0CF2             \ spark
$7FFF $7FFF $7F98             \ glow
END
VARIABLE PAINT
: INK-COLOR ( color index -- )
  128 + SWAP PAINT !
  PICTURE  $FF6A C!  PAINT C@ $FF6B C!  PAINT 1+ C@ $FF6B C! ;
: COLORS
  $2462 0 COLOR   $7FFF 1 COLOR   $59AA 2 COLOR   $7F54 3 COLOR
  18 FOR
    R@ 1- DUP DUP + INKS + @  SWAP 3 /MOD-U      ( color shade ink )
    2 + 4 * + 1+ DUP +  INK-COLOR                \ an ink has 4 places of 2 bytes; the first is clear
  NEXT ;

\ --- the game ---
: STEP-GAME
  1 CLOCK +!  SING-ON
  PADDLES
  REST @ IF -1 REST +! ELSE FLY WALLS BATS MISSES THEN
  DEMO @ IF START PRESSED? IF PLAY THEN THEN ;
: PONG
  PICTURE COLORS COURT  2 INK C!  ['] FLOOR-WALL AFTER-REPLY !
  64 YOU !  64 ROBOT !  2 SPEED-X !
  SHOW-OFF
  BEGIN STEP-GAME DRAW PICTURE LISTEN AGAIN ;

: BOOT     $C400 VP !  DECIMAL  PONG ;
: RECOVER  S" FORTH ERROR" 4 SAY  FAULT C@ 48 + 16 0 TILE  BEGIN AGAIN ;
