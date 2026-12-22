\ SFRM frame records are n followed by n (dy,tile,attr,dx) pieces.
\ Offsets are relative to the frame section; positions are relative to the object's origin.
HEX
C000 CONSTANT FRAME_DATA
666 CONSTANT BASEY
668 CONSTANT FLIPX
66A CONSTANT FRAMEBANK
63C CONSTANT SAFEPIECE
63F CONSTANT PIECEATTR
642 CONSTANT PIECETILE
63A CONSTANT PIECEDX
CODE GET_FRAME
  lda OFRAME,x
  cmp FRAME_DATA
  bcs invalid
  tay
  lda FACING
  beq raw
  lda $DD00,y
  and #15
  ora $DC00,y
  beq raw
  lda $DC00,y
  sta FRAMEPTR
  lda $DD00,y
  and #15
  ora #$C0
  sta FRAMEPTR+1
  lda #0
  sta FACING
  jmp count
raw: tya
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
count: ldy #0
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
  lda OXL,x
  sec
  sbc CAMX
  sta SPRX
  lda OXH,x
  sbc CAMX+1
  sta SPRX+1
  lda OYL,x
  sec
  sbc BASEY
  sta SPRY
  lda OYH,x
  sbc BASEY+1
  sta SPRY+1
  lda OFACE,x
  and #1
  beq face
  lda #$40
face: sta FACING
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
  ldx SAFEPIECE
  bne ysafe
  cmp #0
  bne skip
  lda TEMP
  cmp #23
  bcc skip
  cmp #215
  bcs skip
ysafe: lda TEMP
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
  ldy #0
  bit FACING
  bvc xsign
  cmp #$80
  bcc mirrorneg
  cmp #$F9
  bcc mirror
mirrorneg: dey
mirror: eor #$FF
  sec
  sbc #7
  jmp addx
xsign: cmp #0
  bpl addx
  dey
addx: clc
  adc SPRX
  sta OAM+3,x
  tya
  adc SPRX+1
  ldy SAFEPIECE
  bne xsafe
  cmp #0
  bne skip
xsafe: inx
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
CODE DRAW_SIMPLE \ X is object slot, Y is frame
  sty TILEBYTE
  lda OYL,x
  sec
  sbc BASEY
  sta TEMP
  lda OYH,x
  sbc BASEY+1
  bne skip
  lda TEMP
  cmp #23
  bcc skip
  cmp #215
  bcs skip
  ldy OAMNEXT
  sta OAM,y
  lda OFACE,x
  and #1
  bne flipped
  sta FACING
  lda OXL,x
  sec
  sbc CAMX
  sta OAM+3,y
  lda OXH,x
  sbc CAMX+1
  bne skip
  beq tile
flipped: lda #$40
  sta FACING
  lda OXL,x
  sec
  sbc FLIPX
  sta OAM+3,y
  lda OXH,x
  sbc FLIPX+1
  bne skip
tile: ldx TILEBYTE
  lda $DE00,x
  sta OAM+1,y
  lda $DF00,x
  eor FACING
  sta OAM+2,y
  iny
  iny
  iny
  iny
  sty OAMNEXT
  beq full
skip: clc
  rts
full: sec
  rts
END-CODE

CODE FRAME_SAFE \ Y frame. A=1 interior, 0 clipped; carry means wholly outside.
  lda #0
  sta SAFEPIECE
  lda SPRX+1
  ora SPRY+1
  bne high
  lda SPRX
  cmp $CF00,y
  bcc clipped
  cmp $D000,y
  bcc vertical
  bne clipped
vertical: lda SPRY
  cmp $D100,y
  bcc clipped
  cmp $D200,y
  bcc safe
  bne clipped
safe: lda #1
  sta SAFEPIECE
  clc
  rts
high: lda SPRX+1
  beq yhigh
  cmp #$FF
  beq negative_x
  cmp #1
  bne reject
  lda SPRX
  cmp $CF00,y
  bcs reject
  bcc yhigh
negative_x: lda SPRX
  cmp $D000,y
  bcc reject
  beq reject
yhigh: lda SPRY+1
  beq clipped
  cmp #$FF
  beq negative_y
  cmp #1
  bne reject
  lda $D100,y
  sec
  sbc #65
  bcc reject
  cmp SPRY
  bcc reject
  bcs clipped
negative_y: lda $D200,y
  clc
  adc #65
  bcs reject
  sta TEMP
  lda SPRY
  cmp TEMP
  bcc reject
clipped: lda #0
  clc
  rts
reject: lda #0
  sec
  rts
END-CODE
CODE CLIP_PRECOMP \ A = dy, PIECEDX = dx; preserves Y frame.
  cmp #0
  bmi ynegative
  clc
  adc SPRY
  sta TEMP
  lda SPRY+1
  adc #0
  jmp ycheck
ynegative: clc
  adc SPRY
  sta TEMP
  lda SPRY+1
  adc #$FF
ycheck: bne skip
  lda TEMP
  cmp #23
  bcc skip
  cmp #215
  bcs skip
  lda PIECEDX
  bmi xnegative
  clc
  adc SPRX
  sta PIECEDX
  lda SPRX+1
  adc #0
  jmp xcheck
xnegative: clc
  adc SPRX
  sta PIECEDX
  lda SPRX+1
  adc #$FF
xcheck: bne skip
  clc
  rts
skip: sec
  rts
