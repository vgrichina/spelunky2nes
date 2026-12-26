\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod, not for sale. Terms in COPYING.txt.
DECIMAL
CODE OL_SUNK
  jsr OL_ENCLOSED
  ldy 0,x
  inx
  inx
  cpy #0
  beq check
  jsr IG_SPEEDS
  jmp OL_ENCLOSED_DONE
check: jsr IG_WITHIN
  ldy 0,x
  inx
  inx
  cpy #0
  beq done
  jsr OL_NEAR_FOR_CONTACT
  lda #$92
  ldy #$ED
  jsr IG_FAR
  jsr IG_OUT
  ldy 0,x
  inx
  inx
  cpy #0
  beq lift
  jsr IG_SPEEDS
lift: jmp IG_LIFT
done: rts
END-CODE
