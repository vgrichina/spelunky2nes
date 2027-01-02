\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ The hero's body and the query rectangle.
WVAR H_X  WVAR H_Y  WVAR H_BODYX  WVAR H_BODYY  BVAR H_HALF
BVAR H_BODYW  BVAR H_BODYH  WVAR BOX  BVAR BOX+2  BVAR BOX+3  PAIR HERO-BOX-Y BOX+2 BOX+3
BVAR BOXSIZE  BVAR BOXSIZE+2
: HERO-BODY
  H_X @ H_HALF C@ - H_BODYX !
  H_Y @ H_TOP C@ - H_BODYY !
  H_HALF C@ DUP + H_BODYW C!  H_TOP C@ 8 + H_BODYH C! ;
: HERO-BODY-BOX
  H_BODYX @ BOX !  H_BODYY @ HERO-BOX-Y !
  H_BODYW C@ BOXSIZE C!  H_BODYH C@ BOXSIZE+2 C! ;
