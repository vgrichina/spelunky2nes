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
  tya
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
CODE IG_SPAN \ X = axis: BOX has changed. X stays
  lda BOXSIZE,x
  sec
  sbc #1
  clc
  adc BOX,x
  sta IG_Y0,x
  lda BOX+1,x
  adc #0
  sta IG_Y0+1,x
  tay
  lda IG_Y0,x
  jsr PIXEL_CELL
  sta IG_X0+1,x
  lda BOX,x
  ldy BOX+1,x
  jsr PIXEL_CELL
  sta IG_X0,x
  rts
END-CODE
CODE IG_BLOCK_OVER \ X = block * 4 + axis, Y = axis: carry clear if they overlap on that axis. X and Y stay
  lda IG_Y0,y
  sec
  sbc H_BLOCKS,x
  sta IG_TMP+1
  lda IG_Y0+1,y
  sbc H_BLOCKS+1,x
  bne no
  lda IG_TMP+1           \ carry is set
  sbc BOXSIZE,y
  bcc over
  cmp #15
over: rts
no: sec
  rts
END-CODE
CODE IG_WAY \ X = axis, A = direction, IG_J = pixels: A = how many of them until something solid is right before it
  stx IG_ROW+1
  sta IG_ROW
  cmp #0
  bne back
  lda IG_Y0,x
  clc
  adc #1
  sta IG_COL
  lda IG_Y0+1,x
  adc #0
  sta IG_COL+1
  lda IG_COL             \ 16 less its place in the cell
  and #15
  eor #15
  jmp room
back: lda BOX,x
  sec
  sbc #1
  sta IG_COL
  lda BOX+1,x
  sbc #0
  sta IG_COL+1
  lda IG_COL
  and #15
room: clc
  adc #1
  sta IG_TMP+1
  lda #0
  sta IG_R
  lda IG_COL
  ldy IG_COL+1
  jsr PIXEL_CELL
  sta IG_TMP
look: lda IG_ROW+1
  bne down
  lda IG_TMP
  ldy IG_X1
  jsr SOLID_AT
  bne stop
  ldy IG_X1+1
  cpy IG_X1
  beq free
  lda IG_TMP
  jsr SOLID_AT
  bne stop
  beq free
down: lda IG_X0
  ldy IG_TMP
  jsr SOLID_AT
  bne stop
  lda IG_X0+1
  cmp IG_X0
  beq free
  ldy IG_TMP
  jsr SOLID_AT
  bne stop
free: lda IG_R
  clc
  adc IG_TMP+1
  cmp IG_J
  bcs full
  sta IG_R
  lda #16
  sta IG_TMP+1
  lda IG_ROW
  bne less
  inc IG_TMP
  jmp look
less: dec IG_TMP
  jmp look
full: lda IG_J
  sta IG_R
stop: lda IG_R
  beq out
  lda H_BLOCKCOUNT
  beq out
  sta IG_TMP
  ldx IG_ROW+1
block: lda IG_COL        \ the next line less the first of the block
  sec
  sbc H_BLOCKS,x
  sta IG_TMP+1
  lda IG_COL+1
  sbc H_BLOCKS+1,x
  bne far
  lda IG_TMP+1
  cmp #16
  bcc touch
  ldy IG_ROW
  beq next               \ behind
  sbc #15
  bne near             \ always
touch: lda #0
  beq near
far: cmp #255
  bne next
  ldy IG_ROW
  bne next
  lda IG_TMP+1
  beq next
  eor #255
  clc
  adc #1
near: cmp IG_R
  bcs next
  sta IG_TMP+1
  pha
  txa
  eor #2
  tax
  lda IG_ROW+1
  eor #2
  tay
  jsr IG_BLOCK_OVER
  pla
  bcs apart
  sta IG_R
  beq out                \ Nothing can shorten a blocked probe.
apart: txa
  eor #2
  tax
next: inx
  inx
  inx
  inx
  dec IG_TMP
  bne block
out: lda IG_R
  rts
END-CODE
CODE IG_SHIFT \ A = pixels to go on the axis and in the direction of IG_WAY
  ldy #0
  ldx IG_ROW
  beq plus
  eor #255
  clc
  adc #1
  beq plus
  dey
plus: sta IG_R
  sty IG_R+1
  inc IG_BLOCK_AT+1
  ldx IG_ROW+1
  clc
  adc BOX,x
  sta BOX,x
  tya
  adc BOX+1,x
  sta BOX+1,x
  txa                  \ each y field is its x field + 128
  beq across
  lda #128
