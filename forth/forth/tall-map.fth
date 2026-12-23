\ Fixed native access to tall-room map bank 2. PTR is the CPU alias
\ C000..D215 after adding Y, the cell offset. Preserve X, Y, PTR, carry and the
\ caller's C000 bank, including across interrupts. A returns the byte.
HEX
VARIABLE TALL_VALUE
CODE TALL_READ
  lda MAPPER_BANK
  pha
  lda #2
  jsr RAM_ALIAS
  lda (PTR),y
  sta TALL_VALUE
  pla
  jsr RAM_ALIAS
  lda TALL_VALUE
  rts
END-CODE
CODE TALL_WRITE
  sta TALL_VALUE
  lda MAPPER_BANK
  pha
  lda #2
  jsr RAM_ALIAS
  lda TALL_VALUE
  sta (PTR),y
  pla
  jsr RAM_ALIAS
  lda TALL_VALUE
  rts
END-CODE
\ Same coordinate/carry contract as CELL_PTR, returning the bank 2 alias.
CODE TALL_CELL_PTR
  jsr CELL_PTR
  bcc done
  \ CELL_PTR returns the high byte and set carry.
  adc #$5F
  sta PTR+1
  sec
done: rts
END-CODE
DECIMAL
