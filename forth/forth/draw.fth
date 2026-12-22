\ SFRM frame records are n followed by n (dy,tile,attr,dx) pieces.
\ Offsets are relative to the frame section; positions are relative to the object's origin.
HEX
C000 CONSTANT FRAME_DATA
660 CONSTANT DRAWX
662 CONSTANT DRAWY
664 CONSTANT SHIFTX
665 CONSTANT SHIFTY
666 CONSTANT BASEY
668 CONSTANT FLIPX
66A CONSTANT FRAMEBANK
CODE GET_FRAME
  ldy #15
  lda (OBJ),y
  cmp FRAME_DATA
  bcs invalid
  asl a
  tay
  bcs upper
  lda FRAME_DATA+1,y
  clc
  adc #<FRAME_DATA
  sta FRAMEPTR
  lda FRAME_DATA+2,y
  jmp high
upper: lda FRAME_DATA+$101,y
  clc
  adc #<FRAME_DATA
  sta FRAMEPTR
  lda FRAME_DATA+$102,y
high:
  adc #>FRAME_DATA
  sta FRAMEPTR+1
  ldy #0
  lda (FRAMEPTR),y
  sta PIECES
  lda #1
  sta OFFSET
  rts
invalid: lda #0
  sta PIECES
  rts
END-CODE
CODE RELATIVE_ORIGIN
  ldy #2
  lda (OBJ),y
  sec
  sbc CAMX
  sta SPRX
  iny
  lda (OBJ),y
  sbc CAMX+1
  sta SPRX+1
  iny
  lda (OBJ),y
  sec
  sbc CAMY
  sta SPRY
  iny
  lda (OBJ),y
  sbc CAMY+1
  sta SPRY+1
  lda SPRY
  clc
  adc #23
  sta SPRY
  bcc facing
  inc SPRY+1
facing: ldy #14
  lda (OBJ),y
  and #1
  .rep 6
  asl a
  .end
  sta FACING
  rts
END-CODE
CODE PUT_PIECE \ carry set when OAM is full
  ldy OFFSET
  lda (FRAMEPTR),y
  ldx #0
  cmp #0
  bpl ysign
  dex
ysign: clc
  adc SPRY
  sta TEMP
  txa
  adc SPRY+1
  bne skip
  lda TEMP
  cmp #23
  bcc skip
  cmp #215
  bcs skip
  ldx OAMNEXT
  sta OAM,x
  iny
  lda (FRAMEPTR),y
  sta OAM+1,x
  iny
  lda (FRAMEPTR),y
  eor FACING
  sta OAM+2,x
  iny
  lda (FRAMEPTR),y
  bit FACING
  bvc xsign
  eor #$FF
  sec
  sbc #7
xsign: ldy #0
  cmp #0
  bpl addx
  dey
addx: clc
  adc SPRX
  sta OAM+3,x
  tya
  adc SPRX+1
  bne skip
  inx
  inx
  inx
  inx
  stx OAMNEXT
  beq full
skip: lda OFFSET
  clc
  adc #4
  sta OFFSET
  clc
  rts
full: sec
  rts
END-CODE

\ Origin-aligned single pieces are common. The host's optional three-page
\ table marks them; all other frames still follow the original SFRM records.
CODE DRAW_SIMPLE \ Y is frame number, returns carry if OAM full
  sty TILEBYTE
  ldy #4
  lda (OBJ),y
  sec
  sbc BASEY
  sta TEMP
  iny
  lda (OBJ),y
  sbc BASEY+1
  bne skip
  lda TEMP
  cmp #23
  bcc skip
  cmp #215
  bcs skip
  ldx OAMNEXT
  sta OAM,x
  ldy #14
  lda (OBJ),y
  and #1
  bne flipped
  sta FACING
  ldy #2
  lda (OBJ),y
  sec
  sbc CAMX
  sta OAM+3,x
  iny
  lda (OBJ),y
  sbc CAMX+1
  bne skip
  beq tile
flipped: lda #$40
  sta FACING
  ldy #2
  lda (OBJ),y
  sec
  sbc FLIPX
  sta OAM+3,x
  iny
  lda (OBJ),y
  sbc FLIPX+1
  bne skip
tile: ldy TILEBYTE
  lda $DE00,y
  sta OAM+1,x
  lda $DF00,y
  eor FACING
  sta OAM+2,x
  inx
  inx
  inx
  inx
  stx OAMNEXT
  beq full
skip: clc
  rts
full: sec
  rts
END-CODE

CODE DRAW_OBJECTS
  lda FRAMEBANK
  sta $5116
  lda CAMY
  sec
  sbc #23
  sta BASEY
  lda CAMY+1
  sbc #0
  sta BASEY+1
  lda CAMX
  clc
  adc #8
  sta FLIPX
  lda CAMX+1
  adc #0
  sta FLIPX+1
  lda #0
  sta OAMNEXT
  lda ROTATE
  sta LOOPID
  lda #64
  sta LOOPCOUNT
loop: lda LOOPID
  jsr SELECT_OBJ
  ldy #0
  lda (OBJ),y
  beq next
  iny
  lda (OBJ),y
  and #1
  beq next
  ldy #15
  lda (OBJ),y
  cmp FRAME_DATA
  bcs next
  tay
  lda $DD00,y
  beq complex
  jsr DRAW_SIMPLE
  bcs done
  bcc next
complex: jsr RELATIVE_ORIGIN
  jsr GET_FRAME
  lda PIECES
  beq next
piece: jsr PUT_PIECE
  bcs done
  dec PIECES
  bne piece
next: inc LOOPID
  lda LOOPID
  and #63
  sta LOOPID
  dec LOOPCOUNT
  bne loop
  ldx OAMNEXT
  lda #$F8
hide: sta OAM,x
  inx
  inx
  inx
  inx
  bne hide
done: lda #$82
  sta $5116
  lda CAMX
  sta DRAWX
  lda CAMX+1
  sta DRAWX+1
  lda CAMY
  sta DRAWY
  lda CAMY+1
  sta DRAWY+1
  lda #1
  sta OAMREADY
  rts
END-CODE
CODE DRAW-OBJECTS
  stx XS
  jsr DRAW_OBJECTS
  ldx XS
  rts
END-CODE

CODE SHIFT-OBJECTS \ intermediate picture: keep previous priority, translate its OAM
  stx XS
  lda DRAWX
  sec
  sbc CAMX
  sta SHIFTX
  lda DRAWY
  sec
  sbc CAMY
  sta SHIFTY
  lda SHIFTX
  ora SHIFTY
  beq unchanged
  ldx #0
loop: lda OAM,x
  cmp #$F8
  beq next
  clc
  adc SHIFTY
  cmp #23
  bcc hide
  cmp #215
  bcs hide
  sta OAM,x
  lda SHIFTX
  bmi left
  clc
  adc OAM+3,x
  bcs hide
  bcc save
left: clc
  adc OAM+3,x
  bcc hide
save: sta OAM+3,x
  jmp next
hide: lda #$F8
  sta OAM,x
next: inx
  inx
  inx
  inx
  bne loop
done: lda #1
  sta OAMREADY
unchanged: ldx XS
  rts
END-CODE

DECIMAL
