\ The same shade for the full screen, including the backdrop, HUD and sprites.
HEX
HIDE
CODE PALETTE_SHADE \ A = colour, TEMP = number of rows to darken times 16
  sec
  sbc TEMP
  bcs done
  lda #$0F
done: rts
END-CODE
DECIMAL
