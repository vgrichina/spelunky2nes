\ Bank 18 entry. Busy work switches to bank 19 only when needed.
HEX
CODE IG_ACTION_PHASE ( pad -- )
  jsr IG_PREPARE
  jsr IG_ADOPT
  lda IG_DEBRIS_HEAD
  cmp IG_DEBRIS_TAIL
  beq wake
  jsr IG_FLUSH_NATIVE
wake:
  jsr IG_WAKE_ALL
  jsr IG_VIEW_WAKE
  lda IG_SHOP
  bmi action
  ldy #$F3
  jsr IG_SHOP_CALL
action: lda IG_COOL
  beq cool
  dec IG_COOL
cool: jsr IG_ACTION_TEST
  cmp #0
  beq arms
  jsr IG_ACTION_NATIVE
arms: lda #$9C          \ ARMS_STEP
  ldy #$FC
  jsr IG_FAR
  lda IG_PENDING
  ora IG_PENDING+1
  ora IG_PENDING_HI
  ora IG_PENDING_HI+1
  ora IG_COLLECT_COUNTER
  beq done
  jsr IG_CREDIT
done: lda IG_SHOP
  bmi none
  ldy #$F6
  jmp IG_SHOP_CALL
none: rts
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
  ldx IG_TMP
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
post:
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
