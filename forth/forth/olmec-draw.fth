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
7F04 CONSTANT BG_RECORDS        \ nine 4-byte records: NT hi/lo,tile,ExRAM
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
  jsr RAM_ALIAS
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
  jsr RAM_ALIAS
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

\ Unchanged pictures only need reapplication on streamed strips. This
\ avoids redoing every body attribute when the camera alone moves.
CODE BG_STREAMED
  lda PEND
  and #$14
  beq columns
  lda WROW
  jsr MOD30
  tay
  lda PEND
  and #4
  beq row2
  cpy ROWN
  beq yes
row2: lda PEND
  and #16
  beq columns
  cpy ROWN2
  beq yes
columns: lda PEND
  and #$0A
  beq no
  lda WCOL
  and #31
  tay
  lda PEND
  and #2
  beq col2
  cpy COLN
  beq yes
col2: lda PEND
  and #8
  beq no
  cpy COLN2
  beq yes
no: clc
  rts
yes: sec
  rts
END-CODE

\ Set three read pointers once for a packed phase row.
CODE BG_ROW_POINTERS
  lda BG_ENTRY
  clc
  adc BG_TILE_BASE
  sta PTR
  lda BG_ENTRY+1
  adc BG_TILE_BASE+1
  sta PTR+1
  lda BG_ENTRY
  and #1
  sta BG_PARITY
  lda BG_ENTRY+1
  lsr a
  sta BG_TEMP+1
  lda BG_ENTRY
  ror a
  clc
  adc BG_INDEX_BASE
  sta DEST
  lda BG_TEMP+1
  adc BG_INDEX_BASE+1
  sta DEST+1
  lda BG_DICT_BASE
  sta QADDR
  lda BG_DICT_BASE+1
  sta QADDR+1
  rts
END-CODE
CODE BG_READ_TILE
  ldy BG_INDEX
  lda (PTR),y
  sta TILE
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
  sta EXBYTE
  rts
END-CODE

\ Save a tile/attribute and its physical nametable address in the row buffer.
CODE BG_RECORD
  ldx BG_ROW_COUNT
  lda WCOL
  and #31
  ora BG_ROW_LO
  sta BG_RECORDS+1,x
  lda TILE
  sta BG_RECORDS+2,x
  lda EXBYTE
  sta BG_RECORDS+3,x
  inx
  inx
  inx
  inx
  stx BG_ROW_COUNT
  rts
END-CODE

\ Append one row. Y advances through the program bytes for the whole row,
\ rather than updating both 16-bit pointers for every tile.
CODE BG_APPEND_ROW
  lda BG_ROW_COUNT
  beq done
  lsr a
  lsr a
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
  jsr RAM_ALIAS
  lda BG_ATTR_END
  sta PTR
  lda BG_ATTR_END+1
  sta PTR+1
  ldx #0
  ldy #1
attrs: lda BG_RECORDS+3,x
  sta (PTR),y
  iny
  iny
  lda BG_RECORDS+1,x
  sta (PTR),y
  iny
  lda BG_ROW_HI
  ora #$5C
  sta (PTR),y
  iny
  iny
  inx
  inx
  inx
  inx
  cpx BG_ROW_COUNT
  bcc attrs
  dey
  tya
  clc
  adc PTR
  sta BG_ATTR_END
  lda PTR+1
  adc #0
  sta BG_ATTR_END+1
  lda BG_TILE_END
  sta DEST
  lda BG_TILE_END+1
  sta DEST+1
  ldx #0
  ldy #1
loop: cpx #0
  beq address
  lda BG_RECORDS+1,x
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
  lda BG_RECORDS+1,x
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
tile: lda BG_RECORDS+2,x
  sta (DEST),y
  iny
  iny
  lda #7
  sta (DEST),y
  iny
  iny
  iny
  lda BG_RECORDS+1,x
  clc
  adc #1
  sta BG_LAST
  inx
  inx
  inx
  inx
  cpx BG_ROW_COUNT
  bcc loop
  dey
  tya
  clc
  adc DEST
  sta BG_TILE_END
  lda DEST+1
  adc #0
  sta BG_TILE_END+1
  pla
  jsr RAM_ALIAS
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
  jsr RAM_ALIAS
  jmp newrow
newrow: lda #0
  sta BG_ROW_COUNT
  sta BG_INDEX
  jsr BG_ROW_VISIBLE
  bcc skip_new_row
  jsr BG_ROW_POINTERS
  lda BG_NEW_COL
  sta BG_COL
  lda BG_NEW_W
  sta BG_COLS_LEFT
  lda #0
  sta BG_FULL_ROW
  lda BG_NEW_COL
  sec
  sbc CTILE
  beq newtile
  cmp #33
  bcs newtile
  clc
  adc BG_NEW_W
  cmp #34
  bcs newtile
  lda COLS
  asl a
  sec
  sbc BG_NEW_COL
  cmp BG_NEW_W
  bcc newtile
  inc BG_FULL_ROW
newtile: lda BG_COL
  sta WCOL
  lda BG_FULL_ROW
  bne read_tile
  jsr BG_VISIBLE
  bcc newnext
read_tile: lda BG_SAME
  beq changed_tile
  jsr BG_STREAMED
  bcc newnext
changed_tile: jsr BG_READ_TILE
  jsr BG_RECORD
newnext: inc BG_COL
  inc BG_INDEX
  dec BG_COLS_LEFT
  bne newtile
  jsr BG_APPEND_ROW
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
begin_restore: lda #2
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
scan_old_row: lda BG_OLD_COL
  sta BG_COL
  lda BG_OLD_W
  sta BG_COLS_LEFT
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
old_visible: lda BG_COL
  sta WCOL
  jsr BG_VISIBLE
  bcc oldnext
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
  jsr RAM_ALIAS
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
  jsr RAM_ALIAS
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
  lda BG_X
  cmp BG_OLD_X
  bne changed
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
  jsr RAM_ALIAS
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
  jsr RAM_ALIAS
  lda #$60
  sta $C000
  sta $C800
restore_bank: lda BG_SAVE_BANK
  jsr RAM_ALIAS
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
  jsr RAM_ALIAS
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
  lda #150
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
