\ Test-only text; SETUP clears the HUD for its caller.
HEX
CODE TEST_HUD
  lda #$55
  sta $5105
  bit $2002
  lda #$20
  sta $2006
  lda #$24
  sta $2006
  ldy #0
text: lda message,y
  beq end
  sta $2007
  iny
  bne text
end: lda #0
  sta $5105
  rts
message: .byte 'N' 'E' 'S' $20 'E' 'N' 'G' 'I' 'N' 'E' 0
END-CODE
DECIMAL
