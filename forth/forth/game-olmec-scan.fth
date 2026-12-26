\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod, not for sale. Terms in COPYING.txt.
\ The item broad phase has already cleared its list and computed inclusive bounds.
\ Above the first body record, only loose blocks can have origins in those bounds.
CODE OL_ITEM_SCAN
  lda IG_LEVEL
  cmp #16
  bne ordinary
  lda H_BLOCKCOUNT
  sec
  sbc LOOSE
  cmp #16
  bne ordinary
  lda LOOSE
  asl a
  asl a
  tax
  lda DYN_MAX+2
  cmp H_BLOCKS+2,x
  lda DYN_MAX+3
  sbc H_BLOCKS+3,x
  bcs ordinary
  cpx #0
  beq clear
block:
  .rep 4
  dex
  .end
  lda H_BLOCKS+2,x
  cmp DYN_MIN+2
  lda H_BLOCKS+3,x
  sbc DYN_MIN+3
  bcc next
  lda DYN_MAX+2
  cmp H_BLOCKS+2,x
  lda DYN_MAX+3
  sbc H_BLOCKS+3,x
  bcs ordinary
next: cpx #0
  bne block
clear: lda #0
  rts
ordinary: lda #1
  jmp DYN_SCAN_BOUNDED
END-CODE
