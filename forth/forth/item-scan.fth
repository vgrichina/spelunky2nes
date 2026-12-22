\ Fixed bank: scan the selected level data without losing banked callers.
HEX
CODE IG_SCAN_CELL \ IG_COL, IG_ROW: A = $22 and its flags, + $10 if it can break and spikes stand on it; IG_SCAN_KIND, IG_SIDE = its LOOK
  ldy IG_ROW
  lda IG_COL
  jsr CELL_PTR
  bcc none
  ldy #0
  lda (PTR),y
  sta IG_SCAN_KIND
  tay
  lda $C540,y
  and #$22
  beq none
  sta IG_R
  jsr LOOK_PTR
  ldy #0
  lda (PTR),y
  sta IG_SIDE
  lda IG_R
  and #2
  beq flags
  ldy IG_ROW
  beq flags
  dey
  lda IG_COL
  jsr CELL_PTR
  bcc flags
  ldy #0
  lda (PTR),y
  tay
  lda $C540,y
  and #$10
  ora IG_R
  rts
flags: lda IG_R
  rts
none: lda #0
  rts
END-CODE
CODE IG-CELL ( -- flags|0 ) \ of the cell IG_COL, IG_ROW
  stx IG_TMP
  lda MAPPER_BANK
  pha
  jsr SELECT_DATA
  jsr IG_SCAN_CELL
  sta IG_R
  pla
  jsr IG_BANK
  ldx IG_TMP
  dex
  dex
  lda IG_R
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE IG-NEXT-EDIT ( -- flags|0 )
  stx IG_TMP
  lda MAPPER_BANK
  pha
  jsr SELECT_DATA
loop: lda IG_TERRAIN_LEFT
  beq done
  ldx IG_SLOT
  lda OTIMERL,x
  cmp OTIMERH,x
  bcs done
  inc OTIMERL,x
  dec IG_TERRAIN_LEFT
  ldy #0
divide: cmp IG_SPEED
  bcc cell
  sbc IG_SPEED
  iny
  bne divide
cell: clc
  adc IG_X0
  sta IG_COL
  lda IG_X,y
  sta IG_ROW
  jsr IG_SCAN_CELL
  beq loop
  bne result
done: lda #0
result: sta IG_R
  pla
  jsr IG_BANK
  ldx IG_TMP
  dex
  dex
  lda IG_R
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
DECIMAL
