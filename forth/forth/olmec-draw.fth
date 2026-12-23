\ Optional opaque moving-background overlay. No map/physics edits.
\ The level supplies tile/ExRAM phases in an independent ROM bank.
\ BANK 3 of PRG-RAM, offsets 0000..0FFF: two bounded transfer programs.
\ Bank-zero 7ED5..7EDF and 7EEE..7F36: state and preparation scratch.
\ Bank 3 offset 0F00..0F0D holds state accessed only while RAM_ALIAS=3.
HEX
7ED5 CONSTANT BG_MAP_BANK       \ ROM selector (80+bank)
7ED6 CONSTANT BG_PHASE_TABLE    \ word: phase descriptors, four bytes each
7ED8 CONSTANT BG_TILE_BASE      \ word: packed tile array
7EDA CONSTANT BG_INDEX_BASE     \ word: packed ExRAM index array
7EDC CONSTANT BG_DICT_BASE      \ word: sixteen ExRAM dictionary bytes
7EDE CONSTANT BG_CHR_BASE       \ additive low-six-bit bank offset
7EDF CONSTANT BG_PHASE_SHIFT    \ 0: eight x phases, 1: four x phases
7EEE CONSTANT BG_STATE          \ 0 idle, 1 armed, 2 ExRAM published
7EEF CONSTANT BG_OLD_COL
7EF0 CONSTANT BG_OLD_ROW
7EF1 CONSTANT BG_OLD_W
7EF2 CONSTANT BG_OLD_H
7EF3 CONSTANT BG_NEW_COL
7EF4 CONSTANT BG_NEW_ROW
7EF5 CONSTANT BG_NEW_W
7EF6 CONSTANT BG_NEW_H
7EF7 CONSTANT BG_ENTRY          \ word, next packed tile index
7EF9 CONSTANT BG_COUNT          \ number of tiles in both programs
7EFA CONSTANT BG_WRITES         \ PPU writes, including address setup
7EFB CONSTANT BG_ERR
7EFC CONSTANT BG_SAVE_X
7EFD CONSTANT BG_SAVE_BANK
7EFE CONSTANT BG_ROW
7EFF CONSTANT BG_COL
7F00 CONSTANT BG_ROWS_LEFT
7F01 CONSTANT BG_COLS_LEFT
7F02 CONSTANT BG_ROW_COUNT
7F03 CONSTANT BG_INDEX
7F04 CONSTANT BG_RECORDS        \ nine nametable low bytes
7F0D CONSTANT BG_RECORD_TILES   \ nine tile values
7F16 CONSTANT BG_RECORD_ATTRS   \ nine ExRAM values
7F1F CONSTANT BG_RECORD_HIGH    \ cached high byte for the attribute row
7F20 CONSTANT BG_RUN_LENGTH
7F21 CONSTANT BG_RUN_START
7F22 CONSTANT BG_RECORD_MODE    \ complete contiguous world row
7F28 CONSTANT BG_TEMP           \ word
7F2A CONSTANT BG_TEMP2          \ word
7F2C CONSTANT BG_PREPARED
7F2D CONSTANT BG_IRQ_HOOK       \ native entry address for the optional bottom hook
7F2F CONSTANT BG_ROW_LO
7F30 CONSTANT BG_ROW_HI
7F31 CONSTANT BG_PARITY
7F32 CONSTANT BG_BUILD_MODE     \ 0 done, 1 new rows, 2 restoration
7F33 CONSTANT BG_TARGET_COUNT
7F34 CONSTANT BG_FULL_ROW
7F35 CONSTANT BG_SAME
7F36 CONSTANT BG_FORCE          \ caller sets for an animation or covered dirty change

\ Bank 3 as seen through the C000 alias.
CF00 CONSTANT BG_ATTR_END       \ word, next attribute program address
CF02 CONSTANT BG_TILE_END       \ word, next nametable program address
CF04 CONSTANT BG_LAST           \ next physical NT low byte in a run
CF05 CONSTANT BG_X              \ word, requested pixel position
CF07 CONSTANT BG_Y              \ word
CF09 CONSTANT BG_OLD_X          \ word
CF0B CONSTANT BG_OLD_Y          \ word
CF0D CONSTANT BG_LIMIT          \ program initialization counter

