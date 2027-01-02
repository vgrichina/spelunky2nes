\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
BVAR HF_I  BVAR HF_B  BVAR HF_N  BVAR HF_SEEN  BVAR HF_LO  BVAR HF_HI
BVAR H_Y  BVAR H_TOP  BVAR H_BLOCKS
PRIM HL_OVER -C  PRIM HL_FREE -C  PRIM HL_FALL_CLEAR -  PRIM HL_HEIGHT_FROM_BLOCK -

INLINE START-BLOCK -
NES: lda HF_I | asl a | asl a | sta HF_B | tax
GBC: -
INLINE FEET-IN-PATH? -F
NES: lda HF_LO | clc | adc #9 | tay | lda HF_HI | adc #0 | bne no | cpy #9 | lt
GBC: -
INLINE HEAD-IN-PATH? -F
NES: lda HF_LO | clc | sbc H_TOP | tay | lda HF_HI | sbc #0 | bne no | cpy #9 | lt
GBC: -
INLINE LOWER-HERO -
NES: inc H_Y | bne 1 | inc H_Y+1 | 1:
GBC: -
INLINE LOWER-BLOCK -
NES: ldx HF_B | inc H_BLOCKS+2,x | bne 1 | inc H_BLOCKS+3,x | 1:
GBC: -
INLINE FINISHED-FALL? -F
NES: dec HF_N | z
GBC: -

: FALL-NEAR-HERO
  0 HF_SEEN C!
  BEGIN
    HL_HEIGHT_FROM_BLOCK
    FEET-IN-PATH? IF
      HL_FREE IF LOWER-HERO THEN
    ELSE
      HEAD-IN-PATH? IF HL_FREE 0= IF EXIT THEN LOWER-HERO THEN
    THEN
    LOWER-BLOCK
    FINISHED-FALL?
  UNTIL ;
: FALL-PLATFORM
  START-BLOCK
  HF_N C@ 0= IF EXIT THEN
  HL_OVER IF HL_FALL_CLEAR ELSE FALL-NEAR-HERO THEN ;
