\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod, not for sale. Terms in COPYING.txt.
\ Compute the inclusive vertical origin bounds first. When neither the body nor
\ loose blocks can be in that strip, there is no need for the horizontal bounds.
HEX
71F4 CONSTANT OL_SCAN_LO
71F5 CONSTANT OL_SCAN_HI
71F6 CONSTANT OL_SCAN_PAGE
7FCE CONSTANT OL_SCAN_EPOCH
7FD0 CONSTANT OL_SCAN_LOOSE
DECIMAL
CODE OL_ITEM_SCAN
  ldx #2
  ldy #1
  jsr axis_bounds
  lda H_BLOCKCOUNT
  sec
  sbc LOOSE
  cmp #16
  bne ordinary
  lda SOLIDS_COUNT
  cmp H_BLOCKCOUNT
  bne ordinary
  lda LOOSE
  asl a
  asl a
  tax
  lda DYN_MAX+2
  cmp H_BLOCKS+2,x
  lda DYN_MAX+3
  sbc H_BLOCKS+3,x
  bcc loose
  lda H_BLOCKS+2,x
  clc
  adc #48
  sta TEMP
  lda H_BLOCKS+3,x
  adc #0
  tay
  lda TEMP
  cmp DYN_MIN+2
  tya
  sbc DYN_MIN+3
  bcc loose
ordinary: jsr prepare
  jmp DYN_SCAN_BOUNDED
loose: cpx #0
  bne bounds
  jmp clear
bounds: ldy DYN_MIN+3
  cpy DYN_MAX+3
  bne loose_only
  \ Round out the vertical strip so neighbouring items share an empty result.
  lda DYN_MIN+2
  and #$F0
  sta DYN_LEFT
  lda DYN_MAX+2
  ora #15
  sta DYN_RECORD
  cpy OL_SCAN_PAGE
  bne block
  cmp OL_SCAN_HI
  bne block
  lda DYN_LEFT
  cmp OL_SCAN_LO
  bne block
  lda LOOSE
  cmp OL_SCAN_LOOSE
  bne block
  lda GRID_EPOCH
  cmp OL_SCAN_EPOCH
  bne block
  lda GRID_EPOCH+1
  cmp OL_SCAN_EPOCH+1
  beq clear
block:
  .rep 4
  dex
  .end
  tya
  cmp H_BLOCKS+3,x
  bne next
  lda H_BLOCKS+2,x
  cmp DYN_LEFT
  bcc next
  cmp DYN_RECORD
  bcc loose_only
  beq loose_only
next: cpx #0
  bne block
  sty OL_SCAN_PAGE
  lda DYN_LEFT
  sta OL_SCAN_LO
  lda DYN_RECORD
  sta OL_SCAN_HI
  lda LOOSE
  sta OL_SCAN_LOOSE
  lda GRID_EPOCH
  sta OL_SCAN_EPOCH
  lda GRID_EPOCH+1
  sta OL_SCAN_EPOCH+1
clear: lda #0
  sta DYN_NEAR_COUNT
  rts
\ This strip excludes the body, whose 16 records follow the loose prefix.
loose_only: jsr prepare
  lda LOOSE
  sta DYN_LEFT
  ldx #0
  jmp DYN_SCAN_RANGE
prepare: ldx #0
  ldy #0
  jsr axis_bounds
  jmp DYN_CLEAR_NEAR
\ The per-axis arithmetic of DYN_BOUNDS, including its clamp at the top.
axis_bounds: lda DYN_DX,y
  bmi negative
  lda #0
negative: sec
  sbc #16                \ minimum offset is always in -144..-16
  clc
  adc BOX,x
  sta DYN_MIN,x
  lda BOX+1,x
  adc #$FF
  bpl min_ready
  lda #0
  sta DYN_MIN,x
min_ready: sta DYN_MIN+1,x
  lda DYN_DX,y
  bpl positive
  lda #0
positive: clc
  adc BOXSIZE,x
  sta TEMP
  lda BOX+1,x
  adc #0
  sta DYN_MAX+1,x
  lda TEMP
  clc
  adc BOX,x
  sta DYN_MAX,x
  bcc bounds_done
  inc DYN_MAX+1,x
bounds_done: rts
END-CODE
