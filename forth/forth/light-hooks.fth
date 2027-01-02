\ Incremental light for 42x34 mines. Only static lamps have a bitmap.
\ Moving sources each have sixteen tagged row spans. The tag is the
\ world row (FF when empty); endpoints are inclusive/exclusive.
HEX
D8A4 CONSTANT L_STATIC
D594 CONSTANT L_ROW_TAG
D5C4 CONSTANT L_ROW_LO
D5F4 CONSTANT L_ROW_HI
D624 CONSTANT LQ_ADDR
D644 CONSTANT LQ_PAGE
D664 CONSTANT LQ_LEN
D684 CONSTANT LQ_VALUE
D6B4 CONSTANT L_LAMPS
D6E4 CONSTANT L_LAMP_TARGET
D6F4 CONSTANT L_LAMP_LINK
D704 CONSTANT L_WANTED
D70D CONSTANT L_ACTIVE
L_WANTED 1 + CONSTANT L_HERO_WANTED_Y
L_WANTED 2 + CONSTANT L_HERO_WANTED_R
L_ACTIVE 1 + CONSTANT L_HERO_ACTIVE_Y
L_ACTIVE 2 + CONSTANT L_HERO_ACTIVE_R
D716 CONSTANT L_PENDING
D719 CONSTANT L_SETTLED
VARIABLE L_ENABLED
VARIABLE L_TILE_ROWS
VARIABLE L_BACKDROP_READY
D722 CONSTANT L_LAMP_COUNT
VARIABLE L_TOTAL
VARIABLE L_RUNS
D725 CONSTANT L_LEFT
D726 CONSTANT L_RIGHT
D727 CONSTANT L_TOP
D728 CONSTANT L_BOTTOM
D729 CONSTANT L_SAVED_X
D72A CONSTANT L_SAVE_Y
D9 CONSTANT L_KIND
D72B CONSTANT L_BUDGET
D72C CONSTANT L_BUSY
D72D CONSTANT L_SLOT_P
D72E CONSTANT L_RECORD_P
D72F CONSTANT L_PHASE
D730 CONSTANT L_OLD_R
D731 CONSTANT L_NEW_R
D732 CONSTANT L_BASE_X
D733 CONSTANT L_BASE_Y
D734 CONSTANT L_PTR_LO
D735 CONSTANT L_PTR_HI
D736 CONSTANT L_CURSOR
D737 CONSTANT L_REMAIN
D738 CONSTANT L_PIECE_LEFT
D739 CONSTANT L_TEST_N
D73A CONSTANT L_TEST_SLOT
D73B CONSTANT L_REM_ROW
D73C CONSTANT L_REM_COL
D73D CONSTANT L_REM_END
D73E CONSTANT L_TEST_FLAGS
D73F CONSTANT L_TEST_R
D740 CONSTANT L_TEST_X
D741 CONSTANT L_TEST_Y
D742 CONSTANT L_PART_STATIC
D743 CONSTANT L_STATIC_PENDING
D744 CONSTANT L_NEIGH_COUNT
D745 CONSTANT L_NEIGH_SCAN
D746 CONSTANT L_NEIGH_READY
D747 CONSTANT L_COVER_INDEX
D748 CONSTANT L_COVER_PENDING
D749 CONSTANT L_COVER_X
D74A CONSTANT L_COVER_Y
D74B CONSTANT L_SCAN_LEFT
D74C CONSTANT L_CHUNK_COUNT
D74D CONSTANT L_STARTING
D74E CONSTANT L_NEXT
D74F CONSTANT L_LOAD
D750 CONSTANT L_CUR_SLOT
D752 CONSTANT L_TARGET_X
D753 CONSTANT L_TARGET_Y
D754 CONSTANT L_TARGET_R
D755 CONSTANT L_TARGET_IDX
E1 CONSTANT L_ROW_INDEX
AA CONSTANT L_ROW_FULL
AD CONSTANT L_SAVE_TOTAL
AE CONSTANT L_SAVE_RUNS
D759 CONSTANT L_SCAN_DY
D75C CONSTANT L_ROW_STOP
D75D CONSTANT L_CHANGED
D4 CONSTANT L_RUN_START
D5 CONSTANT L_RUN_END
D6 CONSTANT L_RUN_LEFT
D7 CONSTANT L_ROW_PAGE
D8 CONSTANT L_ROW_OFFSET
AB CONSTANT L_HAS_STATIC
AC CONSTANT L_HAS_OTHER
D75E CONSTANT L_PUT_LEFT
D75F CONSTANT L_QUERY_MODE
D760 CONSTANT L_QUERY_AXIS
D761 CONSTANT L_QUERY_SLOT
D762 CONSTANT L_QUERY_TMP
D763 CONSTANT L_STRIP_END
D764 CONSTANT L_STRIP_MOD
D765 CONSTANT L_SAVED_ROW
D766 CONSTANT L_ROW_LIMIT
D767 CONSTANT L_TMP_X
D769 CONSTANT L_OTHER_SOURCES
D76D CONSTANT L_REACH
D76E CONSTANT L_MAX_TILES
D76F CONSTANT L_MAX_RUNS
D770 CONSTANT L_HERO_HOLD
D771 CONSTANT L_HERO_SAVED_Y
D772 CONSTANT L_BITMAP_BYTE
D773 CONSTANT L_BITMAP_BIT
A9 CONSTANT L_WORK_TOTAL
D3 CONSTANT L_WORK_RUNS
D774 CONSTANT L_NEIGHBORS
D784 CONSTANT L_STATIC_COLS
D800 CONSTANT L_STATIC_ROWS
D798 CONSTANT L_RESUME
D79B CONSTANT L_ROW_COUNT
D79C CONSTANT L_FAST_TEMP
D751 CONSTANT L_DID_WORK
D756 CONSTANT L_RING_SLOT
D757 CONSTANT L_RING_RECORD
D758 CONSTANT L_ROW_ACCEPTED
D75A CONSTANT L_MOVE_ROWS
D75B CONSTANT L_VIEW_LIMIT
D768 CONSTANT L_CHECK_RADIUS
D76A CONSTANT L_LAMP_CHECK
D76B CONSTANT L_LAMP_COVERED
D76C CONSTANT L_HERO_DELAY
L_FAST_TEMP CONSTANT T0
L_FAST_TEMP 1 + CONSTANT T1
L_FAST_TEMP 2 + CONSTANT T2
L_FAST_TEMP 3 + CONSTANT T3
L_FAST_TEMP 4 + CONSTANT T4
L_FAST_TEMP 5 + CONSTANT T5
L_FAST_TEMP 6 + CONSTANT T6
L_FAST_TEMP 7 + CONSTANT T7
L_FAST_TEMP 8 + CONSTANT S0L
L_FAST_TEMP 9 + CONSTANT S0H
D7C4 CONSTANT L_STRIP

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
CODE L_DIMENSIONS
  lda COLS
  cmp #42
  bne invalid
  lda ROWS
  cmp #34
  beq valid
  cmp #38
  beq valid
  cmp #42
  bne invalid
