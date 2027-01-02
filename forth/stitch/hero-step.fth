\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Choose the motion before the step's final bookkeeping.
BVAR H_STUN  BVAR H_LYING  BVAR H_STATE  BVAR H_BOUNCED
BVAR H_VX  BVAR H_VX+1
PRIM H_STUN_MOVE -  PRIM H_FLIP_MOVE -  PRIM H_NORMAL -
: HERO-MOTION
  H_DEAD C@ H_STUN C@ OR IF
    H_STUN_MOVE
    H_VX C@ H_VX+1 C@ OR H_DEAD C@ OR 0= IF 1 ELSE 0 THEN H_LYING C!
    EXIT
  THEN
  0 H_LYING C!
  H_STATE C@ 24 = IF H_FLIP_MOVE ELSE 0 H_BOUNCED C! H_NORMAL THEN ;