\ Dirty tiles are drawn in the stage picture while the published body
\ is still visible. The hidden tiles remain authoritative in LOOK and
\ are restored by BG_BUILD_PART when they leave the body's rectangle.
\ WCOL/WROW are world tile coordinates; carry set means covered.
CODE BG_OCCLUDED
  lda WROW
  sec
  sbc BG_OLD_ROW
  cmp BG_OLD_H
  bcs clear
  lda WCOL
  sec
  sbc BG_OLD_COL
  cmp BG_OLD_W
  bcs clear
  sec
  rts
clear: clc
  rts
END-CODE

\ Fast rejection for the four quadrants of a wholly covered dirty cell.
\ QX/QY are its tile-aligned origin. The queue record has already served
\ gameplay observers; only its PPU work is skipped.
CODE BG_CELL_OCCLUDED
  lda QX
  sec
  sbc BG_OLD_COL
  bcc clear
  adc #0
  cmp BG_OLD_W
  bcs clear
  lda QY
  sec
  sbc BG_OLD_ROW
  bcc clear
  adc #0
  cmp BG_OLD_H
  bcs clear
  sec
  rts
clear: clc
  rts
END-CODE

\ The fixed instruction bytes are initialized on load. Each preparation
\ patches only the immediate data and destination bytes of the programs.
CODE BG_INIT_PROGRAM
  ldy #0
loop: lda #$A9
  sta (PTR),y
  ldy #2
  lda #$8D
  sta (PTR),y
  ldy #4
  lda #$20
  sta (PTR),y
  ldy #0
  lda PTR
  clc
  adc #5
  sta PTR
  bcc next
  inc PTR+1
next: dec BG_LIMIT
  bne loop
  lda #$60
  sta (PTR),y
  rts
END-CODE
CODE BG_RESET_IMPL
  lda MAPPER_BANK
  pha
  lda #3
  sta MAPPER_BANK
  sta $5116
  lda #0
  sta PTR
  sta BG_ATTR_END
  lda #$C0
  sta PTR+1
  sta BG_ATTR_END+1
  lda #112
  sta BG_LIMIT
  jsr BG_INIT_PROGRAM
  lda #0
  sta PTR
  sta BG_TILE_END
  lda #$C8
  sta PTR+1
  sta BG_TILE_END+1
  lda #200
  sta BG_LIMIT
  jsr BG_INIT_PROGRAM
  ldy #0
  lda #$60
  sta $C000
  sta $C800
  pla
  sta MAPPER_BANK
  sta $5116
  lda #0
  sta BG_STATE
  sta BG_OLD_W
  sta BG_OLD_H
  sta BG_ERR
  sta BG_PREPARED
  sta BG_BUILD_MODE
  lda #1
  sta BG_FORCE
  rts
END-CODE

\ Clip once per row and cache its physical nametable address.
CODE BG_ROW_VISIBLE
  lda BG_ROW
  sta WROW
  lsr a
  cmp ROWS
  bcs no
  lda WROW
  sec
  sbc RTILE
  cmp #30
  bcs no
  lda WROW
  jsr MOD30
  pha
  lsr a
  lsr a
  lsr a
  sta BG_ROW_HI
  pla
  .rep 5
  asl a
  .end
  sta BG_ROW_LO
  sec
  rts
no: clc
  rts
END-CODE
CODE BG_VISIBLE
  lda WCOL
  lsr a
  cmp COLS
  bcs no
  lda WCOL
  sec
  sbc CTILE
  beq no
  cmp #33
  bcs no
  sec
  rts
no: clc
  rts
END-CODE

\ For an unchanged body, test the row once, then visit at most two
\ streamed columns. Never scan the whole unchanged rectangle per tile.
CODE BG_ROW_STREAMED
  lda PEND
  and #$14
  beq no
  lda BG_ROW
  jsr MOD30
  tay
  lda PEND
  and #4
  beq row2
  cpy ROWN
  beq yes
row2: lda PEND
  and #16
  beq no
  cpy ROWN2
  beq yes
no: clc
  rts
yes: sec
  rts
END-CODE

\ Set the tile and packed-index pointers for a clipped phase row.
CODE BG_ROW_POINTERS
  lda BG_ENTRY
  clc
  adc BG_INDEX
  sta BG_TEMP
  lda BG_ENTRY+1
  adc #0
  sta BG_TEMP+1
  lda BG_TEMP
  clc
  adc BG_TILE_BASE
  sta PTR
  lda BG_TEMP+1
  adc BG_TILE_BASE+1
  sta PTR+1
  lda BG_TEMP
  and #1
  sta BG_PARITY
  lda BG_TEMP+1
  lsr a
  sta BG_TEMP+1
  lda BG_TEMP
  ror a
  clc
  adc BG_INDEX_BASE
  sta DEST
  lda BG_TEMP+1
  adc BG_INDEX_BASE+1
  sta DEST+1
  rts
