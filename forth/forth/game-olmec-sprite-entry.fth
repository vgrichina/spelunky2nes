\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
HEX
CODE OLMEC_IN_TALL \ keep bank 90 mapped after visiting the actor's bank
  jsr OLMEC_DOOR
  tay
  lda #$DA
  sta $5115
  tya
  rts
END-CODE
CODE DRAW_OLMEC
  lda OLMEC_RASTER
  beq done
  lda #$DA
  sta $5115
  jsr $BFFD
  lda #$81
  sta $5115
done: rts
END-CODE
CODE DRAW_OLMEC_EFFECTS
  clc
  lda OLMEC_RASTER
  beq done
  lda #$DD
  sta $5115
  jsr $BFFD
  lda #$81
  sta $5115
done: rts
END-CODE
DECIMAL
