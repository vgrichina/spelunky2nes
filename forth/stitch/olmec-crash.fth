\ Break the cells in each queued slam, from the top left.
BVAR OLSLAMS  BVAR OLCUT  BVAR SN  BVAR CR  BVAR CR1  BVAR CC  BVAR CC0  BVAR CC1
PRIM OL_SLAM_BOUNDS -
PRIM OL_BREAK_CELL -
\ The room bounds keep the increment of either coordinate below 256.
: BREAK-ROW
  CC0 C@ CC C!
  BEGIN CC C@ 42 U< WHILE
    OL_BREAK_CELL
    CC C@ 1+ CC C!  CC1 C@ CC C@ U<
  UNTIL THEN ;
: BREAK-SLAM
  OL_SLAM_BOUNDS
  BEGIN CR C@ 55 U< WHILE
    BREAK-ROW
    CR C@ 1+ CR C!  CR1 C@ CR C@ U<
  UNTIL THEN ;
: CRASH
  0 SN C!  0 OLCUT C!
  BEGIN BREAK-SLAM  SN C@ 1+ SN C!  SN C@ OLSLAMS C@ U< 0= UNTIL
  0 OLSLAMS C! ;
