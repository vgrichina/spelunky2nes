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

CODE FRAME_SAFE \ X slot, Y frame; full piece bounds (both facings).
  lda #0
  sta SAFEPIECE
  lda SPRX+1
  ora SPRY+1
  bne done
  lda SPRX
  cmp $CF00,y
  bcc done
  cmp $D000,y
  bcc vertical
  bne done
vertical: lda SPRY
  cmp $D100,y
  bcc done
  cmp $D200,y
  bcc safe
  bne done
safe: inc SAFEPIECE
done: rts
END-CODE
CODE PUT_PRECOMP \ dy in A, dx/tile/attribute prepared, carry if full.
  ldx OAMNEXT
  ldy SAFEPIECE
  bne inner
  ldy #0
  cmp #0
  bpl ysign
  dey
ysign: clc
  adc SPRY
  sta TEMP
  tya
  adc SPRY+1
  bne skip
  lda TEMP
  cmp #23
  bcc skip
  cmp #215
  bcs skip
  sta OAM,x
  lda PIECEDX
  ldy #0
  cmp #0
  bpl xsign
  dey
xsign: clc
  adc SPRX
  sta OAM+3,x
  tya
  adc SPRX+1
  bne skip
  jmp tile
inner: clc
  adc SPRY
  sta OAM,x
  lda PIECEDX
  clc
  adc SPRX
  sta OAM+3,x
tile: lda PIECETILE
  sta OAM+1,x
  lda PIECEATTR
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
CODE DRAW_PRECOMP
  jsr RELATIVE_ORIGIN
  ldy OFRAME,x
  jsr FRAME_SAFE
  lda $D500,y
  bit FACING
  bvc first
  lda $D600,y
first: sta PIECEDX
  lda $DE00,y
  sta PIECETILE
  lda $DF00,y
  sta PIECEATTR
  lda $D400,y
  jsr PUT_PRECOMP
  bcs full
  lda PIECES
  cmp #2
  bne done
  ldx LOOPID
  ldy OFRAME,x
  lda $D800,y
  bit FACING
  bvc second
  lda $D900,y
second: sta PIECEDX
  lda $DA00,y
  sta PIECETILE
  lda $DB00,y
  sta PIECEATTR
  lda $D700,y
  jmp PUT_PRECOMP
done: clc
  rts
full: sec
  rts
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
  lda ROTATE
  sta LOOPID
  lda #64
  sta LOOPCOUNT
loop: ldx LOOPID
  lda OTYPE,x
  beq next
  lda OFL,x
  and #5
  cmp #1
  bne next
  lda OFRAME,x
  cmp FRAME_DATA
  bcs next
  tay
  lda $DD00,y
  bpl precompiled
  jsr DRAW_SIMPLE
  bcs done
  bcc next
precompiled: lda $D300,y
  beq complex
  sta PIECES
  jsr DRAW_PRECOMP
  bcs done
  bcc next
complex: jsr RELATIVE_ORIGIN
  ldy OFRAME,x
  jsr FRAME_SAFE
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