END-CODE
\ Decode directly into the three row arrays.
CODE BG_READ_TILE_RECORD
  ldx BG_ROW_COUNT
  lda BG_COL
  and #31
  ora BG_ROW_LO
  sta BG_RECORDS,x
  ldy BG_INDEX
  lda (PTR),y
  sta BG_RECORD_TILES,x
  tya
  clc
  adc BG_PARITY
  lsr a
  tay
  lda (DEST),y
  bcc low
  .rep 4
  lsr a
  .end
low: and #15
  tay
  lda (QADDR),y
  clc
  adc BG_CHR_BASE
  sta BG_RECORD_ATTRS,x
  inx
  stx BG_ROW_COUNT
  rts
END-CODE

\ A physical streamed column can intersect at most one tile of this
\ short row. Repaint it only when that world tile is in the visible ring.
CODE BG_STATIONARY_COL
  sec
  sbc BG_NEW_COL
  and #31
  cmp BG_NEW_W
  bcs done
  sta BG_INDEX
  clc
  adc BG_NEW_COL
  sta BG_COL
  sta WCOL
  jsr BG_VISIBLE
  bcc done
  jmp BG_READ_TILE_RECORD
done: rts
END-CODE

\ Cache the underlying LOOK row and its two tile-number planes. The
\ combined tall build selects the bank-2 aliases; the conventional
\ build selects its ordinary LOOK and data ROM.
CODE BG_RESTORE_ROW_PTR
  lda BG_ROW
  lsr a
  sta $5205
  lda COLS
  sta $5206
  lda $5205
  clc
  adc #$10
  sta PTR
  lda $5206
  adc #$69
  sta PTR+1
  lda #0
  sta TABLEA
  sta TABLEB
  lda BG_ROW
  and #1
  asl a
  ora #$C0
  sta TABLEA+1
  ora #1
  sta TABLEB+1
  rts
END-CODE
CODE BG_RESTORE_TILE_RECORD
  ldx BG_ROW_COUNT
  lda BG_COL
  and #31
  ora BG_ROW_LO
  sta BG_RECORDS,x
  lda BG_COL
  lsr a
  tay
  lda (PTR),y
  tay
  lda $C400,y
  sta BG_RECORD_ATTRS,x
  lda BG_COL
  and #1
  bne right
  lda (TABLEA),y
  jmp tile
right: lda (TABLEB),y
tile: sta BG_RECORD_TILES,x
  inx
  stx BG_ROW_COUNT
  rts
END-CODE

\ Save a tile/attribute and its physical nametable address in the row buffer.
CODE BG_RECORD
  ldx BG_ROW_COUNT
  lda WCOL
  and #31
  ora BG_ROW_LO
  sta BG_RECORDS,x
  lda TILE
  sta BG_RECORD_TILES,x
  lda EXBYTE
  sta BG_RECORD_ATTRS,x
  inx
  stx BG_ROW_COUNT
  rts
END-CODE

\ Attribute instructions have a fixed five-byte layout. Enter the
\ reversed unrolled sequence at the actual record count.
CODE BG_ATTR_ROW
  ldy BG_ROW_COUNT
  lda lows-1,y
  sta BG_TEMP
  lda highs-1,y
  sta BG_TEMP+1
  ldx BG_RECORD_HIGH
  jmp (BG_TEMP)
attrs:
  .rep 9
  ldy #41-I*5
  lda BG_RECORD_ATTRS+8-I
  sta (PTR),y
  ldy #43-I*5
  lda BG_RECORDS+8-I
  sta (PTR),y
  iny
  txa
  sta (PTR),y
  .end
  ldx BG_ROW_COUNT
  lda lengths-1,x
  clc
  adc PTR
  sta BG_ATTR_END
  lda PTR+1
  adc #0
  sta BG_ATTR_END+1
  rts
lows:
  .rep 9
  .byte <attrs+144-I*18
  .end
highs:
  .rep 9
  .byte >attrs+144-I*18
  .end
lengths:
  .rep 9
  .byte 5+I*5
  .end
END-CODE

