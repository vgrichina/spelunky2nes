\ Treasure and supply pickup. Reject distant origins before touching geometry
\ and test solidity only when the candidate would change the selection.
DECIMAL
FAST-WORDS item-walk.fth
CODE COLLECT_NEXT \ carry set: X = the next item whose place is in his coarse box
  ldy IG_J
  cpy IG_COUNT
  bcc candidate
  clc
  rts
candidate:
  inc IG_J
  ldx IG_ORDER,y
  lda OXL,x              \ most are out by the low byte alone: the box is 41 wide
  sec
  sbc IG_X0
  cmp #41
  bcs COLLECT_NEXT
  lda OSTATUS,x
  bmi COLLECT_NEXT
  lda OHOLDER,x
  bne COLLECT_NEXT
  lda OXH,x
  cmp IG_X0+1
  bcc COLLECT_NEXT
  bne xupper
  lda OXL,x
  cmp IG_X0
  bcc COLLECT_NEXT
xupper: lda OXH,x
  cmp IG_Y0+1
  bcc ylower
  bne COLLECT_NEXT
  lda OXL,x
  cmp IG_Y0
  bcs COLLECT_NEXT
ylower: lda OYH,x
  cmp IG_X1+1
  bcc COLLECT_NEXT
  bne yupper
  lda OYL,x
  cmp IG_X1
  bcc COLLECT_NEXT
yupper: lda OYH,x
  cmp IG_Y1+1
  bcc near
  bne COLLECT_NEXT
  lda OYL,x
  cmp IG_Y1
  bcs COLLECT_NEXT
near: sec
  rts
END-CODE
CODE COLLECT_FARTHER \ IG_SPEED = how far item X is from him; carry set: not nearer than IG_DISTANCE
  lda OXL,x
  sec
  sbc H_X
  jsr square
  sta IG_R
  lda $5206
  sta IG_R+1
  lda OYL,x
  sec
  sbc H_Y
  jsr square
  clc
  adc IG_R
  sta IG_SPEED
  lda $5206
  adc IG_R+1
  sta IG_SPEED+1
  lda IG_SPEED
  cmp IG_DISTANCE
  lda IG_SPEED+1
  sbc IG_DISTANCE+1
  rts
square: bpl positive   \ A = the low byte, $5206 the high one
  eor #255
  clc
  adc #1
positive: sta $5205
  sta $5206
  lda $5205
  rts
END-CODE
CODE COLLECT_MISSES \ carry clear: his box touches that of item X, and its middle is in no wall. X stays
  stx IG_SLOT
  jsr IG_PROFILE_OFFSET
  jsr ITEM_BOX
  jsr BOX_TOUCH
  beq no
  ldy IG_SLOT
  ldx IG_J+1
  .rep 4
  dex
  .end
  lda OXL,y
  sta 2,x
  lda OXH,y
  sta 3,x
  lda OYL,y
  sta 0,x
  lda OYH,y
  sta 1,x
  jsr IG_POINT_STACK
  lda 0,x
  cmp #1               \ 0: free
  bcc out
no: sec
out: ldx IG_SLOT
  rts
END-CODE
CODE IG-COLLECT-SCAN
  stx IG_J+1
  lda #255
  sta IG_BEST
  sta IG_BEST+1
  sta IG_DISTANCE
  ldx #5               \ IG_X, IG_Y, IG_VX: no supplies yet
none: sta IG_X,x
  dex
  bpl none
  inx
  stx IG_J
  lda #127
  sta IG_DISTANCE+1
  .fast COLLECTS item-collect.fth ldx IG_J+1
  rts
END-CODE
: IG-COLLECT-GEM
  IG_BEST @ -1 = IF EXIT THEN
  IG_BEST @ OEXTRA + C@ IF EXIT THEN \ a nugget that a monkey has just stolen
  IG_BEST @ IG-TYPE@ DUP IG-GEM? IF IG_BEST @ IG-AGE@ 20 U< IF DROP EXIT THEN THEN
  IG-VALUE IG_AREA C@ IF DUP 1 4 ITEM-SCALE IG_AREA C@ * + THEN
  IG-ADD-PENDING IG_COLLECT_COUNTER C@ 20 + 100 MIN IG_COLLECT_COUNTER C!
  IG_BEST @ IG-MARK-DEAD ;
: IG-COLLECT-SUPPLY ( slot n addr -- )
  >R OVER -1 = IF 2DROP R> DROP EXIT THEN
  R@ @ + 99 MIN R> ! IG-MARK-DEAD ;
: IG-COLLECT
  H_DEAD @ H_STUN @ OR IF EXIT THEN
  H_X @ 8 - H_Y @ 8 - 17 17 IG-BOX2! IG-COARSE-BOX
  IG-COLLECT-SCAN
  IG-COLLECT-GEM
  IG_X @ 3 IG_BOMBS IG-COLLECT-SUPPLY
  IG_Y @ 12 IG_BOMBS IG-COLLECT-SUPPLY
  IG_VX @ 3 IG_ROPES IG-COLLECT-SUPPLY ;
