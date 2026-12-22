\ Shared signed origin offsets for movement, overlap, and rest placement.
DECIMAL
CODE IG_PROFILE_OFFSET
  lda OWIDTH,x
  lsr a
  eor #255
  clc
  adc #1
  sta ITEM_OFFSET
  lda OTYPE,x
  cmp #IT_CHEST
  beq zero
  cmp #IT_CRATE
  beq zero
  cmp #IT_FLARECRATE
  beq zero
  cmp #IT_BOMBBAG
  beq low
  cmp #IT_BOMBBOX
  beq low
  cmp #IT_LOCKEDCHEST
  beq low
  lda OHEIGHT,x
  lsr a
  eor #255
  clc
  adc #1
  bne save
zero: lda #0
  beq save
low: lda #254
save: sta ITEM_OFFSET+1
  rts
END-CODE
CODE IG_TREASURE_REG \ A=type, carry set if treasure
  cmp #IT_GOLDCHUNK
  beq yes
  cmp #IT_GOLDNUGGET
  beq yes
  cmp #IT_EMERALD
  bcc ordinary
  cmp #IT_DIAMOND+1
  bcc yes
ordinary:
  cmp #IT_GOLDBAR
  bcc no
  cmp #IT_RUBYBIG+1
  bcc yes
no: clc
  rts
yes: sec
  rts
END-CODE
CODE IG_SUPPLY_REG \ A=type, carry set for supplies
  cmp #IT_BOMBBOX
  beq yes
  cmp #IT_BOMBBAG
  beq yes
  cmp #IT_ROPEPILE
  beq yes
  clc
  rts
yes: sec
  rts
END-CODE
CODE IG_COLLECTABLE_REG
  jsr IG_TREASURE_REG
  bcs yes
  jmp IG_SUPPLY_REG
yes: rts
END-CODE
CODE IG_HEAVY_REG \ A=type, carry set for carried heavy items
  cmp #IT_CHEST
  beq yes
  cmp #IT_CRATE
  beq yes
  cmp #IT_FLARECRATE
  beq yes
  cmp #IT_LOCKEDCHEST
  beq yes
  cmp #IT_BOMBBOX
  beq yes
  clc
  rts
yes: sec
  rts
END-CODE
CODE IG-HEAVY? ( type -- flag )
  lda 0,x
  jsr IG_HEAVY_REG
  lda #0
  bcc save
  lda #255
save: sta 0,x
  sta 1,x
  rts
END-CODE
CODE IG-GEM? ( type -- flag )
  lda 0,x
  cmp #IT_EMERALDBIG
  bcc no
  cmp #IT_RUBYBIG+1
  bcc yes
  cmp #IT_EMERALD
  bcc no
  cmp #IT_DIAMOND+1
  bcc yes
no: lda #0
  beq save
yes: lda #255
save: sta 0,x
  sta 1,x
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
  jsr IG_PROFILE_OFFSET
  jsr ITEM_BOX
  jsr BOX_TOUCH
  ldx IG_R
  rts
no: lda #0
  rts
END-CODE
