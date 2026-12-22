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
  jsr IG_ACTION_TEST
  cmp #0
  beq credit
  jsr IG_ACTION_NATIVE
credit: lda IG_PENDING
  ora IG_PENDING+1
  ora IG_PENDING_HI
  ora IG_PENDING_HI+1
  ora IG_COLLECT_COUNTER
  beq done
  jsr IG_CREDIT
done: rts
END-CODE
CODE IG_MOTION_PHASE
  jsr IG_ADOPT \ traps can create arrows between these two phases
  jsr IG_LOOP
  lda IG_TREASURES
  ora IG_REMOVED
  bne post
  lda IG_REST_TODO
  beq done
  lda IG_END+1
  cmp #3
  bcs done
  lda IG_BLAST_BUDGET
  cmp #2
  bne done
  lda IG_PRESSED
  and #$E0
  bne done
post:
  jsr IG_POST_NATIVE
done: rts
END-CODE
CODE IG-STEP ( pad -- )
  jsr IG_ACTION_PHASE
  jmp IG_MOTION_PHASE
END-CODE
DECIMAL
