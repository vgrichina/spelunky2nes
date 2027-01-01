\ How fast a bullet leaves the weapon: item-arms.fth, ARMS-SHOOT, part 11.
WVAR SHOT_VX  BVAR SHOT_LEFT  BVAR SHOT_N         \ his own speed; his face, $80: left; the roll, 6 to 8
BVAR SHOT_V_L  BVAR SHOT_V_H  WVAR SHOT_V         \ the answer, 8.8
: SHOT-SPEED
  SHOT_LEFT C@ $80 AND IF  0 SHOT_VX @ - SHOT_V !  ELSE  SHOT_VX @ SHOT_V !  THEN   \ forwards
  SHOT_V_H C@ SHOT_N C@ + SHOT_V_H C!
  SHOT_V_H C@ $80 AND  SHOT_V_H C@ 6 U<  OR IF  0 SHOT_V_L C!  6 SHOT_V_H C!  THEN   \ 6 pixels a step at least
  SHOT_LEFT C@ $80 AND IF  0 SHOT_V @ - SHOT_V !  THEN ;
