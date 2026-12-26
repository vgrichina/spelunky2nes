\ Native blast impulses. The order of RNG draws follows world.blast.
DECIMAL
CODE IG_BLAST_IMPULSE_REG \ X=hit slot
  lda #3
  jsr IG_ROLL_REG
  clc
  adc #4
  sta IG_CONTACT
  ldy IG_SLOT
  lda OXL,x
  cmp OXL,y
  lda OXH,x
  sbc OXH,y
  bcc left
  lda OVXH,x
  clc
  adc IG_CONTACT
  jmp save
left: lda OVXH,x
  sec
  sbc IG_CONTACT
save: sta OVXH,x
  lda OYL,x
  cmp OYL,y
  lda OYH,x
  sbc OYH,y
  bcc up
  lda OVYH,x
  clc
  adc #6
  jmp savey
up: lda OVYH,x
  sec
  sbc #6
savey: sta OVYH,x
  rts
END-CODE
CODE IG-BLAST-IMPULSE ( slot -- )
  stx IG_TMP
  lda 0,x
  tax
  jsr IG_BLAST_IMPULSE_REG
  ldx IG_TMP
  inx
  inx
  rts
END-CODE
CODE IG-BLAST-BOMB ( slot -- )
  stx IG_TMP
  lda 0,x
  tax
  jsr IG_DETACH_ONE
  lda #5
  jsr IG_ROLL_REG
  clc
  adc #4
  sta OTIMERL,x
  lda #0
  sta OTIMERH,x
  ldy IG_SLOT
  lda OYL,x
  cmp OYL,y
  lda OYH,x
  sbc OYH,y
  bcs horizontal
  lda #3
  jsr IG_ROLL_REG
  clc
  adc #2
  eor #255
  clc
  adc #1
  sta OVYH,x
  lda #0
  sta OVYL,x
horizontal: lda #3
  jsr IG_ROLL_REG
  clc
  adc #2
  sta IG_CONTACT
  ldy IG_SLOT
  lda OXL,x
  cmp OXL,y
  lda OXH,x
  sbc OXH,y
  bcc left
  lda IG_CONTACT
  bne save
left: lda #0
  sec
  sbc IG_CONTACT
save: sta OVXH,x
  lda #0
  sta OVXL,x
  ldx IG_TMP
  inx
  inx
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
  cmp #IT_ARROW
  beq arrow
  jsr IG_TREASURE_REG    \ oExplosion.gml has no event for treasure: it stays where it is
  bcs loop
  lda OSTATUS,x
  and #$88
  bne loop
  beq hitmask
arrow: lda OSTATUS,x
  bmi loop
hitmask:
  lda OHP,x
  and IG_BLAST_BIT
  bne loop
  jsr IG_BOX_CANDIDATE
  cmp #0
  beq loop
  lda OHP,x
  ora IG_BLAST_BIT
  sta OHP,x
  lda OTYPE,x
  cmp #IT_SNAKE
  beq loop
  cmp #IT_SPIDER
  beq loop
  cmp #IT_ARROW
  beq resultslot
  cmp #IT_SKULL
  beq resultslot
  cmp #IT_JAR
  beq resultslot
  cmp #IT_BOMB
  beq resultslot
  cpx IG_HELD
  beq resultslot
  lda OFL,x
  and #4
  bne resultslot
  lda OSTATUS,x
  and #238              \ wake it, keeping the mark for a centre in solid
  sta OSTATUS,x
  jsr IG_BLAST_IMPULSE_REG
  jmp loop
resultslot: txa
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
