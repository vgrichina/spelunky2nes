\ L4: actual row spans for moving lights, resumable static lamp rings.
\ The hero starts before optional pieces. Two changed rows and a
\ smaller run queue bound its ordinary update; the centre has first
\ use of the full queue. A lower row may be held for one step only
\ when the new hero cell is already lit and at most two cells away.
HEX

CODE L_DIV8
  sty L_TMP
  .rep 3
  lsr L_TMP
  ror a
  .end
  rts
END-CODE

CODE L_STATIC_COVER
  ldy L_Y
  lda L_STATIC_LO,y
  sta PTR
  lda L_STATIC_HI,y
  sta PTR+1
  ldy L_X
  lda L_BIT_COL,y
  sta L_BIT
  lda L_BYTE_COL,y
  tay
  lda (PTR),y
  and L_BIT
  beq no
  sec
  rts
no: clc
  rts
END-CODE

CODE L_MOVING_COVER
  ldx #0
loop:
  lda L_Y
  and L_ROW_MASKS,x
  ora L_ROW_BASES,x
  tay
  lda L_ROW_TAG,y
  cmp L_Y
  bne next
  lda L_X
  cmp L_ROW_LO,y
  bcc next
  cmp L_ROW_HI,y
  bcc yes
next: inx
  cpx #3
  bne loop
  clc
  rts
yes: sec
  rts
END-CODE

CODE L_VISIBLE
  lda L_Y
  cmp L_TOP
  bcc no
  cmp L_BOTTOM
  bcs no
  lda L_X
  cmp L_LEFT
  bcc no
  cmp L_RIGHT
  bcs no
  sec
  rts
no: clc
  rts
END-CODE

CODE L_BACKDROP_TILE \ A = world tile column; keeps X, and Y, the paired LOOK. Not in TILE and QTMP: they are L_HAS_STATIC and L_OTHER2_H
  sty L_TEST_Y
  ldy $DD80
  cpy #$E4
  bne normal
  ldy L_TEST_Y
  jmp $DDA3          \ City of Gold relight, tile only
normal: cpy #$E3
  bne raw
  and #7
  sta L_TEST_X
  lda L_Y
  and #7
  asl a
  asl a
  asl a
  ora L_TEST_X
  tay
  lda $DD00,y
  ldy L_TEST_Y
  rts
raw: ldy L_TEST_Y
  lda #$FF
  rts
END-CODE

CODE L_QUEUE
  sta L_KIND
  ldy L_Y
  ldx L_WORK_RUNS
  lda L_NT_PAGE,y
  sta LQ_PAGE,x
  lda L_X
  and #31
  ora L_NT_LOW,y
  sta LQ_ADDR,x
  lda #1
  sta LQ_LEN,x
  inc L_WORK_RUNS
  ldx L_WORK_TOTAL
  lda L_KIND
  bne value
  lda L_LOOK_LO,y
  sta PTR
  lda L_LOOK_HI,y
  sta PTR+1
  lda L_X
  lsr a
  tay
  lda (PTR),y
  tay
  lda L_Y
  and #1
  bne bottom
  lda L_X
  and #1
  bne tr
  lda $C500,y
  jmp lit_tile
tr: lda $C600,y
  jmp lit_tile
bottom:
  lda L_X
  and #1
  bne br
  lda $C700,y
  jmp lit_tile
br: lda $C800,y
lit_tile: cmp #$FF
  bne value
  lda L_X
  jsr L_BACKDROP_TILE
value:
  sta LQ_VALUE,x
  inc L_WORK_TOTAL
  rts
END-CODE

CODE L_SET_LIST
  tax
  lda $C000,x
  sta L_PTR_LO
  lda $C100,x
  sta L_PTR_HI
  lda $C200,x
  sta L_REMAIN
  lda #0
  sta L_CURSOR
  rts
END-CODE

CODE L_NEIGH_SETUP
  lda #8
  sta L_SCAN_LEFT
loop:
  ldx L_NEIGH_SCAN
  cpx L_TEST_N
  bcs ready
  cpx L_RECORD_P
  beq next
  lda L_LAMPS+2,x
  beq next
  clc
  adc L_OLD_R
  sta L_TMP
  lda L_BASE_X
  sec
  sbc L_LAMPS,x
  bpl dx
  eor #255
  adc #1
dx: cmp L_TMP
  bcc ycheck
  bne next
ycheck:
  lda L_BASE_Y
  sec
  sbc L_LAMPS+1,x
  bpl dy
  eor #255
  adc #1
dy: cmp L_TMP
  bcc add
  bne next
add:
  ldy L_NEIGH_COUNT
  txa
  sta L_NEIGHBORS,y
  inc L_NEIGH_COUNT
next:
  txa
  clc
  adc #3
  sta L_NEIGH_SCAN
  dec L_SCAN_LEFT
  bne loop
  rts
ready: lda #1
  sta L_NEIGH_READY
  rts
END-CODE

CODE L_LAMP_COVER
  lda #6
  sta L_SCAN_LEFT
loop:
  ldy L_COVER_INDEX
  cpy L_NEIGH_COUNT
  bcs no
  ldx L_NEIGHBORS,y
  inc L_COVER_INDEX
  lda L_LAMPS+2,x
  sta L_TMP
  lda L_Y
  sec
  sbc L_LAMPS+1,x
  bpl dy
  eor #255
  adc #1
dy: cmp L_TMP
  bcc within
  bne next
within:
  sta L_DY
  lda L_TMP
  asl a
  asl a
  asl a
  asl a
  ora L_DY
  tay
  lda L_STATIC_REACH_FIXED,y
  sta L_TMP
  lda L_X
  sec
  sbc L_LAMPS,x
  bpl dx
  eor #255
  adc #1