\ Emit a contiguous run of 1..9 tiles at DEST. X is the first record,
\ A is the length. The header and the data instruction offsets are known,
\ so the loop need not rediscover the address of every adjacent tile.
CODE BG_TILE_RUN
  sta BG_RUN_LENGTH
  stx BG_RUN_START
  ldy #1
  lda BG_ROW_HI
  ora #$20
  sta (DEST),y
  ldy #3
  lda #6
  sta (DEST),y
  ldy #6
  lda BG_RECORDS,x
  sta (DEST),y
  ldy #8
  lda #6
  sta (DEST),y
  inc BG_WRITES
  inc BG_WRITES
  txa
  clc
  adc BG_RUN_LENGTH
  tax
  dex
  ldy BG_RUN_LENGTH
  lda lows-1,y
  sta BG_TEMP
  lda highs-1,y
  sta BG_TEMP+1
  jmp (BG_TEMP)
tiles:
  .rep 9
  ldy #51-I*5
  lda BG_RECORD_TILES,x
  sta (DEST),y
  ldy #53-I*5
  lda #7
  sta (DEST),y
  dex
  .end
  ldy BG_RUN_LENGTH
  lda lengths-1,y
  clc
  adc DEST
  sta DEST
  bcc next
  inc DEST+1
next: lda BG_RUN_START
  clc
  adc BG_RUN_LENGTH
  tax
  rts
lows:
  .rep 9
  .byte <tiles+112-I*14
  .end
highs:
  .rep 9
  .byte >tiles+112-I*14
  .end
lengths:
  .rep 9
  .byte 15+I*5
  .end
END-CODE

\ Append one row. Y advances through the program bytes for the whole row,
\ rather than updating both 16-bit pointers for every tile.
CODE BG_APPEND_ROW
  lda BG_ROW_COUNT
  beq done
  pha
  clc
  adc BG_COUNT
  cmp #113
  bcs full
  sta BG_COUNT
  pla
  clc
  adc BG_WRITES
  sta BG_WRITES
  lda MAPPER_BANK
  pha
  lda #3
  sta MAPPER_BANK
  sta $5116
  lda BG_ATTR_END
  sta PTR
  lda BG_ATTR_END+1
  sta PTR+1
  lda BG_ROW_HI
  ora #$5C
  sta BG_RECORD_HIGH
  lda BG_ROW_COUNT
  cmp #1
  beq single
  jsr BG_ATTR_ROW
  lda BG_TILE_END
  sta DEST
  lda BG_TILE_END+1
  sta DEST+1
  lda BG_RECORD_MODE
  bne contiguous
  ldx BG_ROW_COUNT
  lda BG_RECORDS-1,x
  sec
  sbc BG_RECORDS
  and #31
  clc
  adc #1
  cmp BG_ROW_COUNT
  bne generic
contiguous: lda BG_RECORDS
  and #31
  eor #31
  clc
  adc #1
  cmp BG_ROW_COUNT
  bcc first_run
  lda BG_ROW_COUNT
first_run: ldx #0
  jsr BG_TILE_RUN
  cpx BG_ROW_COUNT
  beq save_end
  stx BG_RUN_START
  lda BG_ROW_COUNT
  sec
  sbc BG_RUN_START
  jsr BG_TILE_RUN
  jmp save_end
generic: lda BG_RECORDS
  eor #$FF
  sta BG_LAST
  ldx #0
  ldy #1
loop: lda BG_RECORDS,x
  cmp BG_LAST
  beq tile
address: lda BG_ROW_HI
  ora #$20
  sta (DEST),y
  iny
  iny
  lda #6
  sta (DEST),y
  iny
  iny
  iny
  lda BG_RECORDS,x
  sta (DEST),y
  iny
  iny
  lda #6
  sta (DEST),y
  iny
  iny
  iny
  inc BG_WRITES
  inc BG_WRITES
tile: lda BG_RECORD_TILES,x
  sta (DEST),y
  iny
  iny
  lda #7
  sta (DEST),y
  iny
  iny
  iny
  lda BG_RECORDS,x
  clc
  adc #1
  sta BG_LAST
  inx
  cpx BG_ROW_COUNT
  bcc loop
  dey
  tya
  clc
  adc DEST
  sta DEST
  lda DEST+1
  adc #0
  sta DEST+1
  jmp save_end