across: ora IG_SLOT
  tax
  lda OXL,x
  clc
  adc IG_R
  sta OXL,x
  lda OXH,x
  adc IG_R+1
  sta OXH,x
  ldx IG_ROW+1
  jmp IG_SPAN
END-CODE
CODE IG_INSIDE \ A not 0: a part of it is in something solid. It is at most 16 x 16: its corners tell
  lda IG_X0
  ldy IG_X1
  jsr SOLID_AT
  bne yes
  lda IG_X0+1
  cmp IG_X0
  beq low
  ldy IG_X1
  jsr SOLID_AT
  bne yes
low: ldy IG_X1+1
  cpy IG_X1
  beq blocks
  lda IG_X0
  jsr SOLID_AT
  bne yes
  lda IG_X0+1
  cmp IG_X0
  beq blocks
  ldy IG_X1+1
  jsr SOLID_AT
  bne yes
blocks: lda H_BLOCKCOUNT
  beq no
  sta IG_TMP
  ldx #0
block: ldy #0
  jsr IG_BLOCK_OVER
  bcs next
  inx
  inx
  ldy #2
  jsr IG_BLOCK_OVER
  dex
  dex
  bcc yes
next: inx
  inx
  inx
  inx
  dec IG_TMP
  bne block
no: lda #0
  rts
yes: lda #1
  rts
END-CODE
CODE IG_MIDDLE \ A not 0: its own point is in something solid
  ldx IG_SLOT
  lda OXL,x
  ldy OXH,x
  jsr PIXEL_CELL
  sta IG_R
  lda OYL,x
  ldy OYH,x
  jsr PIXEL_CELL
  tay
  lda IG_R
  jsr SOLID_AT
  bne yes
  lda H_BLOCKCOUNT
  beq no
  sta IG_TMP
  ldy #0
block: lda OXL,x
  sec
  sbc H_BLOCKS,y
  cmp #16
  bcs next
  lda OYL,x
  sec
  sbc H_BLOCKS+2,y
  cmp #16
  bcs next
  lda OXL,x
  cmp H_BLOCKS,y
  lda OXH,x
  sbc H_BLOCKS+1,y
  bne next
  lda OYL,x
  cmp H_BLOCKS+2,y
  lda OYH,x
  sbc H_BLOCKS+3,y
  beq yes
next: iny
  iny
  iny
  iny
  dec IG_TMP
  bne block
no: lda #0
  rts
yes: lda #1
  rts
END-CODE
CODE IG-WITHIN? ( -- f ) \ of the thing in IG_SLOT. No: it is free, IG_CONTACT = 255
  txa
  pha
  ldx IG_SLOT
  jsr ITEM_BOX
  lda H_BLOCKCOUNT       \ mostly it is in one cell, and free
  bne whole
  lda BOX
  and #15
  clc
  adc BOXSIZE
  cmp #17
  bcs whole
  lda BOX+2
  and #15
  adc BOXSIZE+2
  cmp #17
  bcs whole
  lda BOX+2
  ldy BOX+3
  jsr PIXEL_CELL
  sta IG_R
  lda BOX
  ldy BOX+1
  jsr PIXEL_CELL
  ldy IG_R
  jsr SOLID_AT
  tay
  beq is_free
whole: ldx #0
  jsr IG_SPAN
  ldx #2
  jsr IG_SPAN
  jsr IG_INSIDE
  tay
  bne push
is_free: sta IG_CONTACT+1
  ldx IG_SLOT
  lda OSTATUS,x
  and #205              \ clear the solid recheck, including the mark for its centre
  sta OSTATUS,x
  lda #255
  sta IG_CONTACT
push: pla
  tax
  dex
  dex
  tya
  sta 0,x
  sta 1,x
  rts
END-CODE
IG_CONTACT 1 + CONSTANT IG_SIDES
CODE OUT_HARD
  lda #1
  rts
END-CODE
CODE OUT_EASY
  lda #0
  rts
END-CODE
CODE OUT_FALLS
  clc
  lda OVYL,x
  adc ITEM_GRAVITY
  sta OVYL,x
  lda OVYH,x
  adc ITEM_GRAVITY+1
  sta OVYH,x
  rts
END-CODE
CODE OUT_ENDS \ X = the thing -> A = 1: it has hit something in its way
  .fast OUT-ENDS out.fth rts   \ the rule: forth/stitch/out.fth
