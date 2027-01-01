\ What the jump button does, how heavy the hero is meanwhile, and looking up. hero.fth, before his step.
\ H_STATE: 10 stands, 13 looks up, 15 jumps, 16 falls. H_JP: pressed in this step, H_JUMP: held.
BVAR H_STATE  BVAR H_GEAR_LO  BVAR H_JP  BVAR H_JUMP  BVAR H_INPUT  BVAR H_COL  BVAR H_N
WVAR H_AX  WVAR H_AY  WVAR H_VX  WVAR H_VY  WVAR H_FALL  WVAR H_PUSH  WVAR H_RELEASED  WVAR H_JTIME
PRIM H_IS_GROUND -N  PRIM H_PUSHES_OFF -C  PRIM H_SPRINTS -C  PRIM H_AX_WITH_VX A-  PRIM H_WEIGHS -
PRIM H_GEAR_ARM -  PRIM H_GEAR_JUMP -B  PRIM H_GEAR_SPRING -
CALLED RESETS
: RESETS         0 H_RELEASED !  0 H_JTIME ! ;
: STROKE         \ out of a web, or a stroke in the water
  1024 H_AY -!  768 H_VY -!  2 H_AX_WITH_VX  15 H_STATE C!  RESETS ;
: JUMPS
  1024 H_AY -!  H_SPRINTS IF 7 H_AX_WITH_VX ELSE 2 H_AX_WITH_VX THEN
  H_GEAR_LO C@ HG_SPRING AND IF H_GEAR_SPRING THEN
  0 H_PUSH !  16 H_STATE C!  RESETS ;
CALLED CLOCK
: CLOCK          \ he is light for 10 steps, or until the button is let go
  H_JTIME C@ 10 U< IF H_JTIME C@ 1+ H_JTIME C! THEN
  H_JUMP C@ 0= IF 1 H_RELEASED C! THEN
  H_RELEASED C@ IF 10 H_JTIME C! THEN  H_WEIGHS ;
CALLED LOOKS
: LOOKS
  H_INPUT C@ 8 AND 0= IF  H_STATE C@ 13 = IF 10 H_STATE C! THEN  EXIT THEN
  H_IS_GROUND 0= IF EXIT THEN  H_COL C@ 64 AND IF EXIT THEN
  H_VX @ IF EXIT THEN  H_AX @ IF EXIT THEN  13 H_STATE C! ;
: JUMPING
  H_GEAR_LO C@ 24 AND IF H_GEAR_ARM THEN                               \ cape or jetpack
  H_JP C@ IF  H_PUSHES_OFF IF STROKE CLOCK LOOKS EXIT THEN  THEN
  H_GEAR_LO C@ 24 AND IF
    H_GEAR_JUMP H_N C!  H_N C@ 2 = IF LOOKS EXIT THEN                  \ the jetpack carries him
    H_N C@ IF CLOCK LOOKS EXIT THEN                                    \ the cape opens or shuts
  THEN
  H_JP C@ IF  H_IS_GROUND IF  H_FALL @ 0= IF JUMPS THEN  THEN  THEN
  CLOCK LOOKS ;
