\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms in COPYING.txt.
DECIMAL
CODE OL_SCALE_SUNK \ scale contact velocity in the item bank
  lda #$92
  ldy #$ED
  jmp IG_FAR
END-CODE

: OL_SUNK
  OL_ENCLOSED IF IG_SPEEDS OL_ENCLOSED_DONE EXIT THEN
  IG_WITHIN IF
    OL_NEAR_FOR_CONTACT OL_SCALE_SUNK
    IG_OUT IF IG_SPEEDS THEN
    IG_LIFT
  THEN ;