\ A single trailing tile is frequent during diagonal motion. Patch one
\ attribute and one address/data group directly, without run dispatch.
single:
  ldy #1
  lda BG_RECORD_ATTRS
  sta (PTR),y
  ldy #3
  lda BG_RECORDS
  sta (PTR),y
  iny
  lda BG_RECORD_HIGH
  sta (PTR),y
  lda PTR
  clc
  adc #5
  sta BG_ATTR_END
  lda PTR+1
  adc #0
  sta BG_ATTR_END+1
  lda BG_TILE_END
  sta DEST
  lda BG_TILE_END+1
  sta DEST+1
  ldy #1
  lda BG_ROW_HI
  ora #$20
  sta (DEST),y
  ldy #3
  lda #6
  sta (DEST),y
  ldy #6
  lda BG_RECORDS
  sta (DEST),y
  ldy #8
  lda #6
  sta (DEST),y
  ldy #11
  lda BG_RECORD_TILES
  sta (DEST),y
  ldy #13
  lda #7
  sta (DEST),y
  inc BG_WRITES
  inc BG_WRITES
  lda DEST
  clc
  adc #15
  sta DEST
  bcc save_end
  inc DEST+1
save_end: lda DEST
  sta BG_TILE_END
  lda DEST+1
  sta BG_TILE_END+1
  pla
  sta MAPPER_BANK
  sta $5116
done: rts
full: pla
  lda #1
  sta BG_ERR
  rts
END-CODE

\ Compute the phase index and tile origin from the requested pixel anchor.
\ Descriptors are [entryLow,entryHigh,width,height], row-major phase order.
CODE BG_PHASE
  lda BG_TEMP+1
  sta BG_ROW_LO
  lda BG_TEMP
  .rep 3
  lsr BG_ROW_LO
  ror a
  .end
  sta BG_NEW_COL
  lda BG_TEMP2+1
  sta BG_ROW_LO
  lda BG_TEMP2
  .rep 3
  lsr BG_ROW_LO
  ror a
  .end
  sta BG_NEW_ROW
  lda BG_TEMP2
  and #7
  .rep 3
  asl a
  .end
  sta BG_ROW_LO
  lda BG_TEMP
  and #7
  ora BG_ROW_LO
  ldy BG_PHASE_SHIFT
  beq index
  lsr a
index: asl a
  asl a
  tay
  lda BG_PHASE_TABLE
  sta PTR
  lda BG_PHASE_TABLE+1
  sta PTR+1
  lda (PTR),y
  sta BG_ENTRY
  iny
  lda (PTR),y
  sta BG_ENTRY+1
  iny
  lda (PTR),y
  sta BG_NEW_W
  iny
  lda (PTR),y
  sta BG_NEW_H
  rts
END-CODE

\ Prepare the new body and then restore old-only tiles from the actual LOOK
\ plane. The base map is never changed. Only the current 32x30 ring is written.
CODE BG_BUILD_PART
  lda BG_BUILD_MODE
  cmp #1
  bne oldpart
  lda BG_MAP_BANK
  sta MAPPER_BANK
  sta $5116
  lda BG_DICT_BASE
  sta QADDR
  lda BG_DICT_BASE+1
  sta QADDR+1
  jmp newrow
newrow: lda #0
  sta BG_RECORD_MODE
  sta BG_ROW_COUNT
  sta BG_INDEX
  jsr BG_ROW_VISIBLE
  bcc skip_new_row
  lda BG_SAME
  beq changed_row
  jsr BG_ROW_STREAMED
  bcs changed_row
  lda PEND
  and #$0A
  beq skip_new_row
  jsr BG_ROW_POINTERS
  lda PEND
  and #2
  beq col2
  lda COLN
  jsr BG_STATIONARY_COL
col2: lda PEND
  and #8
  beq append_new
  lda COLN2
  jsr BG_STATIONARY_COL
  jmp append_new
changed_row:
  \ Clip the entire row once. Pointers start at its first visible tile,
  \ so even a partial row uses the same contiguous decoder and copier.
  lda CTILE
  clc
  adc #1
  cmp BG_NEW_COL
  bcs left
  lda BG_NEW_COL
left: sta BG_COL
  sec
  sbc BG_NEW_COL
  cmp BG_NEW_W
  bcs skip_new_row
  sta BG_INDEX
  lda BG_NEW_COL
  clc
  adc BG_NEW_W
  sta BG_COLS_LEFT
  lda CTILE
  clc
  adc #33
  cmp BG_COLS_LEFT
  bcs maplimit
  sta BG_COLS_LEFT
maplimit: lda COLS
  asl a
  cmp BG_COLS_LEFT
  bcs endclip
  sta BG_COLS_LEFT