END-CODE
CODE IG-PROBE-AXIS ( direction axis -- available )
  txa
  pha
  ldy 0,x
  lda 2,x
  sty IG_ROW+1
  ldx IG_ROW+1
  jsr IG_WAY
  tay
  pla
  tax
  inx
  inx
  sty 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE IG-SHIFT-PROBED ( available -- )
  ldy 0,x
  inx
  inx
  txa
  pha
  tya
  jsr IG_SHIFT
  pla
  tax
  rts
END-CODE
CODE IG-OUT-NEEDS-BOUNCE? ( -- f )
  txa
  pha
  ldx IG_SLOT
  jsr OUT_ENDS
  tay
  pla
  tax
  dex
  dex
  sty 0,x
  lda #0
  sta 1,x
  rts
END-CODE
LIST: IG-TRAVEL-DELTA ( byte -- magnitude direction )
  DUP 128 AND IF 256 SWAP - 1 ELSE 0 THEN ;
LIST: IG-X-TRAVEL ( delta -- )
  IG-TRAVEL-DELTA SWAP IG_J C!
  0 IG-PROBE-AXIS DUP IF IG-SHIFT-PROBED ELSE DROP THEN ;
LIST: IG-Y-TRAVEL ( delta -- )
  IG-TRAVEL-DELTA SWAP 1+ IG_J C!
  2 IG-PROBE-AXIS
  DUP IG_J C@ U< IF
    IG_ROW C@ 1+ IG_CONTACT C!
    DUP IF IG-SHIFT-PROBED ELSE DROP THEN
  ELSE 1- IG-SHIFT-PROBED THEN
  1 IG_J C!
  1 IG_ROW C@ - 2 IG-PROBE-AXIS 0= IF
    IG_ROW C@ 1+ IG_CONTACT C@ OR IG_CONTACT C!
  THEN ;
LIST: IG-Y-SUPPORT
  1 IG_J C!
  0 2 IG-PROBE-AXIS 0= IF 1 IG_CONTACT C! THEN
  1 2 IG-PROBE-AXIS 0= IF IG_CONTACT C@ 2 OR IG_CONTACT C! THEN ;
LIST: IG-OUT ( pixels-x pixels-y -- f )
  0 IG_CONTACT ! 0 IG_BLOCK_AT 1+ C!
  SWAP 255 AND DUP IF IG-X-TRAVEL ELSE DROP THEN
  255 AND DUP IF IG-Y-TRAVEL ELSE DROP IG-Y-SUPPORT THEN
  1 0 IG-PROBE-AXIS 0= IF 1 IG_CONTACT 1+ C! THEN
  0 0 IG-PROBE-AXIS 0= IF IG_CONTACT 1+ C@ 2 OR IG_CONTACT 1+ C! THEN
  IG-OUT-NEEDS-BOUNCE? ;
CODE IG-LIFT ( -- ) \ oItem.gml: out of it, a pixel a step. Or nothing moves it: it may rest
  txa
  pha
  lda IG_BLOCK_AT+1
  beq within
  jsr IG_INSIDE
  beq done
within: jsr IG_MIDDLE
  beq out
  ldx IG_SLOT
  lda OVXL,x
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  ora OEXTRA,x
  bne done
  lda OSTATUS,x
  and #237
  ora #32               \ its centre is in solid; keep the slow check after a wake
  sta OSTATUS,x
done: lda #0
  sta IG_CONTACT+1
  pla
  tax
  rts
out: ldx IG_SLOT        \ its centre is out: no rest before all of it is
  lda OSTATUS,x
  and #223
  ora #2
  sta OSTATUS,x
  lda #1
  sta IG_J
  lda IG_CONTACT
  lsr a
  bcc side
  ldx IG_SLOT
  ldy OVYH,x
  beq still
  iny
  bne side
  lda OVYL,x
  beq side
still: lda IG_Y1         \ is its lowest line in it?
  bne low
  dec IG_Y1+1
low: dec IG_Y1
  ldx #2
  lda #0
  jsr IG_WAY
  tay
  inc IG_Y1
  bne back
  inc IG_Y1+1
back: cpy #0
  bne side
  inc IG_ROW
  lda #1
  jsr IG_SHIFT
side: lda IG_CONTACT+1
  beq top
  cmp #3
  beq top
  lsr a                  \ 1: 0, carry. 2: 1
  sta IG_ROW
  lda #0
  sta IG_ROW+1
  lda #1
  jsr IG_SHIFT
