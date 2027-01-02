\ Incremental light for 42x34 mines. Only static lamps have a bitmap.
\ Moving sources each have sixteen tagged row spans. The tag is the
\ world row (FF when empty); endpoints are inclusive/exclusive.
HEX
6EA4 CONSTANT L_STATIC
6594 CONSTANT L_ROW_TAG
65C4 CONSTANT L_ROW_LO
65F4 CONSTANT L_ROW_HI
6624 CONSTANT LQ_ADDR
6644 CONSTANT LQ_PAGE
6664 CONSTANT LQ_LEN
6684 CONSTANT LQ_VALUE
66B4 CONSTANT L_LAMPS
66E4 CONSTANT L_LAMP_TARGET
66F4 CONSTANT L_LAMP_LINK
6704 CONSTANT L_WANTED
670D CONSTANT L_ACTIVE
6716 CONSTANT L_PENDING
6719 CONSTANT L_SETTLED
VARIABLE L_ENABLED
6722 CONSTANT L_LAMP_COUNT
6723 CONSTANT L_TOTAL
6724 CONSTANT L_RUNS
6725 CONSTANT L_LEFT
6726 CONSTANT L_RIGHT
6727 CONSTANT L_TOP
6728 CONSTANT L_BOTTOM
6729 CONSTANT L_SAVED_X
672A CONSTANT L_SAVE_Y
D9 CONSTANT L_KIND
672B CONSTANT L_BUDGET
672C CONSTANT L_BUSY
672D CONSTANT L_SLOT_P
672E CONSTANT L_RECORD_P
672F CONSTANT L_PHASE
6730 CONSTANT L_OLD_R
6731 CONSTANT L_NEW_R
6732 CONSTANT L_BASE_X
6733 CONSTANT L_BASE_Y
6734 CONSTANT L_PTR_LO
6735 CONSTANT L_PTR_HI
6736 CONSTANT L_CURSOR
6737 CONSTANT L_REMAIN
6738 CONSTANT L_PIECE_LEFT
6739 CONSTANT L_TEST_N
673A CONSTANT L_TEST_SLOT
673B CONSTANT L_REM_ROW
673C CONSTANT L_REM_COL
673D CONSTANT L_REM_END
673E CONSTANT L_TEST_FLAGS
673F CONSTANT L_TEST_R
6740 CONSTANT L_TEST_X
6741 CONSTANT L_TEST_Y
6742 CONSTANT L_PART_STATIC
6743 CONSTANT L_STATIC_PENDING
6744 CONSTANT L_NEIGH_COUNT
6745 CONSTANT L_NEIGH_SCAN
6746 CONSTANT L_NEIGH_READY
6747 CONSTANT L_COVER_INDEX
6748 CONSTANT L_COVER_PENDING
6749 CONSTANT L_COVER_X
674A CONSTANT L_COVER_Y
674B CONSTANT L_SCAN_LEFT
674C CONSTANT L_CHUNK_COUNT
674D CONSTANT L_STARTING
674E CONSTANT L_NEXT
674F CONSTANT L_LOAD
6750 CONSTANT L_CUR_SLOT
6752 CONSTANT L_TARGET_X
6753 CONSTANT L_TARGET_Y
6754 CONSTANT L_TARGET_R
6755 CONSTANT L_TARGET_IDX
E1 CONSTANT L_ROW_INDEX
AA CONSTANT L_ROW_FULL
AD CONSTANT L_SAVE_TOTAL
AE CONSTANT L_SAVE_RUNS
6759 CONSTANT L_SCAN_DY
675C CONSTANT L_ROW_STOP
675D CONSTANT L_CHANGED
D4 CONSTANT L_RUN_START
D5 CONSTANT L_RUN_END
D6 CONSTANT L_RUN_LEFT
D7 CONSTANT L_ROW_PAGE
D8 CONSTANT L_ROW_OFFSET
AB CONSTANT L_HAS_STATIC
AC CONSTANT L_HAS_OTHER
675E CONSTANT L_PUT_LEFT
675F CONSTANT L_QUERY_MODE
6760 CONSTANT L_QUERY_AXIS
6761 CONSTANT L_QUERY_SLOT
6762 CONSTANT L_QUERY_TMP
6763 CONSTANT L_STRIP_END
6764 CONSTANT L_STRIP_MOD
6765 CONSTANT L_SAVED_ROW
6766 CONSTANT L_ROW_LIMIT
6767 CONSTANT L_TMP_X
6769 CONSTANT L_OTHER_SOURCES
676D CONSTANT L_REACH
676E CONSTANT L_MAX_TILES
676F CONSTANT L_MAX_RUNS
6770 CONSTANT L_HERO_HOLD
6771 CONSTANT L_HERO_SAVED_Y
6772 CONSTANT L_BITMAP_BYTE
6773 CONSTANT L_BITMAP_BIT
A9 CONSTANT L_WORK_TOTAL
D3 CONSTANT L_WORK_RUNS
6774 CONSTANT L_NEIGHBORS
6784 CONSTANT L_STATIC_COLS
678F CONSTANT L_STATIC_ROWS
6798 CONSTANT L_RESUME
679B CONSTANT L_ROW_COUNT
67C4 CONSTANT L_STRIP

