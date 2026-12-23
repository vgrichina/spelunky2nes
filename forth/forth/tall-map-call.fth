HEX
\ The banked renderer is in the same A000 bank as the optional background
\ overlay helper. The area-specific caller selects a renderer at load.
\ ( ... operation -- ... ): 0 init, 1 stream, 2 dirty, 3 change-cell,
\ 4 stage dirty. The short-room entry points need no additional calls.
CODE TALL-CALL
  ldy 0,x
  inx
  inx
  lda #$DA
  sta $5115
  jsr TALL_DISPATCH
  lda #$81
  sta $5115
  rts
END-CODE
DECIMAL
