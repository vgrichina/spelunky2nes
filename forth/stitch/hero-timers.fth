\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Invincibility and stun wear off before the hero moves.
BVAR H_INVINCIBLE  BVAR H_INVINCIBLE+1  BVAR H_STIMER  BVAR H_STIMER+1
WVAR H_STUN  BVAR H_LYING
: TICK-HERO-TIMERS
  H_INVINCIBLE C@ H_INVINCIBLE+1 C@ OR IF
    H_INVINCIBLE C@ 0= IF H_INVINCIBLE+1 C@ 1- H_INVINCIBLE+1 C! THEN
    H_INVINCIBLE C@ 1- H_INVINCIBLE C!
  THEN
  H_LYING C@ IF
    H_STIMER C@ H_STIMER+1 C@ OR IF
      H_STIMER C@ 0= IF H_STIMER+1 C@ 1- H_STIMER+1 C! THEN
      H_STIMER C@ 1- H_STIMER C!
    THEN
    H_STIMER C@ H_STIMER+1 C@ OR 0= IF 0 H_STUN ! THEN
  THEN ;
