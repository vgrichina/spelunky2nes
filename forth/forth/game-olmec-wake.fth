\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod, not for sale. Terms in COPYING.txt.
DECIMAL
CODE OL_ITEM_WAKE \ Y = first body record. Carry if its wake scan is handled.
  sty IG_Y0
  lda IG_LEVEL
  cmp #16
  beq room
miss: ldy IG_Y0
  clc
  rts
room: lda BL_ON
  bne miss
  lda H_BLOCKCOUNT
  cmp #29
  bcs miss
  sec
  sbc LOOSE
  cmp #16
  bne miss
  lda IG_SEEN+1
  beq bounds           \ The old scan marks all records as changed after a reset.
  cmp H_BLOCKCOUNT
  bne miss
  lda #0
  sta IG_Y0+1
  tya
  asl a
  asl a
  tax
changed: lda H_BLOCKS,x
  cmp IG_OLDX,y
  bne moved
  lda H_BLOCKS+2,x
  cmp IG_OLDY,y
  beq move_next
moved: inc IG_Y0+1
move_next: inx
  inx
  inx
  inx
  iny
  cpy H_BLOCKCOUNT
  bcc changed
  lda IG_Y0+1
  bne all_changed
  sec
  rts
all_changed:
  cmp #16
  bne miss              \ A partial change still uses each recorded origin.
bounds: lda IG_Y0
  asl a
  asl a
  tax
  sec
  lda H_BLOCKS,x
  sbc #16
  sta IG_X0
  lda H_BLOCKS+1,x
  sbc #0
  sta IG_X0+1
  sec
  lda H_BLOCKS+2,x
  sbc #16
  sta IG_X1
  lda H_BLOCKS+3,x
  sbc #0
  sta IG_X1+1
  ldy #0
rest: cpy IG_COUNT
  beq remember
  ldx IG_ORDER,y
  lda OFL,x
  and #4
  beq rest_next
  sec
  lda OXL,x
  sbc IG_X0
  cmp #96
  bcs rest_next
  lda OXL,x
  cmp IG_X0
  lda OXH,x
  sbc IG_X0+1
  bne rest_next
  sec
  lda OYL,x
  sbc IG_X1
  cmp #96
  bcs rest_next
  lda OYL,x
  cmp IG_X1
  lda OYH,x
  sbc IG_X1+1
  bne rest_next
  jmp miss              \ Removing a rest overlay must keep the original order.
rest_next: iny
  bne rest
remember: ldy IG_Y0
  tya
  asl a
  asl a
  tax
record: lda H_BLOCKS,x
  sta IG_OLDX,y
  lda H_BLOCKS+2,x
  sta IG_OLDY,y
  inx
  inx
  inx
  inx
  iny
  cpy H_BLOCKCOUNT
  bcc record
  lda #96              \ Union of the sixteen 48-by-48 padded rectangles.
  sta IG_COL
  sta IG_COL+1
  lda #2
  jsr IG_WAKING
  sec
  rts
END-CODE

CODE OL_CONTACT_NEAR ( -- ) \ Loose blocks that the ensuing IG-OUT and IG-LIFT can reach.
  txa
  pha
  lda #255
  sta DYN_NEAR_COUNT
  lda H_BLOCKCOUNT
  sec
  sbc LOOSE
  cmp #16
  bne done
  lda LOOSE
  asl a
  asl a
  tay
  beq empty
  sta IG_TMP
  .rep 2
  lda BOXSIZE+2*I
  cmp #17
  bcs done
  lda ITEM_OFFSET+I
  clc
  adc #16
  cmp #33
  bcs done
  .end
  ldx IG_SLOT
  lda OVXH,x
  clc
  adc #16
  cmp #32
  bcs done
  lda OVYH,x
  clc
  adc #16
  cmp #32
  bcs done
  .rep 2
  lda BOX+2*I
  sec
  sbc #48
  sta DYN_MIN+2*I
  lda BOX+2*I+1
  sbc #0
  sta DYN_MIN+2*I+1
  .end
empty: lda #0
  sta DYN_NEAR_COUNT
  cpy #0
  beq done
  ldx #0
block:
  \ Each axis can move at most 16 pixels plus the lift and its probe.
  \ A 48-pixel margin covers both the box and its reference point.
  .rep 2
  lda H_BLOCKS+2*I,x
  sec
  sbc DYN_MIN+2*I
  tay
  lda H_BLOCKS+2*I+1,x
  sbc DYN_MIN+2*I+1
  bne next
  cpy #96
  bcs next
  .end
  ldy DYN_NEAR_COUNT
  cpy #8
  bcs overflow
  txa
  sta DYN_NEAR_LIST,y
  inc DYN_NEAR_COUNT
next: txa
  clc
  adc #4
  tax
  cpx IG_TMP
  bcc block
  bcs done
overflow: lda #255
  sta DYN_NEAR_COUNT
done: pla
  tax
  rts
END-CODE

CODE OL_ITEM_SPEEDS \ Item velocities after contact with a solid in Olmec's room.
  txa
  pha
  ldx IG_SLOT
  .rep 2
  lda OVXL+I*64,x
  sta ITEM_VX+I
  lda OVYL+I*64,x
  sta ITEM_VY+I
  .end
  lda IG_CONTACT
  and #4
  beq down
  jsr ITEM_NEGATE_X
  lda #1
  ldy #2
  jsr scale_x
down: lda IG_CONTACT
  lsr a
  bcs ceiling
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
ceiling: lda IG_CONTACT
  and #2
  beq floor
  lda ITEM_VY+1
  bpl floor
  jsr ITEM_NEGATE_Y
  lda #4
  ldy #5
  jsr scale_y
floor: lda IG_CONTACT
  lsr a
  bcc save
  ldy ITEM_VY+1
  bmi stop_y
  dey
  bmi stop_y
  bne bounce
  lda ITEM_VY
  beq stop_y
bounce: lda ITEM_BOUNCE_RATIO
  beq stop_y
  jsr ITEM_NEGATE_Y
  lda #1
  ldy #2
  jsr scale_y
  jmp friction
stop_y: lda #0
  sta ITEM_VY
  sta ITEM_VY+1
friction: lda ITEM_VX+1
  beq right
  cmp #$FF
  beq left
  cmp #$80
  bne scale
  lda ITEM_VX
  beq stop_x
  bne scale
left: lda ITEM_VX
  cmp #231
  bcs stop_x
  bcc scale
right: lda ITEM_VX
  cmp #26
  bcs scale
stop_x: lda #0
  sta ITEM_VX
  sta ITEM_VX+1
  beq save
scale: lda #3
  ldy #10
  jsr scale_x
save: ldx IG_SLOT
  .rep 2
  lda ITEM_VX+I
  sta OVXL+I*64,x
  lda ITEM_VY+I
  sta OVYL+I*64,x
  .end
  pla
  tax
  rts
scale_x: ldx #0
  beq scale_axis
scale_y: ldx #2
scale_axis: sta ITEM_SIGN
  sty ITEM_DIVISOR
  lda ITEM_VX,x
  sta ITEM_VALUE
  lda ITEM_VX+1,x
  sta ITEM_VALUE+1
  lda #$92
  ldy #$F9
  jsr IG_FAR
  lda ITEM_VALUE
  sta ITEM_VX,x
  lda ITEM_VALUE+1
  sta ITEM_VX+1,x
  rts
END-CODE