dx: cmp L_TMP
  bcc yes
  beq yes
next:
  dec L_SCAN_LEFT
  bne loop
  lda L_COVER_INDEX
  cmp L_NEIGH_COUNT
  bcs no
  lda #2
  rts
no: lda #0
  rts
yes: lda #1
  rts
END-CODE

CODE L_STATIC_CELL
  lda L_COVER_PENDING
  beq fresh
  lda L_COVER_X
  sta L_X
  lda L_COVER_Y
  sta L_Y
  jmp checking
fresh:
  ldy L_CURSOR
  lda (L_LIST),y
  clc
  adc L_BASE_X
  sec
  sbc #16
  sta L_X
  iny
  lda (L_LIST),y
  clc
  adc L_BASE_Y
  sec
  sbc #16
  sta L_Y
  iny
  sty L_CURSOR
  lda L_X
  cmp #84
  bcs done
  lda L_Y
  cmp #68
  bcs done
  lda L_PHASE
  bne remove
  jsr L_STATIC_COVER
  bcs done
  lda (PTR),y
  ora L_BIT
  sta (PTR),y
  ldy L_X
  lda L_BIT_COL,y
  sta L_BIT
  lda L_BYTE_COL,y
  tay
  lda L_STATIC_COLS,y
  ora L_BIT
  sta L_STATIC_COLS,y
  ldy L_Y
  lda L_BIT_COL,y
  sta L_BIT
  lda L_BYTE_COL,y
  tay
  lda L_STATIC_ROWS,y
  ora L_BIT
  sta L_STATIC_ROWS,y
  jmp changed
remove:
  lda L_X
  sta L_COVER_X
  lda L_Y
  sta L_COVER_Y
  lda #0
  sta L_COVER_INDEX
  lda #1
  sta L_COVER_PENDING
checking:
  jsr L_LAMP_COVER
  cmp #2
  beq pending
  pha
  lda #0
  sta L_COVER_PENDING
  pla
  bne done
  jsr L_STATIC_COVER
  bcc done
  lda L_BIT
  eor #255
  and (PTR),y
  sta (PTR),y
changed:
  jsr L_VISIBLE
  bcc done
  jsr L_MOVING_COVER
  bcs done
  lda L_PHASE
  beq queue
  lda #255
queue: jsr L_QUEUE
done: dec L_REMAIN
pending: rts
END-CODE

CODE L_RADIUS_BOUND
  .byte 0 1 2 3 4 4 5 6 6 7
END-CODE

\ Render one contiguous visible run, splitting only at the nametable seam.
\ Queue counts roll back if a whole changed row cannot fit.
CODE L_EMIT_RUN
  sta L_RUN_START
  stx L_RUN_END
  sec
  txa
  sbc L_RUN_START
  cmp #1
  beq single
  clc
  adc L_WORK_TOTAL
  cmp L_MAX_TILES
  bcc part
  beq part
  bcs full
part:
  lda L_RUN_START
  and #31
  sta L_TMP
  lda #32
  sec
  sbc L_TMP
  sta L_RUN_LEFT
  lda L_RUN_END
  sec
  sbc L_RUN_START
  cmp L_RUN_LEFT
  bcc length
  lda L_RUN_LEFT
length:
  sta L_RUN_LEFT
  ldx L_WORK_RUNS
  cpx L_MAX_RUNS
  bcs full
  sta LQ_LEN,x
  lda L_ROW_PAGE
  sta LQ_PAGE,x
  lda L_TMP
  ora L_ROW_OFFSET
  sta LQ_ADDR,x
  inc L_WORK_RUNS
  ldx L_WORK_TOTAL
  lda L_KIND
  beq light
  lda L_RUN_START
  clc
  adc L_RUN_LEFT
  sta L_RUN_START
  ldy L_RUN_LEFT
  lda #255
dark:
  sta LQ_VALUE,x
  inx
  dey
  bne dark
  jmp finished
light:
  lda L_RUN_START
  lsr a
  sta L_TMP
  bcc pair
  tay
  lda (LP),y
  tay
  lda (TABLEB),y
  cmp #$FF
  bne right1
  lda L_RUN_START
  jsr L_BACKDROP_TILE
right1: sta LQ_VALUE,x
  inx
  inc L_TMP
  inc L_RUN_START
  dec L_RUN_LEFT
  beq finished
pair:
  lda L_RUN_LEFT
  cmp #2
  bcc last
  ldy L_TMP
  lda (LP),y
  tay
  lda (TABLEA),y
  cmp #$FF
  bne left1
  lda L_RUN_START
  jsr L_BACKDROP_TILE
left1: sta LQ_VALUE,x
  inx
  lda (TABLEB),y
  cmp #$FF
  bne right2
  lda L_RUN_START
  clc
  adc #1
  jsr L_BACKDROP_TILE
right2: sta LQ_VALUE,x
  inx
  inc L_TMP
  inc L_RUN_START
  inc L_RUN_START
  dec L_RUN_LEFT
  dec L_RUN_LEFT
  bne pair
  beq finished
last:
  ldy L_TMP
  lda (LP),y
  tay
  lda (TABLEA),y
  cmp #$FF
  bne left2
  lda L_RUN_START
  jsr L_BACKDROP_TILE
left2: sta LQ_VALUE,x
  inx
  inc L_RUN_START
finished:
  stx L_WORK_TOTAL
  lda L_RUN_START
  cmp L_RUN_END
  bcc part
  rts