endclip: lda BG_COLS_LEFT
  sec
  sbc BG_COL
  bcc skip_new_row
  beq skip_new_row
  sta BG_COLS_LEFT
  jsr BG_ROW_POINTERS
  inc BG_RECORD_MODE
  \ Complete changed rows walk packed phases using the record index
  \ directly. No per-tile subroutine, visibility or scratch updates.
  ldx #0
fastrow: txa
  clc
  adc BG_COL
  and #31
  ora BG_ROW_LO
  sta BG_RECORDS,x
  txa
  tay
  lda (PTR),y
  sta BG_RECORD_TILES,x
  txa
  clc
  adc BG_PARITY
  lsr a
  tay
  lda (DEST),y
  bcc fastlow
  .rep 4
  lsr a
  .end
fastlow: and #15
  tay
  lda (QADDR),y
  clc
  adc BG_CHR_BASE
  sta BG_RECORD_ATTRS,x
  inx
  cpx BG_COLS_LEFT
  bcc fastrow
  stx BG_ROW_COUNT

append_new: jsr BG_APPEND_ROW
  lda BG_ERR
  bne failed
skip_new_row: lda BG_ENTRY
  clc
  adc BG_NEW_W
  sta BG_ENTRY
  bcc next_new_row
  inc BG_ENTRY+1
next_new_row: inc BG_ROW
  dec BG_ROWS_LEFT
  beq begin_restore
  lda BG_COUNT
  cmp BG_TARGET_COUNT
  bcc newrow
  rts
begin_restore: lda BG_SAME
  bne finish
  lda #2
  sta BG_BUILD_MODE
  lda BG_OLD_W
  beq finish
  lda BG_OLD_H
  beq finish
  sta BG_ROWS_LEFT
  lda BG_OLD_ROW
  sta BG_ROW
  lda BG_TARGET_COUNT
  cmp #113
  beq oldpart
  rts
oldpart: jsr SELECT_DATA
oldrow: lda #0
  sta BG_RECORD_MODE
  sta BG_ROW_COUNT
  jsr BG_ROW_VISIBLE
  bcc next_old_row
  lda #0
  sta BG_FULL_ROW
  lda BG_ROW
  sec
  sbc BG_NEW_ROW
  cmp BG_NEW_H
  bcs scan_old_row
  inc BG_FULL_ROW
  lda BG_OLD_COL
  sec
  sbc BG_NEW_COL
  bcc scan_old_row
  cmp BG_NEW_W
  bcs scan_old_row
  clc
  adc BG_OLD_W
  cmp BG_NEW_W
  bcc next_old_row
  beq next_old_row
scan_old_row:
  lda CTILE
  clc
  adc #1
  cmp BG_OLD_COL
  bcs oldleft
  lda BG_OLD_COL
oldleft: sta BG_COL
  lda BG_OLD_COL
  clc
  adc BG_OLD_W
  sta BG_COLS_LEFT
  lda CTILE
  clc
  adc #33
  cmp BG_COLS_LEFT
  bcs oldmaplimit
  sta BG_COLS_LEFT
oldmaplimit: lda COLS
  asl a
  cmp BG_COLS_LEFT
  bcs oldendclip
  sta BG_COLS_LEFT
oldendclip: lda BG_COLS_LEFT
  sec
  sbc BG_COL
  bcc next_old_row
  beq next_old_row
  sta BG_COLS_LEFT
  lda BG_OLD_W
  cmp #1
  beq oldtile
  jsr BG_RESTORE_ROW_PTR
oldtile: lda BG_FULL_ROW
  beq old_visible
  lda BG_COL
  sec
  sbc BG_NEW_COL
  cmp BG_NEW_W
  bcs old_visible
  sta BG_TEMP2
  lda BG_NEW_W
  sec
  sbc BG_TEMP2
  cmp BG_COLS_LEFT
  bcs end_old_scan
  sta BG_TEMP2
  clc
  adc BG_COL
  sta BG_COL
  lda BG_COLS_LEFT
  sec
  sbc BG_TEMP2
  sta BG_COLS_LEFT
old_visible: lda BG_OLD_W
  cmp #1
  beq narrowtile
  jsr BG_RESTORE_TILE_RECORD
  jmp oldnext
narrowtile: lda BG_COL
  sta WCOL
  jsr FETCH_TILE
  jsr BG_RECORD
oldnext: inc BG_COL
  dec BG_COLS_LEFT
  bne oldtile
end_old_scan: jsr BG_APPEND_ROW
  lda BG_ERR
  bne failed
