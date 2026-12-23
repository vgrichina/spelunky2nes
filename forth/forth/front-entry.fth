\ Forth-callable entries in bank 80. No fixed-bank trampoline is required here.
\ Game caller supplies its existing bank-switch-and-EXECUTE bridge.
HEX
609E CONSTANT FR_DSP
HIDE
CODE FR_FORTH_RESULT \ X was saved in FR_DSP; carry -> Forth flag in top cell
  lda #0
  bcc store
  lda #255
store: ldx FR_DSP
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE FR_FORTH_BEGIN ( reason -- ok )
  stx FR_DSP
  lda 1,x
  bne invalid
  lda 0,x
  jsr FR_BEGIN
  jmp FR_FORTH_RESULT
invalid: clc
  jmp FR_FORTH_RESULT
END-CODE
CODE FR_FORTH_TICK ( -- event )
  stx FR_DSP
  jsr FR_TICK
  ldx FR_DSP
  dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE FR_FORTH_RESTORE ( -- ok )
  dex
  dex
  stx FR_DSP
  jsr FR_NV_LOAD
  jmp FR_FORTH_RESULT
END-CODE
CODE FR_FORTH_STATS ( -- )
  stx FR_DSP
  jsr FR_ADD_STATS
  ldx FR_DSP
  rts
END-CODE
CODE FR_FORTH_SCORE ( -- ok )
  dex
  dex
  stx FR_DSP
  jsr FR_INSERT_SCORE
  jmp FR_FORTH_RESULT
END-CODE
SHOW
DECIMAL