single:
  ldx L_WORK_RUNS
  cpx L_MAX_RUNS
  bcs full
  ldy L_WORK_TOTAL
  cpy L_MAX_TILES
  bcs full
  lda #1
  sta LQ_LEN,x
  lda L_ROW_PAGE
  sta LQ_PAGE,x
  lda L_RUN_START
  and #31
  ora L_ROW_OFFSET
  sta LQ_ADDR,x
  inc L_WORK_RUNS
  lda L_KIND
  bne singlevalue
  lda L_RUN_START
  lsr a
  tay
  lda (LP),y
  tay
  bcs singleright
  lda (TABLEA),y
  jmp singlelit
singleright: lda (TABLEB),y
singlelit: cmp #$FF
  bne singlevalue
  lda L_RUN_START
  jsr L_BACKDROP_TILE
singlevalue:
  ldx L_WORK_TOTAL
  sta LQ_VALUE,x
  inc L_WORK_TOTAL
  rts
full: lda #1
  sta L_ROW_FULL
  rts
END-CODE

\ The two other spans and the static row pointer are cached before
\ considering the four differences. Skip cells covered by their union.
CODE L_DIFFERENCE
  cmp L_LEFT
  bcs start
  lda L_LEFT
start: sta L_SEG_L
  txa
  cmp L_RIGHT
  bcc end
  lda L_RIGHT
end: sta L_SEG_H
  cmp L_SEG_L
  bcc done
  beq done
  lda L_ROW_FULL
  bne done
  lda L_HAS_OTHER
  bne scan
  lda L_HAS_STATIC
  bne staticonly
  lda L_SEG_L
  ldx L_SEG_H
  jmp L_EMIT_RUN
staticonly:
  lda L_SEG_H
  sec
  sbc L_SEG_L
  cmp #1
  bne scan
  ldy L_SEG_L
  lda L_BIT_COL,y
  sta L_BIT
  lda L_BYTE_COL,y
  tay
  lda (PTR),y
  and L_BIT
  bne done
  lda L_SEG_L
  ldx L_SEG_H
  jmp L_EMIT_RUN
scan:
  ldy L_SEG_L
  lda L_BYTE_COL,y
  sta L_BITMAP_BYTE
  lda L_BIT_COL,y
  sta L_BITMAP_BIT
  lda L_SEG_L
  sta L_X
  lda #255
  sta L_SEG_L
cell:
  lda L_HAS_OTHER
  beq bitmap
  lda L_X
  cmp L_OTHER1_L
  bcc other2
  cmp L_OTHER1_H
  bcc covered
other2:
  cmp L_OTHER2_L
  bcc bitmap
  cmp L_OTHER2_H
  bcc covered
bitmap:
  lda L_HAS_STATIC
  beq uncovered
  ldy L_BITMAP_BYTE
  lda (PTR),y
  and L_BITMAP_BIT
  bne covered
uncovered:
  lda L_SEG_L
  cmp #255
  bne advance
  lda L_X
  sta L_SEG_L
  jmp advance
covered:
  lda L_SEG_L
  cmp #255
  beq advance
  ldx L_X
  jsr L_EMIT_RUN
  lda #255
  sta L_SEG_L
advance:
  asl L_BITMAP_BIT
  bne bitnext
  inc L_BITMAP_BYTE
  lda #1
  sta L_BITMAP_BIT
bitnext: inc L_X
  lda L_X
  cmp L_SEG_H
  bcc cell
  lda L_SEG_L
  cmp #255
  beq done
  ldx L_SEG_H
  jmp L_EMIT_RUN
done: rts
END-CODE

CODE L_GET_INDEX
  ldx L_CUR_SLOT
  and L_ROW_MASKS,x
  ora L_ROW_BASES,x
  tax
  rts
END-CODE

\ Set LP to the LOOK row, PTR to the static row, and cache other spans.
\ Can the static bitmap cover the whole row union? Test byte ranges.
CODE L_STATIC_UNION
  lda L_NEW_H
  cmp L_OLD_H
  bcs right
  lda L_OLD_H
right:
  sec
  sbc #1
  tay
  lda L_BYTE_COL,y
  sta L_SEG_H
  tya
  and #7
  tax
  lda L_BITS,x
  ora L_PREFIX,x
  sta L_TMP
  lda L_OLD_H
  beq newleft
  lda L_NEW_H
  beq oldleft
  lda L_NEW_L
  cmp L_OLD_L
  bcc left
oldleft: lda L_OLD_L
  jmp left
newleft: lda L_NEW_L
left:
  tay
  lda L_BYTE_COL,y
  sta L_SEG_L
  tya
  and #7
  tax
  lda L_PREFIX,x
  eor #255
  ldy L_SEG_L
  cpy L_SEG_H
  bne first
  and L_TMP
  sta L_BIT
  lda (PTR),y
  and L_BIT
  cmp L_BIT
  rts
first: sta L_BIT
  lda (PTR),y
  and L_BIT
  cmp L_BIT
  bne no
  iny
middle:
  cpy L_SEG_H
  beq last
  lda (PTR),y
  cmp #255
  bne no
  iny
  bne middle
last:
  lda (PTR),y
  and L_TMP
  cmp L_TMP
  rts
no: clc
  rts
END-CODE

CODE L_ROW_CONTEXT
  ldy L_Y
  lda L_LAMP_COUNT
  beq nostatic
  lda L_BIT_COL,y
  sta L_BIT
  lda L_BYTE_COL,y
  tay
  lda L_STATIC_ROWS,y
  and L_BIT
  sta L_HAS_STATIC
  beq setup
  ldy L_Y
  lda L_STATIC_LO,y
  sta PTR
  lda L_STATIC_HI,y
  sta PTR+1
  ldy L_TARGET_X
  lda L_BYTE_COL,y
  tay
  lda (PTR),y
  cmp #255
  bne setup
  jsr L_STATIC_UNION
  bcc setup
  sec
  rts
