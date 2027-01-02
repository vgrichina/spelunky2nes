\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Position less camera, with an allowance on each side of the visible 256 pixels.
INLINE IN-VIEW? WWNN-F
NES: lda @1L | sec | sbc @2L | tay | lda @1H | sbc @2H | pha | tya | clc | adc @3 | tay | pla | adc #0 | cmp #1 | bcc 1 | bne no | cpy @4 | 1: | lt
GBC: -

