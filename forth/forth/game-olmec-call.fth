\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Fixed bridge from level 16's bank 91 to the game's bank 21.
HEX
CODE L_CALL \ A, Y = address of a word called with bank 21 at C000
  sta OLMEC_CALL_TARGET
  sty OLMEC_CALL_TARGET+1
  lda #COLD_BANK
  jsr RAM_ALIAS
  jsr call
  lda #$DB              \ Olmec's play loop in bank 91
  jmp RAM_ALIAS
call: jmp (OLMEC_CALL_TARGET)
END-CODE
DECIMAL
