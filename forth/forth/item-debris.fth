\ The FIFO occupies only complete eight-byte records beyond the generator's
\ terminating thing record. It never reserves a live object slot.
HEX
7498 CONSTANT IG_QUEUE_TOP
DECIMAL
\ In level 16 records 0-36 are part of the map (737C-7495, game-olmec.fth), which begins with HEAD and TAIL at 37
LIST: IG_QNEXT ( index -- successor )
  1+ 255 AND DUP IG_QUEUE_LIMIT C@ U< IF EXIT THEN DROP
  IG_LEVEL C@ 16 = IF 37 ELSE 0 THEN ;
LIST: IG_QADDR ( index -- addr )
  255 AND 8 * IG_QUEUE_TOP SWAP - ;
LIST: IG-QUEUE-ALLOC ( -- addr|-1 )
  IG_DEBRIS_TAIL C@ DUP IG_QNEXT DUP IG_DEBRIS_HEAD C@ = IF
    2DROP 1 IG_FAILED C! -1
  ELSE IG_DEBRIS_TAIL C! IG_QADDR THEN ;
CODE IG-DEBRIS-READY? ( -- flag )
  lda IG_DEBRIS_HEAD
  cmp IG_DEBRIS_TAIL
  beq empty
  lda IG_DEBRIS_BUDGET
  beq empty
  stx IG_TMP
  ldy #63
loop: lda OTYPE,y
  beq yes
  dey
  bpl loop
empty: lda #0
  beq flag
yes: lda #255
flag: dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE
LIST: IG-WRITE-LOOT ( type x y vx vy addr -- )
  \ Store from the end, so the next store replaces each velocity's low byte.
  DUP H_PTR ! >R
  R@ 5 + ! R@ 4 + ! R@ 3 + ! R@ 1+ ! R> C! ;
LIST: IG-READ-LOOT ( addr -- type x y vx vy )
  DUP H_PTR ! >R R@ C@ R@ 1+ @ R@ 3 + @
  R@ 5 + C@ 256 * R> 6 + C@ 256 * ;
LIST: IG-QUEUE-BRICK
  IG-QUEUE-ALLOC DUP -1 = IF DROP ELSE
    0 OVER C! IG_LOOT C@ IG_AGE C@ IT_GOLDNUGGET = IF 16 OR THEN OVER 1+ C!
    IG_COL C@ OVER 2 + C! IG_ROW C@ OVER 3 + C!
    IG_RANDOM @ OVER 4 + ! IG_RANDOM 2 + @ SWAP 6 + ! THEN
  IG_LOOT C@ IG-SKIP-DEBRIS ;
LIST: IG-POP-LOOT IG_DEBRIS_HEAD C@ IG_QNEXT IG_DEBRIS_HEAD C! ;
LIST: IG-DEBRIS-COUNTDOWN IG_DEBRIS_BUDGET C@ 1- IG_DEBRIS_BUDGET C! ;
LIST: IG-BRICK-PIECE
  IG-BRICK-VALUES IF IG-POP-LOOT THEN ;
: IG-FLUSH-DEBRIS
  BEGIN IG-DEBRIS-READY? WHILE
    IG_DEBRIS_HEAD C@ IG_QADDR IG_BEST !
    IG_BEST @ C@ IF IG_BEST @ IG-READ-LOOT IG-POP-LOOT ELSE IG-BRICK-PIECE THEN
    IG-DEBRIS-COUNTDOWN IG-NEW DROP
  REPEAT ;
LIST: IG-LOOT-NEW ( type x y vx vy -- )
  IG-QUEUE-ALLOC DUP -1 = IF DROP 2DROP 2DROP DROP EXIT THEN
  IG-WRITE-LOOT IG-FLUSH-DEBRIS ;
