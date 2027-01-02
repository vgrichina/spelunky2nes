\ Treasure and supply pickup. Reject distant origins before touching geometry
\ and test solidity only when the candidate would change the selection.
DECIMAL
FAST-WORDS item-walk.fth
FAST-WORDS r3-items-geometry.fth
IG_SIDE CONSTANT IG_COLLECT_FOUND
CODE COLLECT_NEXT
  .fast NEXT-COLLECTABLE r3-items-collect.fth lda IG_COLLECT_FOUND
  lsr a
  rts
END-CODE
CODE COLLECT_FARTHER
  .fast COLLECT-DISTANCE r3-items-collect.fth lda IG_SPEED
  cmp IG_DISTANCE
  lda IG_SPEED+1
  sbc IG_DISTANCE+1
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
  .fast INIT-COLLECT r3-items-collect.fth ldx IG_J+1
  .fast COLLECTS item-collect.fth ldx IG_J+1
  rts
END-CODE
LIST: IG-COLLECT-GEM
  IG_BEST @ -1 = IF EXIT THEN
  IG_BEST @ OEXTRA + C@ IF EXIT THEN \ a nugget that a monkey has just stolen
  IG_BEST @ IG-TYPE@ DUP IG-GEM? IF IG_BEST @ IG-AGE@ 20 U< IF DROP EXIT THEN THEN
  IG-VALUE IG_AREA C@ IF DUP 1 4 ITEM-SCALE IG_AREA C@ * + THEN
  IG-ADD-PENDING IG_COLLECT_COUNTER C@ 20 + 100 MIN IG_COLLECT_COUNTER C!
  IG_BEST @ DUP COUNT-LOOT IG-MARK-DEAD ;
LIST: IG-COLLECT-SUPPLY ( slot n addr -- )
  >R OVER -1 = IF 2DROP R> DROP EXIT THEN
  R@ @ + 99 MIN R> ! ITEMS_GET ;
: IG-COLLECT
  H_DEAD @ H_STUN @ OR IF EXIT THEN
  H_X @ 8 - H_Y @ 8 - 17 17 IG-BOX2! IG-COARSE-BOX
  IG-COLLECT-SCAN
  IG-COLLECT-GEM
  IG_X @ 3 IG_BOMBS IG-COLLECT-SUPPLY
  IG_Y @ 12 IG_BOMBS IG-COLLECT-SUPPLY
  IG_VX @ 3 IG_ROPES IG-COLLECT-SUPPLY ;