E6 CONSTANT LP
E8 CONSTANT L_BIT
E9 CONSTANT L_TMP
EA CONSTANT L_LIST
EC CONSTANT L_INDEX
ED CONSTANT L_COUNT
EE CONSTANT L_BX
EF CONSTANT L_BY
DB CONSTANT L_SLOT
DF CONSTANT L_X
E0 CONSTANT L_Y
E5 CONSTANT L_DY
EA CONSTANT L_OLD_L
EB CONSTANT L_OLD_H
EC CONSTANT L_NEW_L
ED CONSTANT L_NEW_H
EE CONSTANT L_SEG_L
EF CONSTANT L_SEG_H
DB CONSTANT L_OTHER1_L
DC CONSTANT L_OTHER1_H
DD CONSTANT L_OTHER2_L
DE CONSTANT L_OTHER2_H
CODE L_STATIC_LO
  .rep 68
  .byte <L_STATIC+I*11
  .end
END-CODE
CODE L_STATIC_HI
  .rep 68
  .byte >L_STATIC+I*11
  .end
END-CODE
CODE L_LOOK_LO
  .rep 34
  .byte <LOOK+I*42 <LOOK+I*42
  .end
END-CODE
CODE L_LOOK_HI
  .rep 34
  .byte >LOOK+I*42 >LOOK+I*42
  .end
END-CODE
CODE L_BITS
  .byte 1 2 4 8 16 32 64 128
END-CODE
CODE L_BIT_COL
  .rep 11
  .byte 1 2 4 8 16 32 64 128
  .end
END-CODE
CODE L_BYTE_COL
  .rep 11
  .byte I I I I I I I I
  .end
END-CODE

CODE L_ROW_RING
  .byte 0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23
END-CODE
CODE L_NT_PAGE
  .byte 32 32 32 32 32 32 32 32 33 33 33 33 33 33 33 33 34 34 34 34 34 34 34 34 35 35 35 35 35 35 32 32 32 32 32 32 32 32 33 33 33 33 33 33 33 33 34 34 34 34 34 34 34 34 35 35 35 35 35 35 32 32 32 32 32 32 32 32
END-CODE
CODE L_NT_LOW
  .byte 0 32 64 96 128 160 192 224 0 32 64 96 128 160 192 224 0 32 64 96 128 160 192 224 0 32 64 96 128 160 0 32 64 96 128 160 192 224 0 32 64 96 128 160 192 224 0 32 64 96 128 160 192 224 0 32 64 96 128 160 0 32 64 96 128 160 192 224