next_old_row: inc BG_ROW
  dec BG_ROWS_LEFT
  beq finish
  lda BG_COUNT
  cmp BG_TARGET_COUNT
  bcc oldrow
  rts
failed: lda #1
  sta BG_ERR
finish: lda #3
  sta MAPPER_BANK
  sta $5116
  lda BG_ATTR_END
  sta PTR
  lda BG_ATTR_END+1
  sta PTR+1
  ldy #0
  lda #$60
  sta (PTR),y
  lda BG_TILE_END
  sta PTR
  lda BG_TILE_END+1
  sta PTR+1
  lda #$60
  sta (PTR),y
  lda #0
  sta BG_BUILD_MODE
  lda BG_ERR
  bne done
  lda #1
  sta BG_PREPARED
done: rts
END-CODE

\ Prepare a transfer transaction, without publishing it. Caller must have
\ streamed the next camera and drained ordinary commit dirty records.
\ x,y are unsigned level pixels; phase selection is automatic.
CODE BG_BEGIN_IMPL ( x y -- ok )
  lda BG_STATE
  ora BG_BUILD_MODE
  bne busy
  lda #0
  sta BG_PREPARED
  lda 3,x
  cmp #4
  bcs busy
  lda 1,x
  cmp #4
  bcs busy
  stx BG_SAVE_X
  lda 2,x
  sta BG_TEMP
  lda 3,x
  sta BG_TEMP+1
  lda 0,x
  sta BG_TEMP2
  lda 1,x
  sta BG_TEMP2+1
  lda MAPPER_BANK
  sta BG_SAVE_BANK
  lda #3
  sta MAPPER_BANK
  sta $5116
  lda BG_TEMP
  sta BG_X
  lda BG_TEMP+1
  sta BG_X+1
  lda BG_TEMP2
  sta BG_Y
  lda BG_TEMP2+1
  sta BG_Y+1
  lda #0
  sta BG_SAME
  lda BG_FORCE
  bne changed
  lda BG_OLD_W
  beq changed
  lda BG_PHASE_SHIFT
  beq exact_x
  lda BG_X
  eor BG_OLD_X
  and #$FE
  jmp compare_x
exact_x: lda BG_X
  eor BG_OLD_X
compare_x: bne changed
  lda BG_X+1
  cmp BG_OLD_X+1
  bne changed
  lda BG_Y
  cmp BG_OLD_Y
  bne changed
  lda BG_Y+1
  cmp BG_OLD_Y+1
  bne changed
  inc BG_SAME
changed:
  lda BG_ATTR_END
  sta PTR
  lda BG_ATTR_END+1
  sta PTR+1
  ldy #0
  lda #$A9
  sta (PTR),y
  lda BG_TILE_END
  sta PTR
  lda BG_TILE_END+1
  sta PTR+1
  lda #$A9
  sta (PTR),y
  lda #0
  sta BG_COUNT
  sta BG_WRITES
  sta BG_ERR
  sta BG_ATTR_END
  sta BG_TILE_END
  lda #$C0
  sta BG_ATTR_END+1
  lda #$C8
  sta BG_TILE_END+1
  lda BG_MAP_BANK
  sta MAPPER_BANK
  sta $5116
  jsr BG_PHASE
  lda BG_NEW_W
  cmp #10
  bcs invalid
  cmp #0
  beq invalid
  lda BG_NEW_H
  cmp #10
  bcs invalid
  cmp #0
  beq invalid
  sta BG_ROWS_LEFT
  lda BG_NEW_ROW
  sta BG_ROW
  lda #1
  sta BG_BUILD_MODE
  bne restore_bank
invalid: lda #1
  sta BG_ERR
  lda #0
  sta BG_BUILD_MODE
  lda #3
  sta MAPPER_BANK
  sta $5116
  lda #$60
  sta $C000
  sta $C800
restore_bank: lda BG_SAVE_BANK
  sta MAPPER_BANK
  sta $5116
  ldx BG_SAVE_X
  lda BG_ERR
  bne busy
  lda #$FF
  bne answer
busy: lda #0
answer: inx
  inx
  sta 0,x
  sta 1,x
  rts
END-CODE


CODE BG_PART_IMPL ( target-tile-count -- done )
  stx BG_SAVE_X
  lda BG_BUILD_MODE
  beq result
  lda 0,x
  cmp #112
  bcc limit
  lda #113
