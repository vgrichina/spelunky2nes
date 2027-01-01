\ The end of a man trap's step: he lands on it or is eaten, its prey, its pictures. area-mantrap.fth, bank 42
\ STATUS: 96 and below awake, 97 it has eaten and closes, 98 stunned
BVAR MSPIKES  BVAR H_STUN  BVAR AHIDDEN  WVAR H_INVINCIBLE  WVAR MQX  BVAR MFLY  RFIELD AR2
PRIM AMEETS -C  PRIM APREY -  PRIM ASTOMPED A-C  PRIM ASTOMP_CREDIT -  PRIM ALESS A-  PRIM ATHROWN -
PRIM AEATS A-          \ 1: he comes from the right
PRIM MLOSE -  PRIM AJOIN -
PRIM ATRAP_GONE -      \ the hero is dead and out of sight
PRIM ATRAP_OVER -C     \ one step more of this picture. Was that its last?
: DAZED ( n -- ) TIMER C!  AR2 C@ 251 AND AR2 C! ;
: TRAP-MEETS
  AMEETS 0= IF APREY EXIT THEN
  MDXL C@ 17 U< 0= IF APREY EXIT THEN                       \ at most 8 from its middle
  STATUS C@ 97 = MSPIKES C@ OR IF
    H_STUN C@ 0= IF  5 ASTOMPED IF  ASTOMP_CREDIT  MT C@ ALESS  ATHROWN  200 DAZED EXIT  THEN THEN
  THEN
  AHIDDEN C@ IF APREY EXIT THEN
  H_INVINCIBLE @ IF APREY EXIT THEN
  STATUS C@ 97 U< 0= IF APREY EXIT THEN
  MDXL C@ 9 U< IF  0 AEATS  ELSE  1 AEATS  THEN
  ATRAP_GONE
  FACING C@ IF  $FC02 MQX !  ELSE  $FCFE MQX !  THEN
  MLOSE ;
: TRAP-TURNS
  STATUS C@ 97 = IF  96 STATUS C!  AP_MANTRAP 2 + APIC C! EXIT  THEN      \ it falls asleep
  APIC C@ AP_MANTRAP 2 + = IF                                            \ and wakes, stunned for 400 steps
    98 STATUS C!  98 MFLY C!  AP_MANTRAP 3 + APIC C!  144 DAZED  AR2 C@ 4 OR AR2 C!
  THEN ;
: TRAP-ENDS  TRAP-MEETS  ATRAP_OVER IF TRAP-TURNS THEN  AJOIN ;
CALLED TRAP-MEETS
