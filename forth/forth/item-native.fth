\ Bank 20 native item scans.
HEX
CODE IG-NEXT-REST ( -- slot|-1 )
  stx IG_TMP
  ldy #0
loop: cpy IG_COUNT
  bcs none
  ldx IG_ORDER,y
  lda OSTATUS,x
  and #$91
  cmp #$11
  beq found
  iny
  bne loop
none: lda #0
  sta IG_REST_TODO
  lda #$FF
  tay
  bne result
found: lda OSTATUS,x
  and #$EF
  sta OSTATUS,x
  txa
  ldy #0
result: ldx IG_TMP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE IG-CLEAR-BLAST-HITS
  stx IG_TMP
  lda IG_BLAST_BIT
  eor #$FF
  sta IG_R
  ldy #0
loop: cpy IG_COUNT
  bcs done
  ldx IG_ORDER,y
  lda OSTATUS,x
  and #$88
  bne next
  lda OHP,x
  and IG_R
  sta OHP,x
next: iny
  bne loop
done:
  ldx IG_TMP
  rts
END-CODE
\ Build the short row order. IG_ROW is the centre row, clamped to bounds.
CODE IG_TERRAIN_ROWS
  stx IG_TMP
  lda IG_X1
  sec
  sbc IG_X0
  clc
  adc #1
  sta IG_SPEED
  lda IG_Y1
  sec
  sbc IG_Y0
  clc
  adc #1
  sta IG_SPEED+1
  sta $5205
  lda IG_SPEED
  sta $5206
  ldx IG_SLOT
  lda $5205
  sta OTIMERH,x
  lda IG_ROW
  sta IG_X
  ldy #1
  sty IG_R
loop: cpy IG_SPEED+1
  bcs done
  lda IG_ROW
  sec
  sbc IG_R
  bcc lower
  cmp IG_Y0
  bcc lower
  sta IG_X,y
  iny
lower: cpy IG_SPEED+1
  bcs done
  lda IG_ROW
  clc
  adc IG_R
  cmp IG_Y1
  bcc store
  bne next
store: sta IG_X,y
  iny
next: inc IG_R
  jmp loop
done: lda #4
  sta IG_TERRAIN_LEFT
  ldx IG_TMP
  rts
END-CODE
\ Return whether this explosion has remaining visible terrain work.
CODE IG-TERRAIN-BOUNDS ( -- flag )
  stx IG_TMP
  ldx IG_SLOT
  lda OTIMERH,x
  beq visible
  cmp OTIMERL,x
  beq no
visible: jsr OBJECT_VISIBLE
  beq no
  lda OXL,x
  sec
  sbc #24
  pha
  lda OXH,x
  sbc #0
  tay
  pla
  jsr PIXEL_CELL
  cmp #$FF
  bne left
  lda #0
left: sta IG_X0
  lda OXL,x
  clc
  adc #23
  pha
  lda OXH,x
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  cmp COLS
  bcc right
  lda COLS
  sec
  sbc #1
right: sta IG_X1
  cmp IG_X0
  bcc no
  lda OYL,x
  sec
  sbc #22
  pha
  lda OYH,x
  sbc #0
  tay
  pla
  jsr PIXEL_CELL
  cmp #$FF
  bne top
  lda #0
top: sta IG_Y0
  lda OYL,x
  clc
  adc #21
  pha
  lda OYH,x
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  cmp ROWS
  bcc bottom
  lda ROWS
  sec
  sbc #1
bottom: sta IG_Y1
  cmp IG_Y0
  bcc no
  lda OYL,x
  ldy OYH,x
  jsr PIXEL_CELL
  cmp IG_Y0
  bcs centremax
  lda IG_Y0
centremax: cmp IG_Y1
  bcc centre
  lda IG_Y1
centre: sta IG_ROW
  ldx IG_TMP
  jsr IG_TERRAIN_ROWS
  lda #$FF
  bne result
no: ldx IG_TMP
  lda #0
result: dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE
\ All H8a boxes extend at most 12 pixels from their origin. Expand the
\ query once, then reject distant origins before building an exact box.
CODE IG-COARSE-BOX
  stx IG_TMP
  ldx #0
loop: lda BOX2,x
  sec
  sbc #12
  sta IG_X0,x
  lda BOX2+1,x
  sbc #0
  bpl low
  lda #0
  sta IG_X0,x
low: sta IG_X0+1,x
  lda SIZE2,x
  clc
  adc #12
  adc BOX2,x
  sta IG_Y0,x
  lda BOX2+1,x
  adc #0
  sta IG_Y0+1,x
  inx
  inx
  cpx #4
  bcc loop
  ldx IG_TMP
  rts
END-CODE
CODE IG_BOX_CANDIDATE \ X=slot, A=exact overlap or 0; preserves slot
  lda OXL,x
  cmp IG_X0
  lda OXH,x
  sbc IG_X0+1
  bcc no
  lda OXL,x
  cmp IG_Y0
  lda OXH,x
  sbc IG_Y0+1
  bcs no
  lda OYL,x
  cmp IG_X1
  lda OYH,x
  sbc IG_X1+1
  bcc no
  lda OYL,x
  cmp IG_Y1
  lda OYH,x
  sbc IG_Y1+1
  bcs no
  stx IG_R
  lda #$FC
  sta ITEM_OFFSET
  sta ITEM_OFFSET+1
  lda OTYPE,x
  cmp #IT_JAR
  bne chunk
  lda #$FA
  sta ITEM_OFFSET+1
  bne box
