\ What the yeti king and the tomb lord share: oYetiKing.gml, oTombLord.gml. Banks 48 and 51, with king.fth or lord.fth.
\ STATUS: 0 stands, 1 walks, 2 turns, 3 attacks: a yell, or flies. Pictures 0-3 look left, 4-7 right: ALOOK4 takes one of four.
\ Each file has its own REST (steps until the next attack), PICTURE-TIME, PICTURE-LENGTH, ATTACKS-ON, ANOTHER-ATTACKS?, OVERLAPS? and STOMPED.
PAIR MDY MDYL MDYH  WVAR H_HP  WVAR H_INVINCIBLE
PRIM ATALL -  PRIM ADY -  PRIM AOUT -  PRIM ALOOK4 A-  PRIM ASTOMPED A-C  PRIM ABITEUP -  PRIM ALESS A-
: TO-RIGHT?      ( -- f ) MDX @ 17 - 0< 0= ;                          \ of its middle
: TO-LEFT?       ( -- f ) MDX @ 16 - 0< ;
: BEFORE-IT?     ( -- f ) FACING C@ 0<> TO-RIGHT? AND  FACING C@ 0= TO-LEFT? AND  OR ;
: BEHIND-IT?     ( -- f ) FACING C@ 0<> TO-LEFT? AND  FACING C@ 0= TO-RIGHT? AND  OR ;
: AGAINST-WALL?  ( -- f ) FACING C@ IF MCR C@ ELSE MCL C@ THEN 0<> ;
: IN-ATTACK?     ( -- f ) PICTURE-TIME C@ 28 - 255 AND 21 U< ;        \ ten steps of its pictures: 28 .. 48

: STANDS         TIMER C@ IF  TICK 0= IF EXIT THEN  THEN  1 STATUS C! ;
: TURNS          2 STATUS C!  2 ALOOK4  30 TIMER C! ;
: ATTACKS        3 STATUS C!  3 ALOOK4  255 PICTURE-TIME C!  0 X-SPEED! ;
: MAY-ATTACK?    ( -- f ) REST C@ 0=  MDY @ 15 + 63 U< AND ;          \ he is -15 .. 47 lower
: WALKS
  TIMER C@ IF WAITS-ON THEN  ADX ADY
  AGAINST-WALL? IF TURNS EXIT THEN
  BEHIND-IT? IF  TIMER C@ 0=  MDY @ 17 - 31 U< AND IF TURNS EXIT THEN  THEN
  BEFORE-IT? IF  MAY-ATTACK? IF  ANOTHER-ATTACKS? 0= IF ATTACKS EXIT THEN  THEN  THEN
  1 WALKS-ON ;
: ACTS
  STATUS C@ 0= IF STANDS EXIT THEN  STATUS C@ 1 = IF WALKS EXIT THEN
  STATUS C@ 98 = IF 1 STATUS C! EXIT THEN                             \ magma has stunned it: that does not last
  0 X-SPEED!  STATUS C@ 3 = IF  100 REST C!  IN-ATTACK? IF ATTACKS-ON THEN  THEN ;

: BITES          \ two lives, a dead man none
  H_HP @ 1- 0< IF ABITEUP EXIT THEN
  ABITEUP  H_HP @ 1- H_HP !  H_HP @ 0= IF 1 H_DEAD C! THEN ;
: MEETS-HIM
  OVERLAPS? IF  MDXH C@ 0=  MDXL C@ 33 U< AND IF                      \ at most 16 from its middle
    8 ASTOMPED IF STOMPED EXIT THEN
    H_INVINCIBLE @ 0= IF BITES THEN  THEN  THEN ;
: PICTURES       \ twice as fast in an attack
  PICTURE-TIME C@ 1+ PICTURE-TIME C!  STATUS C@ 3 = IF PICTURE-TIME C@ 1+ PICTURE-TIME C! THEN
  PICTURE-TIME C@ PICTURE-LENGTH U< IF EXIT THEN
  PICTURE-TIME C@ PICTURE-LENGTH - PICTURE-TIME C!
  APIC C@ 3 AND 2 = IF TURNS-ROUND  1 STATUS C! THEN
  APIC C@ 3 AND 3 = IF 0 STATUS C!  30 TIMER C! THEN ;

: MOVES-ALONG    ATALL WALL-MOVES SINKS ;
: DONE-FOR?      ( -- f ) 16 16 SOLID-AT?  HAS-LIVES? 0= OR ;
: LIVES-ON
  STATUS C@ 98 = 0= IF LANDS THEN
  REST C@ IF REST C@ 1- REST C! THEN  FEELS-LESS
  ACTS  AOUT  STATUS C@ 2 U< IF STATUS C@ ALOOK4 THEN
  MEETS-HIM PICTURES ;