limit: sta BG_TARGET_COUNT
  lda MAPPER_BANK
  sta BG_SAVE_BANK
  jsr BG_BUILD_PART
  lda BG_SAVE_BANK
  sta MAPPER_BANK
  sta $5116
result: ldx BG_SAVE_X
  lda BG_PREPARED
  beq zero
  lda #$FF
zero: sta 0,x
  sta 1,x
  rts
END-CODE

\ Reserve the upcoming atomic commit. The conservative timed budget counts
\ emitted writes, columns already scheduled by STREAM, and the dirty queue.
\ On failure do not send the commit; retain the previous published state.
CODE BG_ARM_IMPL ( -- ok )
  lda ATOMIC
  beq no
  lda BG_STATE
  ora BG_ERR
  ora QREADY
  ora READY
  bne no
  lda BG_PREPARED
  beq no
  lda PEND
  and #$0A
  cmp #$0A
  beq two
  cmp #0
  beq none
  lda #156
  sta BG_TEMP2
  lda #112
  bne count
two: lda #100
  sta BG_TEMP2
  lda #56
  bne count
none: lda #200
  sta BG_TEMP2
  lda #112
count: cmp BG_COUNT
  bcc no
  lda BG_TEMP2
  cmp BG_WRITES
  bcc no
  lda #1
  sta BG_STATE
  lda #0
  sta BG_PREPARED
  lda #$FF
  bne answer
no: lda #0
answer: dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE

\ Fixed entry points: the helper is linked at A000 in PRG bank 90.
\ The game's ordinary bank 1 is restored before returning to its caller.
\ IRQ/NMI, their hooks, and the called engine helpers must be fixed below
\ A000 or at E000. The C000 window remains independent of this temporary bank.
CODE BG-RESET
  lda #$DA
  sta $5115
  jsr BG_RESET_IMPL
  lda #$81
  sta $5115
  rts
END-CODE
CODE BG-BEGIN ( x y -- ok )
  lda #$DA
  sta $5115
  jsr BG_BEGIN_IMPL
  lda #$81
  sta $5115
  rts
END-CODE
CODE BG-PART ( target-tile-count -- done )
  lda #$DA
  sta $5115
  jsr BG_PART_IMPL
  lda #$81
  sta $5115
  rts
END-CODE
CODE BG-ARM ( -- ok )
  lda #$DA
  sta $5115
  jsr BG_ARM_IMPL
  lda #$81
  sta $5115
  rts
END-CODE
: BG-PREPARE BG-BEGIN IF 70 BG-PART ELSE 0 THEN ;

\ Optional hook at IRQ bottomdone, before READY is marked committed.
\ At this point the visible playfield is finished. A bounded immediate-store
\ program writes attributes before the next NMI, then restores the mapping.
CODE BG_BOTTOM
  lda BG_STATE
  cmp #1
  bne done
  lda MAPPER_BANK
  pha
  lda #2
  sta $5104
  lda #3
  jsr RAM_ALIAS
  jsr $C000
  pla
  jsr RAM_ALIAS
  lda #1
  sta $5104
  lda #2
  sta BG_STATE
done: rts
END-CODE

\ Call at the beginning of the optional NMI hook, before sound. NT writes
\ run only after the bottom hook has published the matching attributes.
CODE BG_NMI
  lda BG_STATE
  cmp #2
  bne done
  lda LOADING
  bne done
  lda READY
  bne done
  lda #0
  sta $5105
  lda MAPPER_BANK
  pha
  lda #3
  jsr RAM_ALIAS
  jsr $C800
  lda #$55
  sta $5105
  lda #0
  sta $2006
  sta $2006
  sta $2005
  sta $2005
  \ Finish timed PPU writes before bookkeeping in the RAM alias.
  lda BG_X
  sta BG_OLD_X
  lda BG_X+1
  sta BG_OLD_X+1
  lda BG_Y
  sta BG_OLD_Y
  lda BG_Y+1
  sta BG_OLD_Y+1
  pla
  jsr RAM_ALIAS
  lda #0
  sta BG_STATE
  lda BG_NEW_COL
  sta BG_OLD_COL
  lda BG_NEW_ROW
  sta BG_OLD_ROW
  lda BG_NEW_W
  sta BG_OLD_W
  lda BG_NEW_H
  sta BG_OLD_H
  lda #0
  sta BG_FORCE
done: rts
END-CODE
: BG-INSTALL ['] BG_BOTTOM 2 + BG_IRQ_HOOK ! ;
DECIMAL
