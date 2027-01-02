\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ item-wake.fth: bank 26, doors at its end (forth/item-game.sh): IG_LOOK $DFFD, IG_SUNK $DFFA.
\ --- what a change of the map wakes ---
DECIMAL
IG_DISTANCE CONSTANT IG_WAKE_AT
IG_DISTANCE 1 + CONSTANT IG_WAKE_HIGH
IG_SPEED CONSTANT IG_WAKE_NEAR
IG_SPEED 1 + CONSTANT IG_WAKE_BOUND
CODE IG_WAKING \ A selects one column (bit 0), possibly solid (bit 1), or all slots (bit 7).
  sta IG_R+1
  .fast WAKE-CHANGED-ITEMS r3-items-wake.fth rts
END-CODE
CODE IG-NEAR ( -- ) \ the same at IG_X0, IG_X1
  txa
  pha
  lda #48
  sta IG_COL
  sta IG_COL+1
  lda #0
  jsr IG_WAKING
  pla
  tax
  rts
END-CODE
CODE IG-WAKE-ITEMS ( flags -- )
  ldy 0,x
  inx
  inx
  txa
  pha
  tya
  jsr IG_WAKING
  pla
  tax
  rts
END-CODE
LIST: IG-WAKE-ALL-CELLS
  130 IG-WAKE-ITEMS 0 IG_SEEN 1+ C! ;
LIST: IG-CHANGED-EXTENTS ( col row -- )
  OVER IG_Y0 C@ MIN IG_Y0 C!
  OVER IG_Y0 1+ C@ MAX IG_Y0 1+ C!
  DUP IG_Y1 C@ MIN IG_Y1 C!
  DUP IG_Y1 1+ C@ MAX IG_Y1 1+ C!
  IG_ROW C@ IF 2DROP EXIT THEN
  SWAP 16 * 8 + SWAP 16 * 8 + IG-POINT 2 * IG_ROW C! ;
LIST: IG-SCAN-CHANGED-CELLS
  IG_SEEN C@ BEGIN DUP QTAIL C@ = 0= WHILE
    DUP QUEUE + C@ DUP 128 AND IF
      127 AND OVER QUEUE + 1+ C@ IG-CHANGED-EXTENTS
    ELSE DROP THEN
    2 + 63 AND
  REPEAT DROP ;
LIST: IG-WAKE-CELL-BOUNDS
  IG_Y0 C@ 128 AND IF EXIT THEN
  IG_Y0 1+ C@ IG_Y0 C@ - IG_Y1 1+ C@ IG_Y1 C@ -
  2DUP 13 U< SWAP 13 U< AND 0= IF 2DROP IG-WAKE-ALL-CELLS EXIT THEN
  16 * 48 + IG_COL 1+ C!
  DUP 16 * 48 + IG_COL C!
  IG_Y0 C@ 16 * 16 - IG_X0 ! IG_Y1 C@ 16 * 16 - IG_X1 !
  0= 1 AND IG_ROW C@ OR IG-WAKE-ITEMS ;
LIST: IG_LOOK_CELLS
  QCOUNT C@ 26 U< 0= H_BLOCKCOUNT C@ IG_SEEN 1+ C@ U< OR IF
    IG-WAKE-ALL-CELLS EXIT
  THEN
  IG_DIRTY C@ 2 AND 2 * IG_ROW C!
  255 IG_Y0 ! 255 IG_Y1 !
  IG-SCAN-CHANGED-CELLS IG-WAKE-CELL-BOUNDS ;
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

CODE IG_LOOK \ Consume changes to terrain, then changes to moving solids.
  stx IG_TMP
  jsr IG_LOOK_CELLS
blocks: lda #48
  sta IG_COL
  sta IG_COL+1
  ldy #0
block: cpy H_BLOCKCOUNT
  bcs over
  cpy #28
  bcs over
  cpy LOOSE
  bne individual
  jsr OL_ITEM_WAKE
  bcc individual
  jmp over
individual: tya
  asl a
  asl a
  tax
  cpy IG_SEEN+1
  bcs moved
  lda H_BLOCKS,x
  cmp IG_OLDX,y
  bne moved
  lda H_BLOCKS+2,x
  cmp IG_OLDY,y
  beq same
moved: lda H_BLOCKS,x
  sta IG_OLDX,y
  sec
  sbc #16
  sta IG_X0
  lda H_BLOCKS+1,x
  sbc #0
  sta IG_X0+1
  lda H_BLOCKS+2,x
  sta IG_OLDY,y
  sec
  sbc #16
  sta IG_X1
  lda H_BLOCKS+3,x
  sbc #0
  sta IG_X1+1
  tya                    \ the last four are the boulder, if there is one: 0 and 12 to the right, 0 and 16 down, the upper left one last.
  clc                    \ They move together: one look for all, 60 wide and 64 high, is the same as four
  adc BL_ON
  cmp H_BLOCKCOUNT
  bcc alone
  tya
  adc #0
  cmp H_BLOCKCOUNT
  bne same
  lda #60
  sta IG_COL
  lda #64
  sta IG_COL+1
alone: tya
  pha
  lda #2
  jsr IG_WAKING
  pla
  tay
same: iny
  bne block
over: lda QTAIL
  sta IG_SEEN
  lda H_BLOCKCOUNT
  sta IG_SEEN+1
  lda GRID_EPOCH
  sta IG_GRID_EPOCH
  lda GRID_EPOCH+1
  sta IG_GRID_EPOCH+1
  lda #0
  sta IG_DIRTY
  ldx IG_TMP
  rts
END-CODE
\ --- a thing partly in something solid: let go while he ducks, or a push block has come into it. moveItem of reference/world.js ---
\ BOX, BOXSIZE: its rectangle, at most 16 x 16. IG_Y0, IG_Y1: its last column and row of points. IG_X0, + 1: the first and last cells across, IG_X1, + 1: down.
\ An axis is 0 for x and 2 for y, a direction 0 for forth and 1 for back.
