\ Keep the three displayed money bytes in step with the items.
WVAR IG_MONEY  WVAR MONEY  BVAR IG_MONEY_HI  BVAR MONEY_TOP
: MONEY-PAID  IG_MONEY @ MONEY !  IG_MONEY_HI C@ MONEY_TOP C! ;

\ The whole screen is about to be drawn. Draw the queued cells again.
BVAR L_ENABLED  BVAR L_RUNS  BVAR REST_RASTER  BVAR QREADY
: SCREEN-RESET  0 L_ENABLED C!  0 L_RUNS C!  0 REST_RASTER C!  0 QREADY C! ;