nostatic: lda #0
  sta L_HAS_STATIC
setup:
  ldy L_Y
  lda L_NT_PAGE,y
  sta L_ROW_PAGE
  lda L_NT_LOW,y
  sta L_ROW_OFFSET
  lda L_LOOK_LO,y
  sta LP
  lda L_LOOK_HI,y
  sta LP+1
tables:
  lda #0
  sta TABLEA
  sta TABLEB
  lda L_Y
  and #1
  asl a
  adc #$C5
  sta TABLEA+1
  adc #1
  sta TABLEB+1
  lda #0
  sta L_HAS_OTHER
  lda L_OTHER_SOURCES
  bne cache
  clc
  rts
cache:
  lda #0
  sta L_OTHER1_H
  sta L_OTHER1_L
  sta L_OTHER2_H
  sta L_OTHER2_L
  ldx #0
  ldy #0
other:
  cpx L_CUR_SLOT
  beq next
  lda L_Y
  and L_ROW_MASKS,x
  ora L_ROW_BASES,x
  sta L_TMP
  stx L_TMP_X
  ldx L_TMP
  lda L_ROW_TAG,x
  cmp L_Y
  bne skip
  lda L_ROW_LO,x
  sta L_OTHER1_L,y
  lda L_ROW_HI,x
  sta L_OTHER1_H,y
  sta L_HAS_OTHER
skip:
  ldx L_TMP_X
  iny
  iny
next:
  inx
  cpx #3
  bne other
  clc
  rts
END-CODE

\ Apply new minus old, then old minus new. The old row stays authoritative
\ until all its nametable writes fit in the queue.
CODE L_APPLY_ROW
  lda L_OLD_L
  cmp L_NEW_L
  bne changed
  lda L_OLD_H
  cmp L_NEW_H
  bne changed
  sec
  rts
changed:
  lda L_LOAD
  bne commit
  lda L_Y
  cmp L_TOP
  bcc commit
  cmp L_BOTTOM
  bcs commit
  lda L_WORK_TOTAL
  sta L_SAVE_TOTAL
  lda L_WORK_RUNS
  sta L_SAVE_RUNS
  lda #0
  sta L_ROW_FULL
  jsr L_ROW_CONTEXT
  bcs commit
  lda #0
  sta L_KIND
  lda L_NEW_L
  cmp L_OLD_L
  bcs rightlight
  lda L_OLD_L
  cmp L_NEW_H
  bcc firstend
  lda L_NEW_H
firstend: tax
  lda L_NEW_L
  jsr L_DIFFERENCE
rightlight:
  lda L_NEW_H
  cmp L_OLD_H
  bcc darken
  beq darken
  lda L_OLD_H
  cmp L_NEW_L
  bcs secondstart
  lda L_NEW_L
secondstart:
  ldx L_NEW_H
  jsr L_DIFFERENCE
darken:
  lda #255
  sta L_KIND
  lda L_OLD_L
  cmp L_NEW_L
  bcs rightdark
  lda L_NEW_L
  cmp L_OLD_H
  bcc thirdend
  lda L_OLD_H
thirdend: tax
  lda L_OLD_L
  jsr L_DIFFERENCE
rightdark:
  lda L_OLD_H
  cmp L_NEW_H
  bcc finish
  beq finish
  lda L_NEW_H
  cmp L_OLD_L
  bcs fourthstart
  lda L_OLD_L
fourthstart:
  ldx L_OLD_H
  jsr L_DIFFERENCE
finish:
  lda L_ROW_FULL
  beq commit
  lda L_SAVE_TOTAL
  sta L_WORK_TOTAL
  lda L_SAVE_RUNS
  sta L_WORK_RUNS
  clc
  rts
commit:
  ldx L_ROW_INDEX
  lda L_NEW_L
  sta L_ROW_LO,x
  lda L_NEW_H
  sta L_ROW_HI,x
  bne tag
  lda #255
  bne save
tag: lda L_Y
save: sta L_ROW_TAG,x
  inc L_CHANGED
  sec
  rts
END-CODE

\ Install the desired span in one world row; a ring collision first
\ clears the old world row using the same transactional update.
CODE L_TRY_ROW
  sta L_REACH
  lda L_Y
  jsr L_GET_INDEX
  stx L_ROW_INDEX
  lda L_ROW_TAG,x
  cmp L_Y
  beq old
  cmp #255
  beq empty
  ldy L_Y
  sty L_SAVED_ROW
  sta L_Y
  lda L_ROW_LO,x
  sta L_OLD_L
  lda L_ROW_HI,x
  sta L_OLD_H
  lda #0
  sta L_NEW_L
  sta L_NEW_H
  jsr L_APPLY_ROW
  lda L_SAVED_ROW
  sta L_Y
  bcc done
empty:
  lda #0
  sta L_OLD_L
  sta L_OLD_H
  jmp wanted
old:
  lda L_ROW_LO,x
  sta L_OLD_L
  lda L_ROW_HI,x
  sta L_OLD_H
wanted:
  lda #0
  sta L_NEW_L
  sta L_NEW_H
  lda L_REACH
  bmi apply
  sta L_TMP
  lda L_TARGET_X
  sec
  sbc L_TMP
  bcs left
  lda #0
left: sta L_NEW_L
  lda L_TARGET_X
  clc
  adc L_TMP
  adc #1
  cmp #84
  bcc right
  lda #84
right: sta L_NEW_H
apply: jmp L_APPLY_ROW
done: rts
END-CODE

\ A moving source visits target rows from its centre outward, then
\ erases old rows outside the circle. Its cursor resumes when the
\ target is unchanged; a new target begins at its new centre.
CODE L_NEAR_ROWS
  .byte 0 255 1 254 2 253 3 252 4 251 5 250 6 249 7
