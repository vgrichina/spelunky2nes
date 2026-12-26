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
