\ Single-bank test cartridges use the cross compiler's bank-30 entry
\ stubs. Synchronize the mapper shadow before entering a loading word.
HEX
CODE HOME
  lda #$9E
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE
DECIMAL