valid: asl a
  sta L_TILE_ROWS
  sec
  rts
invalid: clc
  rts
END-CODE
CODE L_STATIC_LO
  .rep 84
  .byte <L_STATIC+I*11
  .end
END-CODE
CODE L_STATIC_HI
  .rep 84
  .byte >L_STATIC+I*11
  .end
END-CODE
CODE L_LOOK_LO
  .rep 42
  .byte <LOOK+I*42 <LOOK+I*42
  .end
END-CODE
CODE L_LOOK_HI
  .rep 42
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
  .byte 32 32 32 32 32 32 32 32 33 33 33 33 33 33 33 33 34 34 34 34 34 34 34 34 35 35 35 35 35 35 32 32 32 32 32 32 32 32 33 33 33 33 33 33 33 33 34 34 34 34 34 34 34 34 35 35 35 35 35 35 32 32 32 32 32 32 32 32 33 33 33 33 33 33 33 33 34 34 34 34 34 34 34 34
END-CODE
CODE L_NT_LOW
  .byte 0 32 64 96 128 160 192 224 0 32 64 96 128 160 192 224 0 32 64 96 128 160 192 224 0 32 64 96 128 160 0 32 64 96 128 160 192 224 0 32 64 96 128 160 192 224 0 32 64 96 128 160 192 224 0 32 64 96 128 160 0 32 64 96 128 160 192 224 0 32 64 96 128 160 192 224 0 32 64 96 128 160 192 224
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
CODE L_QUERY_ROW
  sta L_QUERY_AXIS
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
empty: lda #255
  sta L_LIST
  lda #0
  sta L_LIST+1
  rts
END-CODE
CODE L_QUERY_SPAN
  stx L_QUERY_SLOT
  sta L_QUERY_AXIS
  lda L_QUERY_MODE
  bne column
  lda L_QUERY_AXIS
  jmp L_QUERY_ROW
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
  lda L_Y
  pha
  lda L_X
  pha
  lda WROW
  sta L_Y
  lda WCOL
  sta L_X
  jsr L_MOVING_COVER
  pla
  sta L_X
  pla
  sta L_Y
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
CODE L_FILL_N
  tay
  lda #0
  cpy #0
  beq done
loop:
  sta L_STRIP,x
  inx
  dey
  bne loop
done: rts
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
  sta L_STRIP_MOD
  ldx #0
  jsr rowquery
  ldx #1
  jsr rowquery
  ldx #2
  jmp rowquery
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
  ldx #0
  jsr source
  ldx #1
  jsr source
  ldx #2
  jmp source
source:
  lda L_PENDING,x
  beq query
  jmp L_PART_COLUMN
rowquery: lda L_BX
  jsr L_QUERY_ROW
  jmp span
query: lda L_BX
  jsr L_QUERY_SPAN
span: lda L_LIST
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
  jmp L_CLEAR_COUNT
next: rts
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

CODE L_DARK_COLUMN
  lda #255
  ldy #9
loop:
  sta L_STRIP,y
  sta L_STRIP+10,y
  sta L_STRIP+20,y
  dey
  bpl loop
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
  lda L_TILE_ROWS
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
  sta L_QUERY_TMP
  cmp #30
  lda #0
  ror a
  sta L_STRIP_MOD
  ldy #0
loop:
  lda (LP),y
  and L_BIT
  cmp #1
  lda #0
  sbc #0
  sta L_STRIP,x
  bit L_STRIP_MOD
  bpl wrap
  sta L_STRIP-30,x
  inx
  jmp advance
wrap:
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
next: dec L_QUERY_TMP
  bne loop
  bit L_STRIP_MOD
  bmi finish
  lda #0
  sta L_COUNT
finish: jmp circles
circles: rts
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
  lda MAPPER_BANK
  pha
  lda #2
  sta MAPPER_BANK
  sta $5116
  ldx #0
  ldy #0
loop:
  lda LQ_PAGE,x
  sta $2006
  lda LQ_ADDR,x
  sta $2006
  tya
  clc
  adc LQ_LEN,x
  sta ROWADDR
tiles:
  lda LQ_VALUE,y
  sta $2007
  iny
  cpy ROWADDR
  bne tiles
  inx
  cpx L_RUNS
  bne loop
  lda #0
  sta L_TOTAL
  sta L_RUNS
  pla
  sta MAPPER_BANK
  sta $5116
done: rts
END-CODE
DECIMAL
