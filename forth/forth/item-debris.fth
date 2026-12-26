\ The FIFO occupies only complete eight-byte records beyond the generator's
\ terminating thing record. It never reserves a live object slot.
HEX
7498 CONSTANT IG_QUEUE_TOP
DECIMAL
\ In level 16 records 0-36 are part of the map (737C-7495, game-olmec.fth), which begins with HEAD and TAIL at 37
: IG-QNEXT ( index -- index ) 1+ DUP IG_QUEUE_LIMIT C@ U< 0= IF DROP IG_LEVEL C@ 16 = 37 AND THEN ;
CODE IG-QADDR ( index -- addr )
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
: IG-QUEUE-ALLOC ( -- addr|-1 )
  IG_DEBRIS_TAIL C@ DUP IG-QNEXT DUP IG_DEBRIS_HEAD C@ = IF
    2DROP 1 IG_FAILED C! -1 EXIT THEN
  IG_DEBRIS_TAIL C! IG-QADDR ;
CODE IG-HAS-FREE ( -- flag )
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
: IG-POP-LOOT IG_DEBRIS_HEAD C@ IG-QNEXT IG_DEBRIS_HEAD C! ;
: IG-BRICK-PIECE
  IG-BRICK-VALUES IF IG-POP-LOOT THEN ;
: IG-FLUSH-DEBRIS
  BEGIN IG_DEBRIS_HEAD C@ IG_DEBRIS_TAIL C@ = 0= IG_DEBRIS_BUDGET C@ 0= 0= AND WHILE
    IG-HAS-FREE 0= IF EXIT THEN
    IG_DEBRIS_HEAD C@ IG-QADDR IG_BEST !
    IG_BEST @ C@ IF IG_BEST @ IG-READ-LOOT IG-POP-LOOT ELSE IG-BRICK-PIECE THEN
    IG_DEBRIS_BUDGET C@ 1- IG_DEBRIS_BUDGET C! IG-NEW DROP
  REPEAT ;
: IG-LOOT-NEW ( type x y vx vy -- )
  IG-QUEUE-ALLOC DUP -1 = IF DROP 2DROP 2DROP DROP EXIT THEN
  IG-WRITE-LOOT IG-FLUSH-DEBRIS ;