END-CODE
CODE L_REACH_TABLE
  .byte 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255
  .byte 1 0 255 255 255 255 255 255 255 255 255 255 255 255 255 255
  .byte 2 1 0 255 255 255 255 255 255 255 255 255 255 255 255 255
  .byte 3 2 2 0 255 255 255 255 255 255 255 255 255 255 255 255
  .byte 4 3 3 2 0 255 255 255 255 255 255 255 255 255 255 255
  .byte 4 4 4 3 2 255 255 255 255 255 255 255 255 255 255 255
  .byte 5 4 4 4 3 0 255 255 255 255 255 255 255 255 255 255
  .byte 6 5 5 5 4 3 0 255 255 255 255 255 255 255 255 255
  .byte 6 6 6 5 5 4 2 255 255 255 255 255 255 255 255 255
  .byte 7 6 6 6 5 4 3 0 255 255 255 255 255 255 255 255
END-CODE

\ Each source owns sixteen ring entries, enough for its largest disc.
CODE L_ROW_MASKS
  .byte 15 15 15
END-CODE
CODE L_ROW_BASES
  .byte 0 16 32
END-CODE
CODE L_ROW_ENDS
  .byte 16 32 48
END-CODE

\ Row query reads the actual span, column query uses the complete disc.
\ Return biased inclusive endpoints, FF means empty.
CODE L_QUERY_SPAN
  stx L_QUERY_SLOT
  sta L_QUERY_AXIS
  lda L_QUERY_MODE
  bne column
  lda L_QUERY_AXIS
  and L_ROW_MASKS,x
  ora L_ROW_BASES,x
  tay
  lda L_ROW_TAG,y
  cmp L_QUERY_AXIS
  bne empty
  lda L_ROW_LO,y
  clc
  adc #16
  sta L_LIST
  lda L_ROW_HI,y
  clc
  adc #15
  sta L_LIST+1
  rts
column:
  txa
  asl a
  adc L_QUERY_SLOT
  tax
  lda L_ACTIVE+2,x
  beq empty
  asl a
  asl a
  asl a
  asl a
  sta L_QUERY_TMP
  lda L_QUERY_AXIS
  sec
  sbc L_ACTIVE,x
  bpl distance
  eor #255
  adc #1
distance: cmp #8
  bcs empty
  ora L_QUERY_TMP
  tay
  lda L_REACH_TABLE,y
  bmi empty
  sta L_TMP
  lda L_ACTIVE+1,x
  clc
  adc #16
  sec
  sbc L_TMP
  sta L_LIST
  lda L_ACTIVE+1,x
  clc
  adc #16
  adc L_TMP
  sta L_LIST+1
  rts
empty: lda #255
  sta L_LIST
  lda #0
  sta L_LIST+1
  rts
END-CODE
\ A partial disc can have a noncontiguous column. Read the row tags.
CODE L_PART_COLUMN
  lda L_ROW_ENDS,x
  sta L_QUERY_TMP
  lda L_ROW_BASES,x
  tax
loop:
  lda L_ROW_TAG,x
  cmp L_BY
  bcc next
  cmp L_STRIP_END
  bcs next
  tay
  lda L_BX
  cmp L_ROW_LO,x
  bcc next
  cmp L_ROW_HI,x
  bcs next
  lda L_ROW_RING,y
  tay
  lda #0
  sta L_STRIP,y
next: inx
  cpx L_QUERY_TMP
  bne loop
  rts
END-CODE
CODE L_TILE_COVER
  lda #0
  sta L_QUERY_MODE
  ldx #0
loop:
  lda WROW
  jsr L_QUERY_SPAN
  lda WCOL
  clc
  adc #16
  cmp L_LIST
  bcc next
  cmp L_LIST+1
  bcc yes
  beq yes
next:
  ldx L_QUERY_SLOT
  inx
  cpx #3
  bne loop
  clc
  rts
yes: sec
  rts
END-CODE

\ Single tile fetch (map edits); strips use batch masks.
CODE LIGHT_TILE
  pha
  lda L_ENABLED
  beq lit
  sty L_SAVE_Y
  stx L_SAVED_X
  ldy WROW
  lda L_STATIC_LO,y
  sta LP
  lda L_STATIC_HI,y
  sta LP+1
  ldy WCOL
  lda L_BIT_COL,y
  sta L_BIT
  lda L_BYTE_COL,y
  tay
  lda (LP),y
  and L_BIT
  bne restorelit
  jsr L_TILE_COVER
  bcs restorelit
  ldy L_SAVE_Y
  ldx L_SAVED_X
  pla
  lda #255
  rts
