\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
BVAR H_NEARCOUNT  BVAR H_NEAR  BVAR H_BLOCKS  BVAR LOOSE  BVAR HL_T
BVAR H_X  BVAR H_Y  BVAR H_HALF

INLINE FIRST-NEAR -
NES: ldy H_NEARCOUNT
GBC: -
INLINE NEXT-NEAR? -F
NES: dey | nz
GBC: -
INLINE NEAR-SLOT -A
NES: ldx H_NEAR-1,y | txa | lsr a | lsr a
GBC: -
INLINE ALIGNED? -F
NES: lda H_BLOCKS+2,x | ora H_BLOCKS,x | and #15 | z
GBC: -
INLINE SAME-ROW? -F
NES: lda H_BLOCKS+2,x | eor #8 | cmp H_Y | z
GBC: -
INLINE OVERLAPS-HERO? -F
NES: lda H_X | sec | sbc H_BLOCKS,x | clc | adc H_HALF | beq no | sta HL_T | lda H_HALF | asl a | adc #15 | cmp HL_T | ge
GBC: -

: NEAR-LIFT-BLOCK?
  NEAR-SLOT LOOSE C@ U< 0= ALIGNED? 0= OR
  SAME-ROW? OVERLAPS-HERO? AND OR ;
: BLOCK-IN-WAY
  FIRST-NEAR
  BEGIN
    NEAR-LIFT-BLOCK? IF 1 HL_T C! EXIT THEN
    NEXT-NEAR? 0=
  UNTIL
  0 HL_T C! ;
