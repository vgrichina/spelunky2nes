\ Treasure and supply pickup. Reject distant origins before touching geometry
\ and test solidity only when the candidate would change the selection.
DECIMAL
CODE IG-COLLECT-SCAN
  stx IG_J+1
  lda #255
  sta IG_BEST
  sta IG_BEST+1
  sta IG_X
  sta IG_X+1
  sta IG_Y
  sta IG_Y+1
  sta IG_VX
  sta IG_VX+1
  sta IG_DISTANCE
  lda #127
  sta IG_DISTANCE+1
  lda #0
  sta IG_J
loop: ldy IG_J
  cpy IG_COUNT
  bcc candidate
  ldx IG_J+1
  rts
candidate:
  inc IG_J
  ldx IG_ORDER,y
  lda OXL,x              \ most are out by the low byte alone: the box is 41 wide
  sec
  sbc IG_X0
  cmp #41
  bcs loop
  lda OSTATUS,x
  bmi loop
  lda OHOLDER,x
  bne loop
  lda OXH,x
  cmp IG_X0+1
  bcc loop
  bne xupper
  lda OXL,x
  cmp IG_X0
  bcc loop
xupper: lda OXH,x
  cmp IG_Y0+1
  bcc ylower
  bne loop
  lda OXL,x
  cmp IG_Y0
  bcs loop
ylower: lda OYH,x
  cmp IG_X1+1
  bcc loop
  bne yupper
  lda OYL,x
  cmp IG_X1
  bcc loop
yupper: lda OYH,x
  cmp IG_Y1+1
  bcc classify
  bne loop
  lda OYL,x
  cmp IG_Y1
  bcs loop
classify:
  lda OFL,x
  and #32
  beq type
  lda OSTATUS,x
  and #1
  bne loop
type: lda OTYPE,x
  jsr IG_TREASURE_REG
  bcs gem
  lda OTYPE,x
  ldy #0
  cmp #IT_BOMBBAG
  beq supply
  ldy #2
  cmp #IT_BOMBBOX
  beq supply
  ldy #4
  cmp #IT_ROPEPILE
  beq supply
  jmp loop
supply: lda OANIM,x        \ with a price they are not his, until the shopkeeper is angry
  beq free
  cmp #3
  beq free
  lda IG_VOID
  lsr a
  bcs free
  jmp loop
free: lda IG_X+1,y
  bmi first
  jmp loop
first: sty IG_SIDE
  jmp overlap
gem: lda #255
  sta IG_SIDE
  lda OXL,x
  sec
  sbc H_X
  bpl xpos
  eor #255
  clc
  adc #1
xpos: sta $5205
  sta $5206
  lda $5205
  sta IG_R
  lda $5206
  sta IG_R+1
  lda OYL,x
  sec
  sbc H_Y
  bpl ypos
  eor #255
  clc
  adc #1
ypos: sta $5205
  sta $5206
  lda $5205
  clc
  adc IG_R
  sta IG_SPEED
  lda $5206
  adc IG_R+1
  sta IG_SPEED+1
  cmp IG_DISTANCE+1
  bcc overlap
  bne reject
  lda IG_SPEED
  cmp IG_DISTANCE
  bcc overlap
reject: jmp loop
overlap: stx IG_SLOT
  jsr IG_PROFILE_OFFSET
  jsr ITEM_BOX
  jsr BOX_TOUCH
  beq reject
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
  bne reject
  lda IG_SIDE
  bmi nearest
  tay
  lda IG_SLOT
  sta IG_X,y
  lda #0
  sta IG_X+1,y
  jmp loop
nearest: lda IG_SLOT
  sta IG_BEST
  lda #0
  sta IG_BEST+1
  lda IG_SPEED
  sta IG_DISTANCE
  lda IG_SPEED+1
  sta IG_DISTANCE+1
  jmp loop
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
