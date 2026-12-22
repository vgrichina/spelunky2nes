\ Bank 18 entry. Busy work switches to bank 19 only when needed.
HEX
CODE IG-STEP ( pad -- )
  jsr IG_PREPARE
  jsr IG_ADOPT
  jsr IG_WAKE_ALL
  jsr IG_ACTION_TEST
  cmp #0
  beq credit
  jsr IG_ACTION_NATIVE
credit: lda IG_PENDING
  ora IG_PENDING+1
  ora IG_COLLECT_COUNTER
  beq motion
  jsr IG_CREDIT
motion: jsr IG_LOOP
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
DECIMAL