END-CODE
CODE L_NEAR_DY
  .byte 0 1 1 2 2 3 3 4 4 5 5 6 6 7 7
END-CODE
CODE L_UPDATE_MOVING
  ldy L_CUR_SLOT
  lda L_SETTLED,y
  cmp #255
  beq ready
idle: lda #0
  rts
ready:
  tya
  asl a
  adc L_CUR_SLOT
  tax
  lda L_WANTED+2,x
  cmp L_ACTIVE+2,x
  bne changed
  lda L_WANTED,x
  cmp L_ACTIVE,x
  bne changed
  lda L_WANTED+1,x
  cmp L_ACTIVE+1,x
  bne changed
  lda L_PENDING,y
  beq idle
  bne target
changed:
  lda #0
  sta L_RESUME,y
target:
  lda #1
  sta L_PENDING,y
  lda #0
  sta L_OTHER_SOURCES
  lda L_CUR_SLOT
  bne other1
  lda L_ACTIVE+5
  ora L_ACTIVE+8
  ora L_PENDING+1
  ora L_PENDING+2
  jmp others
other1: cmp #1
  bne other2
  lda L_ACTIVE+2
  ora L_ACTIVE+8
  ora L_PENDING
  ora L_PENDING+2
  jmp others
other2: lda L_ACTIVE+2
  ora L_ACTIVE+5
  ora L_PENDING
  ora L_PENDING+1
others: sta L_OTHER_SOURCES
  lda L_WANTED,x
  sta L_TARGET_X
  sta L_ACTIVE,x
  lda L_WANTED+1,x
  sta L_TARGET_Y
  sta L_ACTIVE+1,x
  lda L_WANTED+2,x
  sta L_TARGET_R
  sta L_ACTIVE+2,x
  beq empty
  asl a
  asl a
  asl a
  asl a
  sta L_TARGET_IDX
  ldy L_TARGET_R
  lda L_RADIUS_BOUND,y
  sta L_ROW_LIMIT
  asl a
  adc #1
  bne count
empty: lda #0
count: sta L_ROW_COUNT
  lda #0
  sta L_CHANGED
  ldx L_CUR_SLOT
  lda L_RESUME,x
  sta L_SCAN_DY
loop:
  ldy L_SCAN_DY
  cpy L_ROW_COUNT
  bcs cleanup
  lda L_NEAR_ROWS,y
  clc
  adc L_TARGET_Y
  cmp #68
  bcs next
  sta L_Y
  lda L_NEAR_DY,y
  ora L_TARGET_IDX
  tay
  lda L_REACH_TABLE,y
  jsr L_TRY_ROW
  bcc stop
  lda L_CUR_SLOT
  bne next
  lda L_LOAD
  bne next
  lda L_WORK_TOTAL
  cmp #16
  bcs captiles
  lda #16
captiles: sta L_MAX_TILES
  lda L_WORK_RUNS
  cmp #10
  bcs capruns
  lda #10
capruns: sta L_MAX_RUNS
  jmp next
cleanup:
  tya
  sec
  sbc L_ROW_COUNT
  cmp #16
  bcs complete
  ldx L_CUR_SLOT
  ora L_ROW_BASES,x
  tax
  lda L_ROW_TAG,x
  cmp #255
  beq next
  sta L_Y
  lda L_TARGET_R
  beq erase
  lda L_Y
  sec
  sbc L_TARGET_Y
  bpl distance
  eor #255
  adc #1
distance:
  cmp L_ROW_LIMIT
  bcc next
  beq next
erase:
  lda #255
  jsr L_TRY_ROW
  bcc stop
next:
  inc L_SCAN_DY
  lda L_ROW_STOP
  beq loop
  ldx L_CUR_SLOT
  bne stop
  cmp L_CHANGED
  bcc stop
  beq stop
  bne loop
complete:
  ldx L_CUR_SLOT
  lda #0
  sta L_PENDING,x
  sta L_SCAN_DY
stop:
  ldx L_CUR_SLOT
  lda L_SCAN_DY
  sta L_RESUME,x
  lda #1
  rts
END-CODE


CODE L_START_STATIC
  ldx L_RECORD_P
  lda L_LAMPS,x
  sta L_BASE_X
  lda L_LAMPS+1,x
  sta L_BASE_Y
  lda L_LAMPS+2,x
  sta L_OLD_R
  sta L_NEW_R
  ldy L_SLOT_P
  cmp L_LAMP_TARGET,y
  bcc grow
  dec L_NEW_R
  lda #1
  sta L_PHASE
  lda L_OLD_R
  bne list
grow: inc L_NEW_R
  lda #0
  sta L_PHASE
  lda L_NEW_R
list:
  clc
  adc #176
  jsr L_SET_LIST
  lda #0
  sta L_NEIGH_COUNT
  sta L_NEIGH_SCAN
  sta L_NEIGH_READY
  sta L_COVER_PENDING
  lda #2
  sta L_BUSY
  lda #1
  sta L_PART_STATIC
  rts
END-CODE

CODE L_SELECT_STATIC
  lda L_STATIC_PENDING
  beq idle
  ldy #0
  ldx #0
lamp:
  cpy L_LAMP_COUNT
  bcs staticidle
  lda L_LAMPS+2,x
  cmp L_LAMP_TARGET,y
  bne found
  txa
  clc
  adc #3
  tax
  iny
  bne lamp
staticidle:
  lda #0
  sta L_STATIC_PENDING
  beq idle
found:
  sty L_SLOT_P
  stx L_RECORD_P
  jsr L_START_STATIC
  lda #1
  rts
