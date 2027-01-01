\ The sound of the hero himself in this step: hurt, dead, a jump, a climb. Part 3, game-anim.fth.
BVAR H_HP  BVAR OLDHP  BVAR H_DEAD  BVAR H_STUN  BVAR HURT_BY  BVAR OLDNOISE
BVAR IN  BVAR NEWDOWN  WVAR H_VY  BVAR OLDVY  BVAR H_STATE  BVAR OLDSTATE
BVAR CLIMBWAIT  BVAR CLIMBSIDE
PRIM IN_AIR A-C        \ does he jump or fall in this state?
PRIM SOUNDS A-         \ this is the effect; without it there is none
: HURTS
  H_DEAD C@ IF  HURT_BY C@ 2 AND IF 41 ELSE 10 THEN SOUNDS EXIT  THEN        \ 41: in lava, oPlayer1.gml 467-473
  HURT_BY C@ $80 AND IF EXIT THEN              \ a spear and a crushing trap have no cue
  OLDNOISE C@ 0= IF  11 SOUNDS  THEN ;         \ a long fall, or what a creature did, if that isn't said already
: CLIMBS       \ every 8 steps, the two sounds in turn
  CLIMBWAIT C@ IF
    CLIMBWAIT C@ 1- CLIMBWAIT C!
    CLIMBWAIT C@ IF EXIT THEN
    CLIMBSIDE C@ 1 XOR CLIMBSIDE C!  CLIMBSIDE C@ 24 + SOUNDS EXIT
  THEN
  H_STATE C@ 14 = IF  H_VY @ IF  8 CLIMBWAIT C!  THEN THEN ;
: JUMPS-OR-CLIMBS      \ a jump: A went down and he now goes up, which he did not before
  IN C@ NEWDOWN C@ AND $80 AND IF  H_VY @ 0< IF  H_STATE C@ IN_AIR IF
    OLDSTATE C@ IN_AIR 0= IF  1 SOUNDS EXIT  THEN
    OLDVY C@ $80 AND 0= IF  1 SOUNDS EXIT  THEN
  THEN THEN THEN
  CLIMBS ;
: HERO-NOISE
  H_HP C@ OLDHP C@ = 0= IF  HURTS EXIT  THEN
  H_DEAD C@ H_STUN C@ OR IF EXIT THEN
  JUMPS-OR-CLIMBS ;
