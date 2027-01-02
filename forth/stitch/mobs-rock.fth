\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
BVAR MDIRTY  BVAR H_DIRTY  BVAR H_NEAR_DIRTY  BVAR H_COL_DIRTY  BVAR H_WIN_SAFE
: ROCK-CHANGED
  1 MDIRTY C!  1 H_DIRTY C!  1 H_NEAR_DIRTY C!  1 H_COL_DIRTY C!
  0 H_WIN_SAFE C! ;