idle: lda #0
  rts
END-CODE

CODE L_FINISH_PHASE
  ldx L_RECORD_P
  lda L_NEW_R
  sta L_LAMPS+2,x
  lda #0
  sta L_PART_STATIC
  lda L_NEW_R
  cmp #12
  bne finish
  ldy L_SLOT_P
  lda L_LAMP_LINK,y
  cmp #255
  beq finish
  tax
  lda #255
  sta L_SETTLED,x
  sta L_LAMP_LINK,y
  txa
  asl a
  sta L_TMP
  txa
  clc
  adc L_TMP
  tax
  lda #0
  sta L_WANTED+2,x
finish:
  lda #0
  sta L_BUSY
  rts
END-CODE

CODE L_STATIC_CHUNK
  lda #0
  sta L_STARTING
  lda L_BUSY
  bne choose
  jsr L_SELECT_STATIC
  beq idle
  inc L_STARTING
choose:
  lda L_PHASE
  beq lamp
  lda L_NEIGH_READY
  bne lamp
  jsr L_NEIGH_SETUP
  jmp done
lamp:
  lda L_PHASE
  bne removal
  lda #2
  bne allowance
removal: lda #1
allowance:
  ldx L_STARTING
  beq setup
  lda #1
setup: sta L_PIECE_LEFT
  lda L_PTR_LO
  sta L_LIST
  lda L_PTR_HI
  sta L_LIST+1
loop:
  lda L_REMAIN
  beq finish
  jsr L_STATIC_CELL
count:
  dec L_PIECE_LEFT
  lda L_REMAIN
  beq finish
  lda L_PIECE_LEFT
  bne loop
  beq done
finish:
  jsr L_FINISH_PHASE
done:
  lda #1
  rts
idle: lda #0
  rts
END-CODE

\ Static work keeps its own cursor. Other moving sources each get at most
\ one changed row per piece; the hero's update happens before this budget.
CODE L_CHUNK
  lda L_WORK_TOTAL
  cmp #47
  bcs idle
  lda L_WORK_RUNS
  cmp #31
  bcs idle
  lda #3              \ keep the moving turns while a static ring is in progress
  sta L_TEST_FLAGS
choose:
  lda L_NEXT
  cmp #3
  beq lamp
  sta L_CUR_SLOT
  inc L_NEXT
  lda #1
  sta L_ROW_STOP
  jsr L_UPDATE_MOVING
  bne used
  jmp next
lamp:
  lda #1
  sta L_NEXT
  jsr L_STATIC_CHUNK
  bne used
next:
  dec L_TEST_FLAGS
  bne choose
idle: lda #0
  rts
used: lda #1
  rts
END-CODE

CODE L_VIEW
  lda CAMX
  ldy CAMX+1
  jsr L_DIV8
  cmp CTILE
  bcs right
  clc
  adc #33
  cmp #84
  bcc r1
  lda #84
r1: sta L_RIGHT
  lda CTILE
  clc
  adc #1
  sta L_LEFT
  jmp vertical
right: clc
  adc #1
  sta L_LEFT
  lda CTILE
  clc
  adc #33
  cmp #84
  bcc r2
  lda #84
r2: sta L_RIGHT
vertical:
  lda CAMY
  ldy CAMY+1
  jsr L_DIV8
  cmp RTILE
  bcs down
  clc
  adc #27
  cmp #68
  bcc b1
  lda #68
b1: sta L_BOTTOM
  lda RTILE
  sta L_TOP
  rts
down: sta L_TOP
  lda RTILE
  clc
  adc #27
  cmp #68
  bcc b2
  lda #68
b2: sta L_BOTTOM
  rts
END-CODE

\ The centre is always attempted first, even on a large jump. The
\ remaining rows use a smaller run queue, so the hero doesn't consume
\ the space reserved for static work or flares in a busy picture.
CODE L_HERO_UPDATE
  lda #48
  sta L_MAX_TILES
  lda #32
  sta L_MAX_RUNS
  lda L_HERO_HOLD
  beq move
  lda L_WANTED
  cmp L_ACTIVE
  bne move
  lda L_WANTED+2
  cmp L_ACTIVE+2
  bne move
  lda L_WANTED+1
  sec
  sbc L_ACTIVE+1
  beq move
  cmp #3
  bcs move
  lda L_WANTED+1
  and #15
  tax
  lda L_ROW_TAG,x
  cmp L_WANTED+1
  bne move
  lda L_WANTED
  cmp L_ROW_LO,x
  bcc move
  cmp L_ROW_HI,x
  bcs move
  lda L_WANTED+1
  sta L_HERO_SAVED_Y
  lda L_ACTIVE+1
  sta L_WANTED+1
  jsr L_UPDATE_MOVING
  lda L_HERO_SAVED_Y
  sta L_WANTED+1
  lda #0
  sta L_HERO_HOLD
  rts
move:
  lda #0
  sta L_HERO_HOLD
  lda L_WANTED+1
  sec
  sbc L_ACTIVE+1
  beq update
  cmp #128
  bcs update
  inc L_HERO_HOLD
update: jmp L_UPDATE_MOVING
END-CODE
CODE LIGHT_UPDATE ( pieces -- )
  lda 0,x
  inx
  inx
  stx L_SAVED_X
  cmp #4
  bcc budget
  lda #3
budget: sta L_BUDGET
  lda #0
  sta L_RUNS
  sta L_TOTAL
  sta L_WORK_RUNS
  sta L_WORK_TOTAL
  sta L_CHUNK_COUNT
  lda L_ENABLED
  beq done
  jsr L_VIEW
  lda #$8B
  sta MAPPER_BANK
  sta $5116
  lda #2
  sta L_ROW_STOP
  lda #0
  sta L_CUR_SLOT
  jsr L_HERO_UPDATE
  lda #48
  sta L_MAX_TILES
  lda #32
  sta L_MAX_RUNS
  lda L_BUDGET
  beq restore
