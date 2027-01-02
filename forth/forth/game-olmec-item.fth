\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod, not for sale. Terms in COPYING.txt.
DECIMAL
CODE OL_ITEM_BODY \ Y = first record on carry. IG_TMP keeps the normal block count.
  lda H_BLOCKCOUNT
  sec
  sbc LOOSE
  cmp #16
  bne ordinary
  lda LOOSE
  sta IG_TMP
  asl a
  asl a
  tay
  sec
  rts
ordinary: clc
  rts
END-CODE
BOX2 CONSTANT OL_ITEM_ORIGIN_X
BOX2 2 + CONSTANT OL_ITEM_ORIGIN_Y
BOX2 4 + CONSTANT OL_ITEM_DELTA
OL_ITEM_DELTA 1 + CONSTANT OL_ITEM_DELTA_HI
OL_ITEM_DELTA 2 + CONSTANT OL_ITEM_DISTANCE
OL_ITEM_DELTA 3 + CONSTANT OL_ITEM_MATCH
IG_Y0 2 + CONSTANT OL_ITEM_LAST_Y
IG_TMP 1 + CONSTANT OL_ITEM_REACH
IG_ROW CONSTANT IG_BACK
IG_ROW 1 + CONSTANT IG_AXIS
CODE read_item_body
  jsr OL_ITEM_BODY
  bcc done
  sty IG_TMP+1
  .rep 4
  lda H_BLOCKS+I,y
  sta OL_ITEM_ORIGIN_X+I
  .end
done: rts
END-CODE
FAST-WORDS r3-olmec-item-box.fth
CODE OL_ITEM_WAY
  .fast STOP-AT-BODY r3-olmec-item-overlap.fth ldx IG_AXIS
  rts
END-CODE
CODE OL_ITEM_INSIDE
  .fast ITEM-OVERLAPS-BODY r3-olmec-item-overlap.fth lda OL_ITEM_MATCH
  lsr a
  rts
END-CODE
CODE OL_ITEM_POINT
  .fast POINT-INSIDE-BODY r3-olmec-item-overlap.fth lda OL_ITEM_MATCH
  lsr a
  rts
END-CODE
CODE OL_ENCLOSED ( -- f )
  txa
  pha
  jsr check_enclosure
  pla
  tax
  dex
  dex
  lda OL_ITEM_MATCH
  sta 0,x
  lda #0
  sta 1,x
  rts
check_enclosure:
  .fast ENCLOSED-ITEM r3-olmec-item-box.fth rts
load_item_box:
  ldx IG_SLOT
  jmp ITEM_BOX
END-CODE
CODE OL_ENCLOSED_DONE ( -- )
  txa
  pha
  jsr finish_enclosure
  pla
  tax
  rts
finish_enclosure:
  .fast FINISH-ENCLOSED r3-olmec-item-box.fth rts
load_item_slot:
  ldx IG_SLOT
  rts
END-CODE
