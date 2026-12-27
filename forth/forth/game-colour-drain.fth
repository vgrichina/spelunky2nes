\ Bank 94, mapped at A000 once the whole sprite list is complete.
\ An offer is clipped before insertion and may use only an unused OAM slot.
  \ LIGHT-PIECES takes the clock at SEND_STAGE in the caves. Olmec
  \ takes his own because he has no cave light pass.
  lda LATE
  ldx OLMEC_RASTER
  beq caveClock
  sec
  sbc COLOUR_SCRATCH+35
  jmp budget
caveClock:
  sec
  sbc LASTLATE
budget:
  sta COLOUR_SCRATCH+34
  cmp #2
  bcs done
  lda #0
  sta COLOUR_SCRATCH+33
  sta COLOUR_SCRATCH+23
  lda #$FF
  sta COLOUR_SCRATCH+30
job:
  lda OAMNEXT
  beq finish
  ldx COLOUR_SCRATCH+32
  beq finish
  txa
  clc
  adc #8
  sta COLOUR_SCRATCH+32
  cpx OAMNEXT
  bcc job
  lda OAM,x
  sta COLOUR_SCRATCH+16
  lda OAM+1,x
  sta COLOUR_SCRATCH+17
  lda OAM+3,x
  sta FACING
  lda OAM+4,x
  sta SPRX
  lda OAM+5,x
  sta SPRX+1
  lda OAM+6,x
  sta SPRY
  lda OAM+7,x
  sta SPRY+1
  lda OAM+2,x
  and #$7F
  tax
  lda COLOUR_LO,x
  sta FRAMEPTR
  lda COLOUR_HI,x
  sta FRAMEPTR+1
  beq job
  ldy #0
seek:
  lda (FRAMEPTR),y
  cmp #$FF
  beq job
  cmp COLOUR_SCRATCH+17
  beq entry
  iny
  iny
  iny
  bne seek
  jmp job
entry:
  iny
  lda (FRAMEPTR),y
  tax
  iny
  lda (FRAMEPTR),y
  sta FRAMEPTR+1
  stx FRAMEPTR
  ldy #0
  lda (FRAMEPTR),y
  sta COLOUR_SCRATCH+22
  iny
group:
  lda (FRAMEPTR),y
  sta PIECES
  iny
  lda (FRAMEPTR),y
  beq resident
  sty COLOUR_SCRATCH+20
  jsr colourWindow
  ldy COLOUR_SCRATCH+20
  cmp #$FF
  beq skipGroup
resident:
  sta COLOUR_SCRATCH+21
  iny
  ldx #0
piece:
  lda (FRAMEPTR),y
  bpl down
  ldx #$FF
  bne yCoord
down:
  ldx #0
yCoord:
  clc
  adc SPRY
  sta TEMP
  txa
  adc SPRY+1
  bne skipY
  lda TEMP
  cmp #23
  bcc skipY
  cmp #215
  bcs skipY
  iny
  lda (FRAMEPTR),y
  ora COLOUR_SCRATCH+21
  sta COLOUR_SCRATCH+24
  iny
  lda (FRAMEPTR),y
  eor FACING
  sta COLOUR_SCRATCH+25
  iny
  lda (FRAMEPTR),y
  ldx #0
  bit FACING
  bvc xSign
  eor #$FF
  sec
  sbc #7
xSign:
  cmp #0
  bpl xCoord
  dex
xCoord:
  clc
  adc SPRX
  sta COLOUR_SCRATCH+26
  txa
  adc SPRX+1
  bne nextPiece
  ldx COLOUR_SCRATCH+23
  lda TEMP
  sta COLOUR_SCRATCH,x
  lda COLOUR_SCRATCH+24
  sta COLOUR_SCRATCH+1,x
  lda COLOUR_SCRATCH+25
  ora #$10
  sta COLOUR_SCRATCH+2,x
  lda COLOUR_SCRATCH+26
  sta COLOUR_SCRATCH+3,x
  inx
  inx
  inx
  inx
  stx COLOUR_SCRATCH+23
  bne nextPiece
