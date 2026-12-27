\ Shared mark routine, linked both beside the hero drawing code and
\ behind the fixed entrance for producers in other banks.
mark:
  sty TEMP
  cpx TEMP
  beq marked
  pha
  lda BLINK_GROUPS
  ora BLINK_GROUPS+1
  bne seeded
  lda #$FF
  sta BOX
  sta BOX+2
  lda #0
  sta BOX+1
seeded:
  pla
  sec
  sbc #BLINK_ACTOR
  tay
  lda BLINK_GROUPS,y
  bne another
  txa
  ora #1
  bne remember
another:
  and #2
  beq second
  lda BLINK_GROUPS,y
  clc
  adc #4
  bne remember
second:
  lda #7                \ multiple offers: (count - 1) * 4 + 3
remember:
  sta BLINK_GROUPS,y
  tya
  asl a
  asl a
  clc
  adc #4
  ora OAM+2,x
  sta OAM+2,x
  txa
  pha
  ldy #0
bounds:
  lda OAM,x
  cmp #239
  bcs continuation
  iny
  cmp BOX
  bcs upper
  sta BOX
upper:
  cmp BOX+1
  bcc continuation
  sta BOX+1
continuation:
  inx
  inx
  inx
  inx
  cpx TEMP
  beq markedTail
  lda OAM+2,x
  ora #$10
  sta OAM+2,x
  bne bounds
markedTail:
  tya
  cmp BOX+2
  bcs keepCount
  sta BOX+2
keepCount:
  pla
  tax
marked:
  ldy TEMP
  rts