restorelit:
  ldy L_SAVE_Y
  ldx L_SAVED_X
lit: pla
  rts
END-CODE
CODE L_NIB0
  .byte 255 0 255 0 255 0 255 0 255 0 255 0 255 0 255 0
END-CODE
CODE L_NIB1
  .byte 255 255 0 0 255 255 0 0 255 255 0 0 255 255 0 0
END-CODE
CODE L_NIB2
  .byte 255 255 255 255 0 0 0 0 255 255 255 255 0 0 0 0
END-CODE
CODE L_NIB3
  .byte 255 255 255 255 255 255 255 255 0 0 0 0 0 0 0 0
END-CODE
CODE L_PREFIX
  .byte 0 1 3 7 15 31 63 127
END-CODE

\ Expand one byte into the eight physical tile masks at X.
CODE L_EXPAND
  sta L_BIT
  and #15
  tay
  lda L_NIB0,y
  sta L_STRIP,x
  lda L_NIB1,y
  sta L_STRIP+1,x
  lda L_NIB2,y
  sta L_STRIP+2,x
  lda L_NIB3,y
  sta L_STRIP+3,x
  lda L_BIT
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda L_NIB0,y
  sta L_STRIP+4,x
  lda L_NIB1,y
  sta L_STRIP+5,x
  lda L_NIB2,y
  sta L_STRIP+6,x
  lda L_NIB3,y
  sta L_STRIP+7,x
  rts
END-CODE
CODE L_STRIP_CLEAR
  lda #0
  .rep 32
  sta L_STRIP+I
  .end
  rts
END-CODE

\ Clear chunks of the static OR-mask where a moving circle crosses
\ the strip. A=0 row (fixed Y), A=1 column (fixed X).
CODE L_FILL_ZERO
  .rep 32
  sta L_STRIP,x
  inx
  .end
  rts
END-CODE
CODE L_FILL_LO
  .rep 33
  .byte <L_FILL_ZERO+128-I*4
  .end
END-CODE
CODE L_FILL_HI
  .rep 33
  .byte >L_FILL_ZERO+128-I*4
  .end
END-CODE
CODE L_FILL_N
  tay
  lda L_FILL_LO,y
  sta L_LIST
  lda L_FILL_HI,y
  sta L_LIST+1
  lda #0
  jmp (L_LIST)
END-CODE
CODE L_CLEAR_COUNT
  sta L_COUNT
  lda L_BIT
  beq rowindex
  ldy L_TMP
  lda L_ROW_RING,y
  jmp clearstart
rowindex: lda L_TMP
  and #31
clearstart:
  tax
  sta L_TMP
  lda L_STRIP_MOD
  sec
  sbc L_TMP
  cmp L_COUNT
  bcs single
  sta L_TMP
  lda L_COUNT
  sec
  sbc L_TMP
  sta L_COUNT
  lda L_TMP
  jsr L_FILL_N
  ldx #0
single: lda L_COUNT
  jmp L_FILL_N
END-CODE
CODE L_CLEAR_SPAN
  sta L_LIST
  lda L_LIST+1
  sec
  sbc L_LIST
  bcs start
  lda #0
start: cmp L_BY
  bcs left
  lda L_BY
left: sta L_TMP
  lda L_LIST+1
  clc
  adc L_LIST
  adc #1
  cmp L_STRIP_END
  bcc end
  lda L_STRIP_END
end: sec
  sbc L_TMP
  beq span_done
  bcc span_done
  jmp L_CLEAR_COUNT
span_done: rts
END-CODE

CODE L_MASK_CIRCLES
  sta L_BIT
  sta L_QUERY_MODE
  bne column
  lda WROW
  sta L_BX
  lda WCOL
  sta L_BY
  clc
  adc #32
  sta L_STRIP_END
  lda #32
  bne setup
