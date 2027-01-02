\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
: TURN-AT-WALL
  MCL C@ MCR C@ OR IF FACING C@ 1 XOR FACING C! THEN ;
: CAVEMAN-PAUSE
  31 BELOW 20 + TIMER C!  0 STATUS C! ;

PAIR MOB-VX OVXL OVXH  PAIR MOB-VY OVYL OVYH
: AIM-SIGNS
  MSGX C@ C>S 0< IF MOB-VX @ NEGATE MOB-VX ! THEN
  MSGY C@ C>S 0< IF MOB-VY @ NEGATE MOB-VY ! THEN ;