END-CODE
CODE DRAW_PRECOMP
  \ The common frame can go directly to the interior writer. Keep high
  \ coordinates for the clipped case; they need not be read again there.
  lda OXL,x
  sec
  sbc CAMX
  sta SPRX
  lda OXH,x
  sbc CAMX+1
  sta SPRX+1
  lda OYL,x
  sec
  sbc BASEY
  sta SPRY
  lda OYH,x
  sbc BASEY+1
  sta SPRY+1
  lda OFACE,x
  and #1
  beq face
  lda #$40
face: sta FACING
  lda SPRX+1
  ora SPRY+1
  bne high_bounds
  lda SPRX
  cmp $CF00,y
  bcc clipped_set
  cmp $D000,y
  bcc ybounds
  bne clipped_set
ybounds: lda SPRY
  cmp $D100,y
  bcc clipped_set
  cmp $D200,y
  bcc fast
  bne clipped_set
fast: lda #1
  sta SAFEPIECE
  ldx OAMNEXT
  lda $D400,y
  clc
  adc SPRY
  sta OAM,x
  lda $DE00,y
  sta OAM+1,x
  lda $DF00,y
  eor FACING
  sta OAM+2,x
  lda $D500,y
  bit FACING
  bvc fast_first
  lda $D600,y
fast_first: clc
  adc SPRX
  sta OAM+3,x
  cpx #252
  beq single
  lda PIECES
  cmp #2
  bne single
  \ A second piece fits. Both are inside the bounds, so emit the pair
  \ with one OAM-index update and no intermediate pointer writes.
  lda $D700,y
  clc
  adc SPRY
  sta OAM+4,x
  lda $DA00,y
  sta OAM+5,x
  lda $DB00,y
  eor FACING
  sta OAM+6,x
  lda $D800,y
  bit FACING
  bvc fast_second
  lda $D900,y
fast_second: clc
  adc SPRX
  sta OAM+7,x
  txa
  clc
  adc #8
  jmp store
single: txa
  clc
  adc #4
store: sta OAMNEXT
  beq full
  bne done
high_bounds: jsr FRAME_SAFE
  bcs done
  beq clipped
  bne fast
clipped_set: lda #0
  sta SAFEPIECE
clipped: lda $D500,y
  bit FACING
  bvc clip_first
  lda $D600,y
clip_first: sta PIECEDX
  lda $D400,y
  jsr CLIP_PRECOMP
  bcs clip_next
  ldx OAMNEXT
  lda TEMP
  sta OAM,x
  lda $DE00,y
  sta OAM+1,x
  lda $DF00,y
  eor FACING
  sta OAM+2,x
  lda PIECEDX
  sta OAM+3,x
  inx
  inx
  inx
  inx
  stx OAMNEXT
  beq full
clip_next: lda PIECES
  cmp #2
  bne done
  lda $D800,y
  bit FACING
  bvc clip_second
  lda $D900,y
clip_second: sta PIECEDX
  lda $D700,y
  jsr CLIP_PRECOMP
  bcs done
  ldx OAMNEXT
  lda TEMP
  sta OAM,x
  lda $DA00,y
  sta OAM+1,x
  lda $DB00,y
  eor FACING
  sta OAM+2,x
  lda PIECEDX
  sta OAM+3,x
  inx
  inx
  inx
  inx
  stx OAMNEXT
  beq full
done: clc
  rts
full: sec
  rts
END-CODE

CODE HIDE_SLOTS
  .rep 64
  sta OAM+I*4
  .end
  rts
END-CODE
CODE HIDE_REMAINDER \ X first unused OAM byte (multiple of four)
  txa
  lsr a
  lsr a
  sta TEMP
  asl a
  clc
  adc TEMP
  clc
  adc #<HIDE_SLOTS
  sta PTR
  lda #>HIDE_SLOTS
  adc #0
  sta PTR+1
  lda #$F8
  jmp (PTR)
END-CODE

CODE DRAW_OBJECTS
  lda FRAMEBANK
  sta MAPPER_BANK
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
  lda #64
  sta LOOPCOUNT
  ldx ROTATE
loop: lda OTYPE,x
  bne object
  txa
  and #3
  bne next
  txa
  clc
  adc #4
  cmp LOOPCOUNT
  bcc group
  bne next
group: lda OTYPE+1,x
  ora OTYPE+2,x
  ora OTYPE+3,x
  bne next
  txa
  clc
  adc #4
  tax
  jmp check_end
object:
  lda OFL,x
  and #5
  cmp #1
  bne next
  lda OFRAME,x
  cmp FRAME_DATA
  bcs next
  tay
  stx LOOPID
  lda $DD00,y
  bpl precompiled
  jsr DRAW_SIMPLE
  bcs done
  bcc drawn
precompiled: lda $D300,y
  beq complex
  sta PIECES
  jsr DRAW_PRECOMP
  bcs done
  bcc drawn
complex: jsr RELATIVE_ORIGIN
  ldy OFRAME,x
  jsr FRAME_SAFE
  bcs drawn
  jsr GET_FRAME
  lda PIECES
  beq drawn
piece: jsr PUT_PIECE
  bcs done
  dec PIECES
  bne piece
drawn: ldx LOOPID
next: inx
check_end: cpx LOOPCOUNT
  bne loop
  lda LOOPCOUNT
  cmp #64
  bne hide
  lda ROTATE
  beq hide
  sta LOOPCOUNT
  ldx #0
  jmp loop
hide: ldx OAMNEXT
  jsr HIDE_REMAINDER
done: jsr SELECT_DATA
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

DECIMAL
