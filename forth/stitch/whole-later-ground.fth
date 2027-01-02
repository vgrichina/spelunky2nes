\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
BVAR H_C0  BVAR H_C1  BVAR H_R
PRIM HL_AT A-A

INLINE PLATFORM? A-F
NES: ldy H_R | jsr H_FLAG_AT | and #72 | cmp #8 | z
GBC: -

INLINE GROUND-RESULT a-
NES: rts
GBC: -

: STUNNED-GROUND
  H_C0 C@ PLATFORM? H_C1 C@ PLATFORM? OR IF 8 GROUND-RESULT EXIT THEN
  0 GROUND-RESULT ;
: BOUNCE-FRICTION
  16 HL_AT 19 AND 3 = IF 4 GROUND-RESULT THEN ;
