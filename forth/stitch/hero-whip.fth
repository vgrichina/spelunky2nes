\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ The whip stays on the side where that swing began.
BVAR H_WHIPTIMER  BVAR H_WHIPPING  BVAR H_STUN
BVAR H_FACE+1  BVAR IG_ATTACK+1
: HERO-WHIP-TICK
  H_DEAD C@ H_STUN C@ OR IF 0 H_WHIPTIMER C! ELSE
    H_WHIPTIMER C@ 1- H_WHIPTIMER C!
  THEN
  H_WHIPTIMER C@ 2 U< IF 0 H_WHIPPING C! THEN
  H_WHIPTIMER C@ 7 = IF H_FACE+1 C@ IG_ATTACK+1 C! EXIT THEN
  H_WHIPTIMER C@ 11 = IF H_FACE+1 C@ 255 XOR IG_ATTACK+1 C! THEN ;
