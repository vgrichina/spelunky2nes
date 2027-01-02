\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Centre the hero on the ladder that he touched.
WVAR H_HITX  WVAR H_X
: ALIGN-HERO-X  H_HITX @ 8 + H_X ! ;
