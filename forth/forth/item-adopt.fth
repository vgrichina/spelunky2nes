DECIMAL
CODE IG_RECONCILE_DIAMONDS \ ghost replacements append in original creation order
  lda IG_COUNT
  sta IG_END
  lda #0
  sta IG_J
loop: ldy IG_J
  cpy IG_END
  bcs done
  ldx IG_ORDER,y
  lda OTYPE,x
  cmp #IT_DIAMOND
  bne next
  lda OFL,x
  and #16
  bne next
  stx IG_R+1
shift: iny
  cpy IG_COUNT
  bcs append
  lda IG_ORDER,y
  sta IG_ORDER-1,y
  jmp shift
append: dec IG_COUNT
  dec IG_TREASURES
  dec IG_END
  ldx IG_R+1
  lda #255
  sta OSOURCE,x
  jsr IG_REGISTER_SLOT
  jmp loop
next: inc IG_J
  bne loop
done: rts
END-CODE
CODE IG_ADOPT
  lda ITEM_EPOCH
  cmp IG_ITEM_EPOCH
  beq done
  sta IG_ITEM_EPOCH
  stx IG_TMP
  lda #0
  sta IG_SCAN_KIND
  ldx #63              \ slots are given from the highest down: in the order in which they were made
loop:
  .fast LISTED item-listed.fth lda IG_SPEED
  beq next
  lda OSOURCE,x
  cmp #255
  beq made
  bit IG_SCAN_KIND
  bmi made
  txa                    \ the first that has woken: before it, what the last step made
  pha
  jsr IG_RECONCILE_DIAMONDS
  pla
  tax
  lda #128
  ora IG_SCAN_KIND
  sta IG_SCAN_KIND
made: jsr IG_REGISTER_SLOT
next: dex
  bpl loop
  lda IG_SCAN_KIND
  lsr a
  bcc restored
  \ Trap allocations are from the highest free slot down; preserve firing order.
  ldx #63
arrows: lda OTYPE,x
  cmp #IT_ARROW
  bne previous
  lda OFL,x
  and #18
  bne previous
  lda OANIM,x
  cmp #1
  bne previous
  jsr IG_REGISTER_SLOT
  lda H_TIME
  sta OXF,x
  lda H_TIME+1
  sta OYF,x
previous: dex
  bpl arrows
restored:                \ the ghost touches a gem behind all steps, oEmeraldBig.gml: its diamond is the last of what the step made
  bit IG_SCAN_KIND
  bmi placed
  jsr IG_RECONCILE_DIAMONDS
placed:
  ldx IG_TMP
done: rts
END-CODE

\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod, not for sale. Terms in COPYING.txt.
\ The speed of a thing after a touch, in every level. Bank 124, called by IG-SPEEDS of item-wake.fth
DECIMAL
ITEM_VX CONSTANT VX_LO  ITEM_VX 1 + CONSTANT VX_HI
ITEM_VY CONSTANT VY_LO  ITEM_VY 1 + CONSTANT VY_HI
CODE SPEEDS_SCALE \ times A / Y; X = 0: across, 2: down
  sta ITEM_SIGN
  sty ITEM_DIVISOR
  lda ITEM_VX,x
  sta ITEM_VALUE
  lda ITEM_VX+1,x
  sta ITEM_VALUE+1
  lda #$92             \ OL_SCALE_CONTACT
  ldy #$F9
  jsr IG_FAR
  lda ITEM_VALUE
  sta ITEM_VX,x
  lda ITEM_VALUE+1
  sta ITEM_VX+1,x
  rts
END-CODE
CODE X_HALF
  ldx #0
  lda #1
  ldy #2
  jmp SPEEDS_SCALE
END-CODE
CODE X_SLOWS
  ldx #0
  lda #3
  ldy #10
  jmp SPEEDS_SCALE
END-CODE
CODE Y_HALF
  ldx #2
  lda #1
  ldy #2
  jmp SPEEDS_SCALE
END-CODE
CODE Y_FIFTHS
  ldx #2
  lda #4
  ldy #5
  jmp SPEEDS_SCALE
END-CODE
CODE SPEEDS_FALL \ gravity, 8 pixels a step at most
  lda ITEM_VY
  clc
  adc ITEM_GRAVITY
  sta ITEM_VY
  lda ITEM_VY+1
  adc ITEM_GRAVITY+1
  bmi fall
  cmp #8
  bcc fall
  lda #0
  sta ITEM_VY
  lda #8
fall: sta ITEM_VY+1
  rts
END-CODE
CODE TOUCH_SPEEDS
  txa
  pha
  ldx IG_SLOT
  .rep 2
  lda OVXL+I*64,x
  sta ITEM_VX+I
  lda OVYL+I*64,x
  sta ITEM_VY+I
  .end
  .fast TOUCH-SPEEDS speeds.fth jmp out   \ the rule: forth/stitch/speeds.fth
out: ldx IG_SLOT
  .rep 2
  lda ITEM_VX+I
  sta OVXL+I*64,x
  lda ITEM_VY+I
  sta OVYL+I*64,x
  .end
  pla
  tax
  rts
END-CODE
