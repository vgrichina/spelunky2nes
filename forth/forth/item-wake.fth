\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ item-wake.fth: bank 26, doors at its end (forth/item-game.sh): IG_LOOK $DFFD, IG_SUNK $DFFA.
\ --- what a change of the map wakes ---
DECIMAL
CODE IG_WAKING \ the things whose middle is in the box IG_X0, IG_X1, IG_COL wide, IG_COL + 1 high look again what holds them: 16 more than what changed on each side. A: 2 if they may be in it now, bit 7: all things, bit 0: one column of cells, 48 wide: only things above or in it, not beside it
  sta IG_R+1
  ldy #0
loop: cpy IG_COUNT
  bcs done
  ldx IG_ORDER,y
  lda IG_R+1
  bmi wake
  lda OXL,x              \ most are out by the low byte alone
  sec
  sbc IG_X0
  cmp IG_COL
  bcs next
  sta IG_R
  lda OXL,x
  cmp IG_X0
  lda OXH,x
  sbc IG_X0+1
  bne next
  lda IG_R+1
  lsr a
  bcc rows
  lda IG_R
  asl a             \ twice the way from 16 left of the block, at most 94 for a thing in it: 16 - w/2 < way < 32 + w/2
  bcs next
  sta IG_R
  lda #32
  sec
  sbc OWIDTH,x
  cmp IG_R
  bcs next
  lda #64
  adc OWIDTH,x
  cmp IG_R
  bcc next
  beq next
rows: lda OYL,x
  sec
  sbc IG_X1
  cmp IG_COL+1
  bcs next
  lda OYL,x
  cmp IG_X1
  lda OYH,x
  sbc IG_X1+1
  bne next
wake: lda OFL,x
  and #4
  beq sprite
  tya
  pha
  lda IG_R+1
  pha
  jsr IG_UNREST          \ carry
  pla
  sta IG_R+1
  pla
  tay
  bcs sprite
  lda OSTATUS,x          \ later, by the engine
  ora #6
  sta OSTATUS,x
  lda #1
  sta REST_PENDING
  bne next
sprite: lda IG_R+1
  and #2
  sta IG_R
  lda OSTATUS,x
  and #$EE
  ora IG_R
  sta OSTATUS,x
next: iny
  bne loop
done: rts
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
CODE IG_LOOK \ which cells and push blocks have changed since the last look. The ring of the engine keeps them when the picture has them too
  stx IG_TMP
  lda QCOUNT             \ so many that the ring may have gone round
  cmp #26
  bcs all
  lda H_BLOCKCOUNT
  cmp IG_SEEN+1          \ one has gone, and the explosion did not say which
  bcs cells
all: lda #$82
  jsr IG_WAKING
  lda #0                 \ all of them count as moved
  sta IG_SEEN+1
  jmp blocks
cells: lda IG_DIRTY       \ IG_Y0 first column, + 1 last, IG_Y1 the rows, IG_ROW: 2 one of them is solid now, 4 (IG_DIRTY 2, an explosion) surely not
  and #2
  asl a
  sta IG_ROW
  lda #0
  sta IG_Y0+1
  sta IG_Y1+1
  lda #255
  sta IG_Y0
  sta IG_Y1
  ldy IG_SEEN
cell: cpy QTAIL
  bne record
  lda IG_Y0
  bmi blocks             \ none
  sta IG_X0
  lda IG_Y1
  sta IG_X1
  lda IG_Y0+1
  sec
  sbc IG_Y0
  cmp #13
  bcs all
  ldx #0
  cmp #1
  bcs one
  inx
one: stx IG_R
  jsr spread
  sta IG_COL
  lda IG_Y1+1
  sec
  sbc IG_Y1
  cmp #13
  bcs all
  jsr spread
  sta IG_COL+1
  jsr corners
  lda IG_ROW
  ora IG_R
  jsr IG_WAKING
  jmp blocks
record: lda QUEUE,y
  bpl skip               \ only another look
  and #127
  sta IG_X0
  cmp IG_Y0
  bcs c1
  sta IG_Y0
c1: cmp IG_Y0+1
  bcc c2
  sta IG_Y0+1
c2: lda QUEUE+1,y
  sta IG_X1
  cmp IG_Y1
  bcs r1
  sta IG_Y1
r1: cmp IG_Y1+1
  bcc r2
  sta IG_Y1+1
r2: lda IG_ROW
  bne skip
  jsr corners
  tya
  pha
  ldx IG_TMP
  .rep 4
  dex
  .end
  lda IG_X0
  clc
  adc #24
  sta 2,x
  lda IG_X0+1
  adc #0
  sta 3,x
  lda IG_X1
  clc
  adc #24
  sta 0,x
  lda IG_X1+1
  adc #0
  sta 1,x
  jsr IG_POINT_STACK
  lda IG_R               \ 0 or 1
  asl a
  sta IG_ROW
  pla
  tay
skip: iny
  iny
  tya
  and #63
  tay
  jmp cell
spread: asl a
  asl a
  asl a
  asl a
  adc #48
  rts
corners: ldx #0
  jsr corner
  ldx #IG_X1-IG_X0