top: ldx IG_SLOT
  lda OVYH,x
  bmi done
  ldx #2
  lda #1
  jsr IG_WAY
  bne done
  dec IG_ROW
  lda #1
  jsr IG_SHIFT
  jmp done
END-CODE
CODE IG-VXY ( -- vx vy )
  .rep 4
  dex
  .end
  ldy IG_SLOT
  lda OVXL,y
  sta 2,x
  lda OVXH,y
  sta 3,x
  lda OVYL,y
  sta 0,x
  lda OVYH,y
  sta 1,x
  rts
END-CODE
: IG-SPEEDS ( -- ) \ after a touch, as ITEM_MOTION
  IG_SLOT @ IG-VX@ IG_CONTACT @ 4 AND IF NEGATE 1 2 ITEM-SCALE THEN
  IG_SLOT @ IG-VY@ IG_CONTACT @ 1 AND 0= IF ITEM_GRAVITY @ + 2048 MIN THEN
  DUP 0< IG_CONTACT @ 2 AND AND IF NEGATE 4 5 ITEM-SCALE THEN
  IG_CONTACT @ 1 AND IF
    DUP 256 > ITEM_BOUNCE_RATIO C@ AND IF NEGATE 1 2 ITEM-SCALE ELSE DROP 0 THEN
    SWAP DUP IG-ABS 26 < IF DROP 0 ELSE 3 10 ITEM-SCALE THEN SWAP
  THEN
  IG_SLOT @ IG-VY! IG_SLOT @ IG-VX! ;
: IG_SUNK ( -- ) \ IG_CONTACT = 255: it is free, or else what it touches after its step
  IG-WITHIN? IF
    IG-VXY DUP IF IG_PIXELS THEN SWAP DUP IF IG_PIXELS THEN SWAP
    IG-OUT IF IG-SPEEDS THEN IG-LIFT THEN ;

\ --- bullet contact at $DFE2, called from item-arms.fth ---
HEX
7EE0 CONSTANT BF_FLAGS  \ HFLAGS2: bit 5 a ship
CODE BF_KIND \ A = kind of the cell in column IG_R, row IG_ROW
  lda IG_R
  ldy IG_ROW
  jsr CELL_PTR
  lda #0
  bcc out
  tay
  lda (PTR),y
out: rts
END-CODE
CODE BF_NEXT \ columns IG_COL, IG_COL+1, then the same in row IG_ROW+1
  lda IG_R
  cmp IG_COL+1
  beq row
  lda IG_COL+1
  bcc on
  bcs on
row: lda IG_ROW
  cmp IG_ROW+1
  clc
  beq out
  lda IG_ROW+1
  sta IG_ROW
  lda IG_COL
on: sta IG_R
  sec
out: rts
END-CODE
CODE BULLET_FIRST \ carry set if the 2x2 endpoint of bullet IG_BEST touches an early brick
  txa
  pha
  ldx IG_TMP            \ ARMS-FLYING saved the data stack before its scan
  lda #0
  sta IG_COL
  ldy IG_BEST
  jsr axis
  lda #2
  sta IG_COL
  lda IG_BEST
  ora #$80
  tay
  jsr axis
  lda IG_X0
  ldy IG_X0+1
  jsr cells
  sta IG_COL
  sty IG_COL+1
  lda IG_X1
  ldy IG_X1+1
  jsr cells
  sta IG_ROW
  sty IG_ROW+1
  lda IG_COL
  sta IG_R
  .fast BULLET-MEETS item-bullet.fth lsr IG_X0+1
  pla
  tax
  rts
cells: pha              \ inclusive first and last cell of [centre - 1, centre]
  jsr PIXEL_CELL
  tay
  pla
  and #$F
  bne one
  tya
  sec
  sbc #1
  rts
one: tya
  rts
axis: sty IG_ROW        \ Y = slot for x, slot + $80 for y
  dex
  dex
  lda OVXL,y
  sta 0,x
  lda OVXH,y
  sta 1,x
  jsr IG_PIXELS
  ldy IG_ROW
  clc
  lda 0,x
  adc OXL,y
  pha
  lda 1,x
  adc OXH,y
  ldx IG_COL
  sta IG_X0+1,x
  pla
  sta IG_X0,x
  ldx IG_TMP
  rts
END-CODE
DECIMAL
