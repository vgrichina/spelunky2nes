\ Bank 18 entry. Busy work switches to bank 19 only when needed.
HEX
CODE IG_ACTION_PHASE ( pad -- )
  jsr IG_PREPARE
  .fast ITEM-ACTIONS items-step.fth rts
END-CODE
CODE IG_MOTION_PHASE
  jsr IG_ADOPT \ traps can create arrows between these two phases
  jsr IG_LOOP
  lda IG_REMOVED
  bne post
  lda IG_TREASURES       \ something to collect near him, by the low bytes: IG-COLLECT looks 20 to the left and to the right
  beq rest
  lda H_DEAD             \ then he collects nothing
  ora H_DEAD+1
  ora H_STUN
  ora H_STUN+1
  bne rest
  stx IG_TMP
  ldy IG_COUNT
near: dey
  bmi far
  ldx IG_ORDER,y
  lda OXL,x
  sec
  sbc H_X
  clc
  adc #20
  cmp #41
  bcs near
  lda OYL,x
  sec
  sbc H_Y
  clc
  adc #20
  cmp #41
  bcs near
  lda OFL,x
  and #32
  beq seen
  lda OSTATUS,x
  lsr a
  bcs near
seen: lda OTYPE,x
  jsr IG_TREASURE_REG
  bcs take
  cmp #IT_BOMBBAG
  beq take
  cmp #IT_BOMBBOX
  beq take
  cmp #IT_ROPEPILE
  bne near
take: ldx IG_TMP
  jmp post
far: ldx IG_TMP
rest: lda IG_REST_TODO
  beq done
  lda IG_END+1
  cmp #3
  bcs done
  lda IG_BLAST_BUDGET
  cmp #2
  bne done
  lda IG_PRESSED
  and #$F0
  bne done
  lda #0
  beq runpost
post: lda IG_TREASURES
runpost: dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  jsr IG_POST_NATIVE
done: lda IG_HELD+1      \ nothing in his hands, nothing to pay
  bpl held
  lda #0
  sta IG_COST
  sta IG_KEPT
held: rts
END-CODE
CODE IG-STEP ( pad -- )
  jsr IG_ACTION_PHASE
  jmp IG_MOTION_PHASE
END-CODE
DECIMAL