chunk: cmp #IT_GOLDCHUNK
  bne explosion
  lda #$FE
  bne both
explosion: cmp #IT_EXPLOSION
  bne box
  lda #$F4
both: sta ITEM_OFFSET
  sta ITEM_OFFSET+1
box: jsr ITEM_BOX
  jsr BOX_TOUCH
  ldx IG_R
  rts
no: lda #0
  rts
END-CODE
\ Find the next hit in creation order. BOX2/SIZE2 are the blast frame.
CODE IG-NEXT-BLAST ( -- slot|-1 )
  stx IG_TMP
loop: ldy IG_J
  cpy IG_LOOT
  bcs none
  inc IG_J
  ldx IG_ORDER,y
  cpx IG_SLOT
  beq loop
  lda OTYPE,x
  beq loop
  cmp #IT_EXPLOSION
  beq loop
  lda OSTATUS,x
  and #$88
  bne loop
  lda OHP,x
  and IG_BLAST_BIT
  bne loop
  jsr IG_BOX_CANDIDATE
  cmp #0
  beq loop
  lda OHP,x
  ora IG_BLAST_BIT
  sta OHP,x
  txa
  ldy #0
  beq result
none: lda #$FF
  tay
result: ldx IG_TMP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE IG-NEXT-WHIP ( -- slot|-1 )
  stx IG_TMP
loop: ldy IG_J
  cpy IG_COUNT
  bcs none
  inc IG_J
  ldx IG_ORDER,y
  lda OTYPE,x
  beq loop
  cmp #IT_EXPLOSION
  beq loop
  lda OSTATUS,x
  and #$C8
  bne loop
  jsr IG_BOX_CANDIDATE
  cmp #0
  beq loop
  lda OSTATUS,x
  ora #$40
  sta OSTATUS,x
  txa
  ldy #0
  beq result
none: lda #$FF
  tay
result: ldx IG_TMP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE IG-NEXT-TREASURE ( -- slot|-1 )
  stx IG_TMP
loop: ldy IG_J
  cpy IG_COUNT
  bcs none
  inc IG_J
  ldx IG_ORDER,y
  lda OSTATUS,x
  bmi loop
  lda OHOLDER,x
  bne loop
  lda OTYPE,x
  cmp #IT_GOLDCHUNK
  beq box
  cmp #IT_GOLDNUGGET
  beq box
  cmp #IT_GOLDBAR
  bcc loop
  cmp #IT_RUBYBIG+1
  bcs loop
box: jsr IG_BOX_CANDIDATE
  cmp #0
  beq loop
  txa
  ldy #0
  beq result
none: lda #$FF
  tay
result: ldx IG_TMP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
\ Exact near bounds for the pickup candidate, before testing its map cell.
CODE IG-NEXT-PICK ( -- slot|-1 )
  stx IG_TMP
loop: ldy IG_J
  cpy IG_COUNT
  bcs none
  inc IG_J
  ldx IG_ORDER,y
  lda OSTATUS,x
  bmi loop
  lda OHOLDER,x
  bne loop
  lda OTYPE,x
  cmp #IT_ROCK
  beq xdist
  cmp #IT_JAR
  beq xdist
  cmp #IT_SKULL
  beq xdist
  cmp #IT_BOMB
  bne loop
xdist: lda OXL,x
  sec
  sbc H_X
  sta IG_R
  lda OXH,x
  sbc H_X+1
  beq xpos
  cmp #$FF
  bne loop
  lda #0
  sec
  sbc IG_R
  bcc xbound
  bcs loop
xpos: lda IG_R
xbound: cmp #13
  bcs loop
  lda OYL,x
  sec
  sbc H_Y
  sta IG_R
  lda OYH,x
  sbc H_Y+1
  beq ypos
  cmp #$FF
  bne loop
  lda #0
  sec
  sbc IG_R
  bcc ybound
  bcs loop
ypos: lda IG_R
ybound: cmp #11
  bcs loop
  txa
  ldy #0
  beq result
none: lda #$FF
  tay
result: ldx IG_TMP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
\ Compact the creation order in place and return each slot to free.
CODE IG-NEXT-REMOVED ( -- slot|-1 )
  stx IG_TMP
loop: ldy IG_I
  cpy IG_COUNT
  bcs done
  inc IG_I
  ldx IG_ORDER,y
  lda OTYPE,x
  beq loop
  lda OSTATUS,x
  bmi removed
  txa
  ldy IG_J
  sta IG_ORDER,y
  inc IG_J
  jmp loop
removed: txa
  ldy #0
  beq result
done: lda IG_J
  sta IG_COUNT
  lda #$FF
  tay
result: ldx IG_TMP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
DECIMAL
