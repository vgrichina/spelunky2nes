\ The FIFO occupies only complete eight-byte records beyond the generator's
\ terminating thing record. It never reserves a live object slot.
HEX
7498 CONSTANT IG_QUEUE_TOP
DECIMAL
\ In level 16 records 0-36 are part of the map (737C-7495, game-olmec.fth), which begins with HEAD and TAIL at 37
CODE IG_QNEXT \ A is a valid queue index, return its successor in A.
  clc
  adc #1
  cmp IG_QUEUE_LIMIT
  bcc done
  lda IG_LEVEL
  cmp #16
  beq room
  lda #0
  rts
room: lda #37
done: rts
END-CODE
CODE IG_QADDR ( index -- addr )
  lda #0
  sta IG_R
  lda 0,x
  .rep 3
  asl a
  rol IG_R
  .end
  sta IG_R+1
  lda #<IG_QUEUE_TOP
  sec
  sbc IG_R+1
  sta 0,x
  lda #>IG_QUEUE_TOP
  sbc IG_R
  sta 1,x
  rts
END-CODE
CODE IG-QUEUE-ALLOC ( -- addr|-1 )
  lda IG_DEBRIS_TAIL
  tay
  jsr IG_QNEXT
  dex
  dex
  cmp IG_DEBRIS_HEAD
  beq full
  sta IG_DEBRIS_TAIL
  sty 0,x
  jmp IG_QADDR
full: lda #1
  sta IG_FAILED
  lda #255
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE IG-DEBRIS-READY? ( -- flag )
  lda IG_DEBRIS_HEAD
  cmp IG_DEBRIS_TAIL
  beq empty
  lda IG_DEBRIS_BUDGET
  beq empty
  stx IG_TMP
  ldx #0
loop: lda OTYPE,x
  beq yes
  inx
  cpx #64
  bcc loop
  lda #0
  beq result
yes: lda #255
result: ldx IG_TMP
  jmp flag
empty: lda #0
flag:
  dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE IG-WRITE-LOOT ( type x y vx vy addr -- )
  lda 0,x
  sta H_PTR
  lda 1,x
  sta H_PTR+1
  ldy #0
  lda 10,x
  sta (H_PTR),y
  iny
  lda 8,x
  sta (H_PTR),y
  iny
  lda 9,x
  sta (H_PTR),y
  iny
  lda 6,x
  sta (H_PTR),y
  iny
  lda 7,x
  sta (H_PTR),y
  iny
  lda 5,x
  sta (H_PTR),y
  iny
  lda 3,x
  sta (H_PTR),y
  .rep 12
  inx
  .end
  rts
END-CODE
CODE IG-READ-LOOT ( addr -- type x y vx vy )
  lda 0,x
  sta H_PTR
  lda 1,x
  sta H_PTR+1
  .rep 8
  dex
  .end
  ldy #0
  lda (H_PTR),y
  sta 8,x
  lda #0
  sta 9,x
  sta 2,x
  sta 0,x
  iny
  lda (H_PTR),y
  sta 6,x
  iny
  lda (H_PTR),y
  sta 7,x
  iny
  lda (H_PTR),y
  sta 4,x
  iny
  lda (H_PTR),y
  sta 5,x
  iny
  lda (H_PTR),y
  sta 3,x
  iny
  lda (H_PTR),y
  sta 1,x
  rts
END-CODE
: IG-QUEUE-BRICK
  IG-QUEUE-ALLOC DUP -1 = IF DROP ELSE
    0 OVER C! IG_LOOT C@ IG_AGE C@ IT_GOLDNUGGET = IF 16 OR THEN OVER 1+ C!
    IG_COL C@ OVER 2 + C! IG_ROW C@ OVER 3 + C!
    IG_RANDOM @ OVER 4 + ! IG_RANDOM 2 + @ SWAP 6 + ! THEN
  IG_LOOT C@ IG-SKIP-DEBRIS ;
CODE IG-POP-LOOT
  lda IG_DEBRIS_HEAD
  jsr IG_QNEXT
  sta IG_DEBRIS_HEAD
  rts
END-CODE
CODE IG-DEBRIS-COUNTDOWN
  dec IG_DEBRIS_BUDGET
  rts
END-CODE
: IG-BRICK-PIECE
  IG-BRICK-VALUES IF IG-POP-LOOT THEN ;
: IG-FLUSH-DEBRIS
  BEGIN IG-DEBRIS-READY? WHILE
    IG_DEBRIS_HEAD C@ IG_QADDR IG_BEST !
    IG_BEST @ C@ IF IG_BEST @ IG-READ-LOOT IG-POP-LOOT ELSE IG-BRICK-PIECE THEN
    IG-DEBRIS-COUNTDOWN IG-NEW DROP
  REPEAT ;
: IG-LOOT-NEW ( type x y vx vy -- )
  IG-QUEUE-ALLOC DUP -1 = IF DROP 2DROP 2DROP DROP EXIT THEN
  IG-WRITE-LOOT IG-FLUSH-DEBRIS ;