corner: lda #0           \ n: 16 * n - 16
  sta IG_X0+1,x
  lda IG_X0,x
  asl a
  .rep 3
  asl a
  rol IG_X0+1,x
  .end
  sec
  sbc #16
  sta IG_X0,x
  bcs high
  dec IG_X0+1,x
high: rts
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
  cpx #0
  bne down
  ldx IG_SLOT
  lda OXL,x
  clc
  adc IG_R
  sta OXL,x
  lda OXH,x
  adc IG_R+1
  sta OXH,x
  ldx #0
  jmp IG_SPAN
down: ldx IG_SLOT
  lda OYL,x
  clc
  adc IG_R
  sta OYL,x
  lda OYH,x
  adc IG_R+1
  sta OYH,x
  ldx #2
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
CODE IG-OUT ( pixels-x pixels-y -- f ) \ the way it can go, then IG_CONTACT, and + 1: 1 left, 2 right. Speeds: f if they need more than the usual
  lda 0,x
  pha
  lda 2,x
  inx
  inx
  stx IG_BLOCK_AT
  ldx #0
  stx IG_CONTACT
  stx IG_CONTACT+1
  stx IG_BLOCK_AT+1      \ it has not moved
  cmp #0
  beq updown
  jsr part
  jsr IG_WAY
  beq updown
  jsr IG_SHIFT
updown: ldx #2
  pla
  beq both
  jsr part
  inc IG_J               \ one pixel more tells what it touches there
  jsr IG_WAY
  cmp IG_J
  bcs open
  tay
  ldx IG_ROW
  lda bits,x
  sta IG_CONTACT
  tya
  beq other
  bne shift
open: sbc #1
shift: jsr IG_SHIFT
other: lda #1
  sta IG_J
  eor IG_ROW
  ldx #2
  jsr IG_WAY
  bne left
  ldx IG_ROW
  lda IG_CONTACT
  ora bits,x
  sta IG_CONTACT
  jmp left
both: lda #1
  sta IG_J
  lda #0
  jsr IG_WAY
  bne above
  inc IG_CONTACT
above: ldx #2
  lda #1
  jsr IG_WAY
  bne left
  lda IG_CONTACT
  ora #2
  sta IG_CONTACT
left: ldx #0
  lda #1
  jsr IG_WAY
  bne right
  inc IG_CONTACT+1
right: ldx #0
  txa
  jsr IG_WAY
  bne sides
  lda IG_CONTACT+1
  ora #2
  sta IG_CONTACT+1
sides: ldy IG_SLOT
  lda IG_CONTACT+1
  beq noside
  lda IG_CONTACT
  ora #4
  sta IG_CONTACT
  lda OVXL,y
  ora OVXH,y
  bne hard
noside: lda IG_CONTACT
  and #2
  beq noceiling
  lda OVYH,y
  bmi hard
noceiling: lda IG_CONTACT
  lsr a
  bcc fall
  lda OVYH,y
  beq slow
  bpl hard
slow: lda OVXH,y         \ below 26 it stops
  beq small
  cmp #255
  bne hard
  lda OVXL,y
  cmp #231
  bcc hard
  bcs stop
small: lda OVXL,y
  cmp #26
  bcs hard
stop: lda #0
  sta OVXL,y
  sta OVXH,y
  sta OVYL,y
  sta OVYH,y
  beq done
fall: lda OVYL,y
  adc ITEM_GRAVITY
  sta OVYL,y
  lda OVYH,y
  adc ITEM_GRAVITY+1
  sta OVYH,y
  bmi easy
  cmp #8
  bcc easy
  lda #8
  sta OVYH,y
  lda #0
  sta OVYL,y
easy: lda #0
  beq done
hard: lda #1
done: ldx IG_BLOCK_AT
  sta 0,x
  lda #0
  sta 1,x
  rts
part: sta IG_J            \ A = pixels: IG_J how many, A the direction
  tay
  bmi minus
  lda #0
  rts
minus: eor #255
  clc
  adc #1
  sta IG_J
  lda #1
  rts
bits: .byte 1 2
END-CODE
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
row: lda IG_COL
  sta IG_R
cell: ldy IG_ROW
  jsr CELL_PTR
  bcc next
  ldy #0
  lda (PTR),y
  cmp #IK_BRICK
  bne shop
  lda IG_LEVEL
  cmp #9
  bcc brick
  cmp #13
  bcs brick
  lda $7EE0            \ HFLAGS2: a ship wall shares IK_BRICK but follows a jar
  and #$20
  bne next
  beq brick
shop: cmp #IK_SHOPBRICK
  beq brick
  cmp #IK_BRICKWET
  beq brick
  cmp #IK_RUBYBRICK
  beq brick
next: lda IG_R
  cmp IG_COL+1
  beq row_end
  lda IG_COL+1
  sta IG_R
  jmp cell
row_end: lda IG_ROW
  cmp IG_ROW+1
  beq clear
  lda IG_ROW+1
  sta IG_ROW
  jmp row
brick: sec
  bcs result
clear: clc
result: pla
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