loop:
  jsr L_CHUNK
  beq restore
  inc L_CHUNK_COUNT
  dec L_BUDGET
  bne loop
restore: lda L_WORK_TOTAL
  sta L_TOTAL
  lda L_WORK_RUNS
  sta L_RUNS
  jsr SELECT_DATA
done: ldx L_SAVED_X
  rts
END-CODE

CODE LIGHT_PREPARE
  rts
END-CODE

CODE L_INIT_LAMP
  ldx L_RECORD_P
  lda L_LAMPS,x
  sta L_BASE_X
  lda L_LAMPS+1,x
  sta L_BASE_Y
  lda L_LAMPS+2,x
  sta L_TEST_R
  beq done
  lda #0
  sta L_REM_ROW
row:
  lda L_REM_ROW
  sec
  sbc #12
  bpl positive
  eor #255
  adc #1
positive:
  cmp L_TEST_R
  bcc within
  bne nextrow
within: sta L_TMP
  lda L_TEST_R
  asl a
  asl a
  asl a
  asl a
  ora L_TMP
  tay
  lda L_STATIC_REACH_FIXED,y
  sta L_TMP
  lda #12
  sec
  sbc L_TMP
  sta L_REM_COL
  lda #13
  clc
  adc L_TMP
  sta L_REM_END
  lda L_REM_ROW
  clc
  adc L_BASE_Y
  sec
  sbc #12
  cmp #68
  bcs nextrow
  sta L_Y
col:
  lda L_REM_COL
  clc
  adc L_BASE_X
  sec
  sbc #12
  cmp #84
  bcs nextcol
  sta L_X
  jsr L_STATIC_COVER
  lda (PTR),y
  ora L_BIT
  sta (PTR),y
  ldy L_X
  lda L_BIT_COL,y
  sta L_BIT
  lda L_BYTE_COL,y
  tay
  lda L_STATIC_COLS,y
  ora L_BIT
  sta L_STATIC_COLS,y
  ldy L_Y
  lda L_BIT_COL,y
  sta L_BIT
  lda L_BYTE_COL,y
  tay
  lda L_STATIC_ROWS,y
  ora L_BIT
  sta L_STATIC_ROWS,y
nextcol:
  inc L_REM_COL
  lda L_REM_COL
  cmp L_REM_END
  bne col
nextrow:
  inc L_REM_ROW
  lda L_REM_ROW
  cmp #25
  bne row
done: rts
END-CODE

CODE LIGHT_RESET
  lda #0
  sta L_ENABLED
  lda COLS
  cmp #42
  bne unsupported
  lda ROWS
  cmp #34
  bne unsupported
  lda L_LAMP_COUNT
  cmp #17
  bcs unsupported
  stx L_SAVED_X
  lda #0
  ldx #0
clear:
  sta L_STATIC,x
  sta L_STATIC+256,x
  inx
  bne clear
  ldx #235
tail:
  sta L_STATIC+512,x
  dex
  cpx #255
  bne tail
  ldx #10
colflags: sta L_STATIC_COLS,x
  dex
  bpl colflags
  ldx #8
rowflags: sta L_STATIC_ROWS,x
  dex
  bpl rowflags
  sta L_TOTAL
  sta L_WORK_TOTAL
  sta L_NEXT
  sta L_STATIC_PENDING
  sta L_BUSY
  sta L_PART_STATIC
  sta L_RUNS
  sta L_WORK_RUNS
  sta L_HERO_HOLD
  sta L_RESUME
  sta L_RESUME+1
  sta L_RESUME+2
  sta L_PENDING
  sta L_PENDING+1
  sta L_PENDING+2
  lda #1
  sta L_NEXT
  lda #255
  sta L_SETTLED
  sta L_SETTLED+1
  sta L_SETTLED+2
  ldx #47
tags: sta L_ROW_TAG,x
  dex
  bpl tags
  ldx #15
links: sta L_LAMP_LINK,x
  dex
  bpl links
  lda #$8B
  sta MAPPER_BANK
  sta $5116
  lda L_LAMP_COUNT
  asl a
  adc L_LAMP_COUNT
  sta L_TEST_N
  lda #0
  sta L_RECORD_P
  sta L_SLOT_P
lamps:
  ldx L_RECORD_P
  cpx L_TEST_N
  bcs moving
  ldy L_SLOT_P
  lda L_LAMPS+2,x
  sta L_LAMP_TARGET,y
  jsr L_INIT_LAMP
  inc L_SLOT_P
  lda L_RECORD_P
  clc
  adc #3
  sta L_RECORD_P
  jmp lamps
moving:
  lda #1
  sta L_LOAD
  sta L_PENDING
  sta L_PENDING+1
  sta L_PENDING+2
  lda #0
  sta L_ROW_STOP
  sta L_CUR_SLOT
source:
  jsr L_UPDATE_MOVING
  inc L_CUR_SLOT
  lda L_CUR_SLOT
  cmp #3
  bne source
  lda #0
  sta L_LOAD
  jsr SELECT_DATA
  lda #1
  sta L_ENABLED
  ldx L_SAVED_X
unsupported: rts
END-CODE

CODE LIGHT-SOURCE ( col row shape slot -- ok )
  lda COLS
  cmp #42
  bne invalid
  lda ROWS
  cmp #34
  bne invalid
  lda 1,x
  ora 3,x
  ora 5,x
  ora 7,x
  bne invalid
  lda 0,x
  cmp #3
  bcs invalid
  lda 6,x
  cmp #84
  bcs invalid
  lda 4,x
  cmp #68
  bcs invalid
  lda 0,x
  beq hero
  lda 2,x
  cmp #5
  bcs invalid
  bcc valid
