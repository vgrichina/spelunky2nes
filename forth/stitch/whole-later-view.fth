\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
WVAR H_BLOCKS  WVAR LOGICX  WVAR LOGICY
BVAR H_BLOCKS+2  BVAR H_BLOCKS+3  PAIR BLOCK-Y H_BLOCKS+2 H_BLOCKS+3
BVAR HF_HI

INLINE FROM-VIEW-EDGE RR-A
NES: lda @1L,x | sec | sbc @2L | tay | lda @1H,x | sbc @2H | sta HF_HI | tya
GBC: -
INLINE WITHIN-MARGIN? AW-F
NES: clc | adc #15 | tay | lda HF_HI | adc #0 | cmp @2H | bcc 1 | bne no | cpy @2L | 1: | lt
GBC: -
INLINE WITHIN-VIEW-Y? A-F
NES: clc | adc #15 | tay | lda HF_HI | adc #0 | bne no | cpy #255 | lt
GBC: -
INLINE IN-VIEW -
NES: sec
GBC: -
INLINE OUT-OF-VIEW -
NES: clc
GBC: -

: RELEASED-ICE-VISIBLE
  H_BLOCKS LOGICX FROM-VIEW-EDGE 335 WITHIN-MARGIN? IF
    BLOCK-Y LOGICY FROM-VIEW-EDGE WITHIN-VIEW-Y? IF IN-VIEW EXIT THEN
  THEN
  OUT-OF-VIEW ;
