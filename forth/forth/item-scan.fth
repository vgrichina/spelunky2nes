\ Fixed bank: scan the selected level data without losing banked callers.
HEX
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
  tay
  lda IG_COL
  jsr CELL_PTR
  bcc next
  ldy #0
  lda (PTR),y
  sta IG_SCAN_KIND
  tay
  lda $C540,y
  and #$22
  beq next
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
  bne result
flags: lda IG_R
  bne result
next: jmp loop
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
