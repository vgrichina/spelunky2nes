\ Optional vblank-only background palette animation and sprite layering.
HEX
7E80 CONSTANT WATER_PALETTE \ palette entry, phase A colour in high byte
7E82 CONSTANT WATER_COLOR_B \ colour B, high byte last published phase

CODE WATER_TICK \ NMI hook, before sound; preserves X/Y
  lda LOADING
  bne done
  lda WATER_PALETTE
  beq done
  lda QREADY
  cmp #32
  bcs done
  lda TICKS
  and #8
  cmp WATER_COLOR_B+1
  beq done
  sta WATER_COLOR_B+1
  lda #$3F
  sta $2006
  lda WATER_PALETTE
  sta $2006
  lda TICKS
  and #8
  bne phaseB
  lda WATER_PALETTE+1
  jmp colour
phaseB: lda WATER_COLOR_B
colour: sta $2007
  \ Leave the palette range through $3F00, then restore the HUD address
  \ and both scroll writes before the first visible line.
  lda #$3F
  sta $2006
  lda #0
  sta $2006
  sta $2006
  sta $2006
  sta $2005
  sta $2005
done: rts
END-CODE

CODE OAM_LAYER \ A = 0 front or $20 behind; X = first byte, Y = piece count
  and #$20
  sta TEMP
  cpy #0
  beq done
loop: lda OAM+2,x
  and #$DF
  ora TEMP
  sta OAM+2,x
  inx
  inx
  inx
  inx
  dey
  bne loop
done: rts
END-CODE
DECIMAL
