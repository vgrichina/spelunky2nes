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
  cmp #IT_DICE
  beq zero
  cmp #IT_CRATE
  beq zero
  cmp #IT_FLARECRATE
  beq zero
  cmp #IT_BOMBBAG
  beq low
  cmp #IT_BOMBBOX
  beq low
  cmp #IT_PASTE
  beq low
  cmp #IT_LOCKEDCHEST
  beq low
  lda OHEIGHT,x
  cmp #13              \ those 13 and 14 high reach further down than up: jetpack 5 and 8, gloves, mitt, crown and ankh 6 and 8
  bcc even
  cmp #15
  bcs even
  sbc #1               \ and the borrow
even: lsr a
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
  cmp #IT_DICE
  beq yes
  cmp #IT_DAMSEL
  beq yes
  cmp #IT_GOLDIDOL
  beq yes
  clc
  rts
yes: sec
  rts
END-CODE
CODE IG_GEAR_MASK \ A=type; returns A=mask (0 for other types), Y=flag byte
  cmp #IT_PASTE
  beq paste
  cmp #IT_KAPALA
  beq cup
  sec
  sbc #IT_SPRINGSHOES
  cmp #11
  bcs none
  tay
  lda masks,y
  cpy #1
  beq high
  cpy #6
  beq high
low: ldy #0
  cmp #0
  rts
high: ldy #1
  cmp #0
  rts
cup: lda #HG_KAPALA
  bne high
paste: lda #HG_PASTE
  bne low
none: lda #0
  beq low
masks: .byte HG_SPRING HG_SPECTACLES HG_GLOVES HG_MITT HG_CAPE HG_SPIKES HG_COMPASS 0 HG_JET 0 HG_PARA
END-CODE
CODE IG_DETACH_ONE \ X=sticky bomb slot
  lda OANIM,x
  beq done
  lda #0
  sta OANIM,x
  dec H_ATTACHED_COUNT
  lda OSTATUS,x          \ its creature may have carried it partly into a wall, see IG_SUNK
  ora #2
  sta OSTATUS,x
done: rts
END-CODE
CODE ITEM_DIAMOND_SLOT \ X=large gem, carry set if converted, X stays
  lda OTYPE,x
  cmp #IT_EMERALDBIG
  bcc fail
  cmp #IT_RUBYBIG+1
  bcs fail
  lda OFL,x
  and #4
  beq convert
  lda MAPPER_BANK
  pha
  jsr SELECT_DATA
  jsr REST_REMOVE_SLOT
  pla
  jsr IG_BANK
  bcc fail
convert: lda #IT_DIAMOND
  sta OTYPE,x
  lda #1
  sta OFL,x
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  sta OSTATUS,x
  sta OHP,x
  sta OANIM,x
  sta OFRAME,x
  sta OEXTRA,x
  sta OHOLDER,x
  lda #255
  sta OSOURCE,x
  inc ITEM_EPOCH
  sec
  rts
fail: clc
  rts
END-CODE
CODE ITEM-GAME-DIAMOND ( slot -- ok )
  stx XS
  lda 0,x
  tax
  jsr ITEM_DIAMOND_SLOT
  lda #0
  bcc result
  lda #255
result: ldx XS
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE IG_FOLLOW_ONE \ X=bomb, A=1 if its attachment still exists
  lda OANIM,x
  beq absent
  cmp #65
  bcs absent
  tay
  dey
  lda OTYPE,y
  beq absent
  cmp #255
  beq absent
  lda OFL,y
  and #2
  bne follow
  \ Standalone inert jar creatures have their type but no creature flag.
  lda OTYPE,y
  cmp #IT_SNAKE
  beq follow
  cmp #IT_SPIDER
  bne absent
follow:
  lda OFACE,x
  clc
  adc OXL,y
  sta OXL,x
  lda OFACE,x
  bpl xpos
  lda OXH,y
  adc #255
  jmp xsave
xpos: lda OXH,y
  adc #0
xsave: sta OXH,x
  lda OFRAME,x
  clc
  adc OYL,y
  sta OYL,x
  lda OFRAME,x
  bpl ypos
  lda OYH,y
  adc #255
  jmp ysave
ypos: lda OYH,y
  adc #0
ysave: sta OYH,x
  lda #1
  rts
absent: lda #0
  rts
END-CODE
CODE ITEM-GAME-FOLLOW \ after creature motion; bombs retain the final position. Then altar, idol and shop
  lda H_ATTACHED_COUNT
  beq done
  stx IG_TMP
  lda #0
  sta IG_J
loop: ldy IG_J
  cpy IG_COUNT
  bcs restore
  inc IG_J
  ldx IG_ORDER,y
  lda OTYPE,x
  cmp #IT_BOMB
  bne loop
  lda OANIM,x
  beq loop
  jsr IG_FOLLOW_ONE
  jmp loop
restore: ldx IG_TMP
done: lda #$9D         \ ALTAR_STEP, and from there the shop
  ldy #$FC
  jmp IG_FAR
END-CODE
CODE ITEM-GAME-DETACH ( target-slot -- ) \ call before releasing a creature slot
  lda H_ATTACHED_COUNT
  beq empty
  txa
  pha
  lda 0,x
  clc
  adc #1
  sta H_GEAR_TMP
  ldy #0
loop: cpy IG_COUNT
  bcs done
  ldx IG_ORDER,y
  lda OTYPE,x
  cmp #IT_BOMB
  bne next
  lda OANIM,x
  cmp H_GEAR_TMP
  bne next
  \ Mark an invalid target even if the slot is immediately reused.
  lda #255
  sta OANIM,x
next: iny
  bne loop
done: pla
  tax
empty:
  inx
  inx
  rts
END-CODE
CODE IG-GEAR? ( type -- flag )
  lda 0,x
  jsr IG_GEAR_MASK
  cmp #0
  beq save
  lda #255
save: sta 0,x
  sta 1,x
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