column:
  lda WCOL
  sta L_BX
  lda WROW
  sta L_BY
  clc
  adc #30
  sta L_STRIP_END
  lda #30
setup:
  sta L_STRIP_MOD
  lda #0
  sta L_INDEX
source:
  ldx L_INDEX
  lda L_QUERY_MODE
  beq query
  lda L_PENDING,x
  beq query
  jsr L_PART_COLUMN
  jmp next
query: lda L_BX
  jsr L_QUERY_SPAN
  lda L_LIST
  cmp #255
  beq next
  sec
  sbc #16
  bcs start
  lda #0
start:
  cmp L_BY
  bcs left
  lda L_BY
left: sta L_TMP
  lda L_LIST+1
  sec
  sbc #15
  bcc next
  cmp L_STRIP_END
  bcc end
  lda L_STRIP_END
end: sec
  sbc L_TMP
  beq next
  bcc next
  jsr L_CLEAR_COUNT
next:
  inc L_INDEX
  lda L_INDEX
  cmp #3
  bne source
  rts
END-CODE

CODE L_STATIC_REACH_FIXED
  .byte 0 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255
  .byte 1 0 255 255 255 255 255 255 255 255 255 255 255 255 255 255
  .byte 2 1 0 255 255 255 255 255 255 255 255 255 255 255 255 255
  .byte 3 2 2 0 255 255 255 255 255 255 255 255 255 255 255 255
  .byte 4 3 3 2 0 255 255 255 255 255 255 255 255 255 255 255
  .byte 5 4 4 4 3 0 255 255 255 255 255 255 255 255 255 255
  .byte 6 5 5 5 4 3 0 255 255 255 255 255 255 255 255 255
  .byte 7 6 6 6 5 4 3 0 255 255 255 255 255 255 255 255
  .byte 8 7 7 7 6 6 5 3 0 255 255 255 255 255 255 255
  .byte 9 8 8 8 8 7 6 5 4 0 255 255 255 255 255 255
  .byte 10 9 9 9 9 8 8 7 6 4 0 255 255 255 255 255
  .byte 11 10 10 10 10 9 9 8 7 6 4 0 255 255 255 255
  .byte 12 11 11 11 11 10 10 9 8 7 6 4 0 255 255 255
END-CODE

\ Static lamps are immutable discs except during removal. In the
\ ordinary case clear their strip intervals directly from the mask;
\ the partially removed lamp uses its actual static bitmap instead.
CODE L_MASK_LAMPS
  lda L_PART_STATIC
  bne done
  lda #0
  sta L_INDEX
source:
  ldx L_INDEX
  cpx L_TEST_N
  bcs done
  lda L_LAMPS+2,x
  beq next
  sta L_TEST_R
  lda L_BIT
  beq rowfix
  lda L_LAMPS,x
  sta L_LIST
  lda L_LAMPS+1,x
  jmp axis
rowfix: lda L_LAMPS+1,x
  sta L_LIST
  lda L_LAMPS,x
axis: sta L_LIST+1
  lda L_BX
  sec
  sbc L_LIST
  bpl dist
  eor #255
  adc #1
dist: cmp L_TEST_R
  bcc within
  bne next
within: sta L_TMP
  lda L_TEST_R
  asl a
  asl a
  asl a
  asl a
  ora L_TMP
  tay
  lda L_STATIC_REACH_FIXED,y
  jsr L_CLEAR_SPAN
next:
  lda L_INDEX
  clc
  adc #3
  sta L_INDEX
  jmp source
done: rts
END-CODE

CODE L_DARK_COLUMN
  lda #255
  .rep 30
  sta L_STRIP+I
  .end
  rts
END-CODE

