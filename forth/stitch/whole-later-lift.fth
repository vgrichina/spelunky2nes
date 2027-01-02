\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
WVAR H_X  WVAR H_Y  WVAR H_PREVX  WVAR H_PREVY
BVAR H_VX  BVAR H_VX+1  BVAR H_VY  BVAR H_VY+1  BVAR HL_PX  BVAR HL_PY
PRIM H_PIXEL_REG AY-A

INLINE LIFT-AND-MOVE a-
NES: tay | lda HL_PX | jsr travel
GBC: -
INLINE TOO-FAR? -F
NES: jsr slope_test | lt
GBC: -
INLINE REDO-LIFT -
NES: jsr tryagain
GBC: -

: SLOPE-STEP
  H_X @ H_PREVX ! H_Y @ H_PREVY !
  H_VX C@ H_VX+1 C@ H_PIXEL_REG HL_PX C!
  H_VY C@ H_VY+1 C@ H_PIXEL_REG HL_PY C!
  HL_PY C@ 5 + LIFT-AND-MOVE
  HL_PY C@ 0= HL_PX C@ 0<> AND IF
    TOO-FAR? IF H_PREVX @ H_X ! H_PREVY @ H_Y ! REDO-LIFT THEN
  THEN ;