hero: lda 2,x
  cmp #10
  bcs invalid
valid:
  lda 0,x
  asl a
  adc 0,x
  tay
  lda 6,x
  sta L_WANTED,y
  lda 4,x
  sta L_WANTED+1,y
  lda 2,x
  sta L_WANTED+2,y
  lda #255
  bne result
invalid: lda #0
result:
  .rep 6
  inx
  .end
  sta 0,x
  sta 1,x
  rts
END-CODE

CODE LIGHT-HERO-RADIUS ( distance state -- shape )
  lda 0,x
  cmp #1
  beq entrance
  cmp #2
  beq full
  lda 3,x
  bmi zero
  bne limit
  lda 2,x
  cmp #160
  bcc distance
limit: lda #160
  bne distance
zero: lda #0
distance:
  tay
  lda #$8B
  sta MAPPER_BANK
  sta $5116
  lda $C410,y
  sta 2,x
  jsr SELECT_DATA
  jmp result
entrance: lda #4
  bne fixed
full: lda #9
fixed: sta 2,x
result:
  lda #0
  sta 3,x
  inx
  inx
  rts
END-CODE

\ Initial lamp: full radius, under the loading curtain only.
CODE LIGHT-LAMP ( col row -- slot )
  lda COLS
  cmp #42
  bne bad
  lda ROWS
  cmp #34
  bne bad
  lda L_ENABLED
  bne bad
  lda 1,x
  ora 3,x
  bne bad
  lda 0,x
  cmp #68
  bcs bad
  lda 2,x
  cmp #84
  bcs bad
  lda L_LAMP_COUNT
  cmp #16
  bcs bad
  asl a
  adc L_LAMP_COUNT
  tay
  lda 2,x
  sta L_LAMPS,y
  lda 0,x
  sta L_LAMPS+1,y
  lda #12
  sta L_LAMPS+2,y
  lda L_LAMP_COUNT
  inc L_LAMP_COUNT
  ldy #0
  beq result
bad: lda #255
  tay
result:
  inx
  inx
  sta 0,x
  sty 1,x
  rts
END-CODE

\ Set down a moving flare/lamp. It grows static rings at the desired
\ centre. The moving disc is held until the static lamp is full.
\ Returns static slot or FFFF; use LIGHT-REMOVE when picked up/burnt.
CODE LIGHT-SETTLE ( moving-slot -- lamp-slot )
  stx L_SAVED_X
  lda L_ENABLED
  beq bad
  lda 1,x
  bne bad
  lda 0,x
  beq bad
  cmp #3
  bcs bad
  tay
  lda L_SETTLED,y
  cmp #255
  bne bad
  lda 0,x
  asl a
  adc 0,x
  tay
  lda L_WANTED,y
  sta L_TEST_X
  lda L_WANTED+1,y
  sta L_TEST_Y
  lda #0
  sta L_TEST_SLOT
  ldy #0
scan:
  lda L_TEST_SLOT
  cmp L_LAMP_COUNT
  bcs append
  tax
  lda L_LAMPS+2,y
  ora L_LAMP_TARGET,x
  bne occupied
  lda L_BUSY
  cmp #2
  bne found
  cpx L_SLOT_P
  bne found
occupied:
  inc L_TEST_SLOT
  iny
  iny
  iny
  bne scan
append:
  cmp #16
  bcs badrestore
  inc L_LAMP_COUNT
  lda L_LAMP_COUNT
  asl a
  adc L_LAMP_COUNT
  sta L_TEST_N
found:
  ldx L_TEST_SLOT
  lda L_TEST_X
  sta L_LAMPS,y
  lda L_TEST_Y
  sta L_LAMPS+1,y
  lda #0
  sta L_LAMPS+2,y
  lda #12
  sta L_LAMP_TARGET,x
  lda #1
  sta L_STATIC_PENDING
  ldx L_SAVED_X
  \ stack pointer saved explicitly below, not shared with an update
  jmp result_setup
badrestore:
  ldx L_SAVED_X
bad:
  lda #255
  sta 0,x
  sta 1,x
  rts
result_setup:
  lda 0,x
  ldy L_TEST_SLOT
  sta L_LAMP_LINK,y
  tay
  lda L_TEST_SLOT
  sta L_SETTLED,y
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE

\ Request removal, including a lamp whose current ring is growing.
\ The current ring completes and then outer rings are cleared.
CODE LIGHT-REMOVE ( slot -- ok )
  lda L_ENABLED
  beq bad
  lda 1,x
  bne bad
  lda 0,x
  cmp L_LAMP_COUNT
  bcs bad
  tay
  lda L_LAMP_TARGET,y
  beq bad
  lda #0
  sta L_LAMP_TARGET,y
  lda #1
  sta L_STATIC_PENDING
  lda L_LAMP_LINK,y
  cmp #255
  beq result
  tay
  lda #255
  sta L_SETTLED,y
  ldy 0,x
  sta L_LAMP_LINK,y
result: lda #255
  bne store
bad: lda #0
store:
  sta 0,x
  sta 1,x
  rts
END-CODE

: LIGHT-OFF 0 L_ENABLED C! ;
CODE LIGHT-CLEAR-SOURCES
  lda COLS
  cmp #42
  bne done
  lda ROWS
  cmp #34
  bne done
  lda #0
  sta L_LAMP_COUNT
  ldy #8
loop: sta L_WANTED,y
  dey
  bpl loop
done: rts
END-CODE
DECIMAL