\ Prepare a full physical row of OR masks. The first and fifth world
\ bytes alias the same physical byte, so combine their visible bits.
CODE LIGHT_ROW_MASK
  lda L_ENABLED
  beq normal
  txa
  pha
  ldy WROW
  lda L_BIT_COL,y
  sta L_BIT
  lda L_BYTE_COL,y
  tay
  lda L_STATIC_ROWS,y
  and L_BIT
  beq rowdark
  txa
  and #24
  tax
  ldy WROW
  lda L_STATIC_LO,y
  sta LP
  lda L_STATIC_HI,y
  sta LP+1
  lda WCOL
  and #7
  tay
  lda L_PREFIX,y
  sta L_TMP
  eor #255
  sta L_COUNT
  ldy WCOL
  lda L_BYTE_COL,y
  sta L_INDEX
  tay
  lda (LP),y
  and L_COUNT
  sta L_COUNT
  tya
  clc
  adc #4
  tay
  lda (LP),y
  and L_TMP
  ora L_COUNT
  jsr L_EXPAND
  lda #3
  sta L_COUNT
group:
  txa
  clc
  adc #8
  and #24
  tax
  inc L_INDEX
  ldy L_INDEX
  lda (LP),y
  jsr L_EXPAND
  dec L_COUNT
  bne group
  jmp movingrow
rowdark: jsr L_DARK_COLUMN
  sta L_STRIP+30
  sta L_STRIP+31
movingrow: lda #0
  jsr L_MASK_CIRCLES
  pla
  tax
  rts
normal: jmp L_STRIP_CLEAR
END-CODE

\ A column intersects one bit of each bitmap row. Walk the bytes
\ directly and keep the physical ring index, without a per-tile call.
\ The duplicated physical ring scratch lets a full column run unroll.
CODE L_COL_STATIC
  ldy WCOL
  lda L_BIT_COL,y
  sta L_BIT
  lda L_BYTE_COL,y
  tay
  lda L_STATIC_COLS,y
  and L_BIT
  beq coldark
  ldy WROW
  lda L_STATIC_LO,y
  sta LP
  lda L_STATIC_HI,y
  sta LP+1
  lda #68
  sec
  sbc WROW
  cmp #30
  bcc count
  lda #30
count: sta L_COUNT
  ldy WCOL
  lda L_BIT_COL,y
  sta L_BIT
  lda L_BYTE_COL,y
  clc
  adc LP
  sta LP
  bcc first
  inc LP+1
first:
  lda L_COUNT
  cmp #30
  bne partial
  .rep 24
  ldy #<I*11
  lda (LP),y
  and L_BIT
  cmp #1
  lda #0
  sbc #0
  sta L_STRIP,x
  sta L_STRIP-30,x
  inx
  .end
  inc LP+1
  .rep 6
  ldy #<264+I*11
  lda (LP),y
  and L_BIT
  cmp #1
  lda #0
  sbc #0
  sta L_STRIP,x
  sta L_STRIP-30,x
  inx
  .end
  rts
partial: ldy #0
loop: lda (LP),y
  and L_BIT
  cmp #1
  lda #0
  sbc #0
  sta L_STRIP,x
  inx
  cpx #30
  bcc advance
  ldx #0
advance:
  tya
  clc
  adc #11
  tay
  bcc next
  inc LP+1
next: dec L_COUNT
  bne loop
  rts
coldark: jmp L_DARK_COLUMN
END-CODE
CODE LIGHT_COL_MASK
  lda L_ENABLED
  beq normal
  txa
  pha
  jsr L_COL_STATIC
  lda #1
  jsr L_MASK_CIRCLES
  pla
  tax
  rts
normal: jmp L_STRIP_CLEAR
END-CODE

\ Name-only runs, committed by NMI after PUT_DIRTY.
\ The strip and moving state remain in the main thread.
CODE LIGHT_PUT
  lda L_ENABLED
  beq done
  lda L_RUNS
  beq done
  ldx #0
  ldy #0
loop:
  lda LQ_PAGE,x
  sta $2006
  lda LQ_ADDR,x
  sta $2006
  lda LQ_LEN,x
  sta L_PUT_LEFT
tiles:
  lda LQ_VALUE,y
  sta $2007
  iny
  dec L_PUT_LEFT
  bne tiles
  inx
  cpx L_RUNS
  bne loop
  lda #0
  sta L_TOTAL
  sta L_RUNS
done: rts
END-CODE
DECIMAL
