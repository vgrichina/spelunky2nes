\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Enter the ladder at the last point he touched.
BVAR H_STATE
PRIM H_ALIGN_X -  PRIM H_STOP_NATIVE -
: HERO-ENTER-LADDER  H_ALIGN_X H_STOP_NATIVE  14 H_STATE C! ;
