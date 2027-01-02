\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod, not for sale. Terms in COPYING.txt.
DECIMAL
BOXSIZE 2 + CONSTANT OL_BOX_HEIGHT
ITEM_OFFSET 1 + CONSTANT OL_ITEM_Y_OFFSET
BOX 2 + CONSTANT OL_BOX_Y
DYN_MIN 2 + CONSTANT OL_NEAR_MIN_Y
DYN_MAX 1 + CONSTANT DYN_MAX_HI
DYN_MAX 2 + CONSTANT OL_NEAR_MATCH
H_BLOCKS 1 + CONSTANT OL_BLOCK_X_HI
H_BLOCKS 2 + CONSTANT OL_BLOCK_Y_LO
H_BLOCKS 3 + CONSTANT OL_BLOCK_Y_HI
IG_Y0 1 + CONSTANT OL_WAKE_CHANGED
IG_SEEN 1 + CONSTANT OL_WAKE_SEEN
IG_COL 1 + CONSTANT OL_WAKE_HEIGHT
DYN_LEFT CONSTANT OL_WAKE_HANDLED
CODE OL_ITEM_WAKE
  sty IG_Y0
  jsr wake_around_body
  lda OL_WAKE_HANDLED
  lsr a
  bcs awake
  ldy IG_Y0
awake: rts
wake_around_body:
  .fast WAKE-AROUND-OLMEC r3-olmec-wake.fth rts
wake_rest_slot:
  tax
  rts
wake_bounds:
  ldx DYN_RECORD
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
  rts
END-CODE
CODE OL_CONTACT_NEAR ( -- )
  txa
  pha
  jsr near_loose_blocks
  pla
  tax
  rts
near_loose_blocks:
  .fast NEAR-LOOSE-BLOCKS r3-olmec-contact.fth rts
select_contact_item:
  ldx IG_SLOT
  rts
END-CODE