skipY:
  iny
  iny
  iny
nextPiece:
  iny
  dec PIECES
  bne piece
  sty COLOUR_SCRATCH+20
  jsr insert
  ldy COLOUR_SCRATCH+20
  jmp groupDone
skipGroup:
  lda PIECES
  asl a
  asl a
  sec
  sty TEMP
  adc TEMP
  tay
groupDone:
  lda #0
  sta COLOUR_SCRATCH+23
  dec COLOUR_SCRATCH+22
  bne group
  jmp job

\ Only a CHR window whose slot is unused by the complete list may be lent.
colourWindow:
  lda COLOUR_SCRATCH+30
  cmp #$FF
  bne selected
  lda #0
  sta COLOUR_SCRATCH+28
  ldx #0
usedSlot:
  lda OAM+1,x
  and #1
  asl a
  asl a
  sta TEMP
  lda OAM+1,x
  .rep 6
  lsr a
  .end
  ora TEMP
  tay
  lda slotBits,y
  ora COLOUR_SCRATCH+28
  sta COLOUR_SCRATCH+28
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  bne usedSlot
  ldy #7
free:
  lda slotBits,y
  bit COLOUR_SCRATCH+28
  beq pick
  dey
  cpy #5
  bcs free
  lda #$FF
  rts
pick:
  lda slotBits,y
  ora WINDOW_LENT
  sta WINDOW_LENT
  ldx AREA_NUMBER
  lda COLOUR_CHR,x
  sta SPRITE_CHR_NEXT,y
  cpy #7
  beq encodeSlot
  sta SPRITE_BASE+1
encodeSlot:
  lda slotTiles,y
  sta COLOUR_SCRATCH+30
selected:
  rts
slotBits:
  .byte 1 2 4 8 16 32 64 128
slotTiles:
  .byte $00 $40 $80 $C0 $01 $41 $81 $C1

\ Insert ahead of the owner. Later owners were processed first, so their
\ entries can move without invalidating an outstanding owner's offset.
insert:
  lda COLOUR_SCRATCH+23
  beq inserted
  clc
  adc OAMNEXT
  bcs inserted
  ldx COLOUR_SCRATCH+32
  beq available
  cmp COLOUR_SCRATCH+32
  bcc available
  bne inserted
available:
  tay
  ldx OAMNEXT
  sta OAMNEXT
  lda COLOUR_SCRATCH+2
  and #$E3
  ora #4
  sta COLOUR_SCRATCH+2
shift:
  dey
  dex
  lda OAM,x
  sta OAM,y
  cpx COLOUR_SCRATCH+16
  bne shift
  txa
  tay
  ldx #0
overlay:
  lda COLOUR_SCRATCH,x
  sta OAM,y
  iny
  inx
  cpx COLOUR_SCRATCH+23
  bne overlay
  sty COLOUR_SCRATCH+16
  inc COLOUR_SCRATCH+33
inserted:
  rts

\ Existing marks travelled with their pieces. Register their final offsets
\ and merge the creature marks into the same scanline admission.
finish:
  lda COLOUR_SCRATCH+33
  beq done
  jsr BLINK_BEGIN
  ldx #0
marks:
  lda OAM+2,x
  and #$1C
  cmp #4
  beq markActor
  cmp #8
  bne next
  lda #BLINK_BACKGROUND
  bne boundary
markActor:
  lda #BLINK_ACTOR
boundary:
  pha
  txa
  tay
endSpan:
  iny
  iny
  iny
  iny
  cpy OAMNEXT
  beq register
  lda OAM+2,y
  and #$10
  bne endSpan
register:
  pla
  jsr BLINK_MARK
  tya
  tax
  jmp more
next:
  inx
  inx
  inx
  inx
more:
  cpx OAMNEXT
  bne marks
done:
  rts
