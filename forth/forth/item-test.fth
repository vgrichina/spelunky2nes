\ Headless reference-parity mailbox. Runtime entry points are identical to the game.
DECIMAL
VARIABLE IG_TEST_OP
VARIABLE IG_TEST_DONE
VARIABLE IG_TEST_X
VARIABLE IG_TEST_Y
VARIABLE IG_TEST_PAD
VARIABLE IG_TEST_RESULT
CODE IG_TEST_READY
  sei
  lda #$40
  sta $4017
  lda #0
  sta $2000
  sta $2001
  sta $5204
  sta QCOUNT
  sta QHEAD
  sta QTAIL
  lda #$82
  sta DATA_BANK
  jmp SELECT_DATA
END-CODE
CODE IG_TEST_TRAPS_INIT
  lda #$90
  jsr IG_BANK
  jsr $DFF7
  jmp SELECT_DATA
END-CODE
CODE IG_TEST_TRAPS_STEP \ mark allocations from the existing traps bank
  lda IG_TRAP_COUNT
  beq done
  txa
  pha
  ldx #0
before: lda OTYPE,x
  cmp #IT_ARROW
  bne bnext
  lda OFL,x
  and #16
  bne bnext
  lda #2
  sta OANIM,x
bnext: inx
  cpx #64
  bcc before
  lda #$90
  jsr IG_BANK
  jsr $DFFA
  jsr SELECT_DATA
  ldx #0
after: lda OTYPE,x
  cmp #IT_ARROW
  bne anext
  lda OFL,x
  and #16
  bne anext
  lda OANIM,x
  cmp #2
  beq old
  lda #1
  sta OANIM,x
  inc ITEM_EPOCH
  jmp anext
old: lda #0
  sta OANIM,x
anext: inx
  cpx #64
  bcc after
  pla
  tax
done: rts
END-CODE
: IG-TEST-INIT
  POOL-INIT 0 LOGICX ! 0 LOGICY !
  42 COLS C! 34 ROWS C! 352 MAXLX ! 304 MAXLY ! 416 MAXX ! 337 MAXY !
  0 THINGS C! IG_TEST_X @ IG_TEST_Y @ HERO-INIT ITEM-GAME-INIT 1 IG_MDIRTY C! IG_TEST_TRAPS_INIT ;
: IG-TEST-STEP
  IG_TEST_PAD @ DUP 32 AND IF 63 AND THEN HERO-STEP
  \ Production paints the cave wall in WEB-CHANGE. The fixture uses LOOK 0.
  0 BEGIN DUP H_WEBCOUNT C@ U< WHILE
    DUP H_WEBREC + 2 + C@ 1 = IF
      DUP H_WEBREC + 0 0 ROT DUP C@ SWAP 1+ C@
      CHANGE-CELL DROP THEN 3 +
  REPEAT DROP
  H_X @ H_Y @ FOLLOW
  IG_TEST_PAD @ ITEM-GAME-ACTIONS IG_TEST_TRAPS_STEP ITEM-GAME-MOTION
  WAKE-REST 0 QCOUNT C! QTAIL C@ QHEAD C! ;
: IG-TEST-SPAWN
  IG_TEST_PAD @ IG_TEST_X @ IG_TEST_Y @ 0 0 ITEM-GAME-SPAWN IG_TEST_RESULT ! ;
: IG-TEST-ROPE-CELL IG_TEST_X @ IG_TEST_Y @ ITEM-ROPE-CELL IG_TEST_RESULT ! ;
: MAIN
  COLD ['] HOME DROP ['] IG-INIT DROP ['] IG-STEP DROP ['] IG_ACTION_PHASE DROP ['] IG_MOTION_PHASE DROP ['] IG-SPECIAL-TICK DROP
  ['] IG-ACTIONS DROP ['] IG-POST-STEP DROP ['] IG-FLUSH-DEBRIS DROP ['] ITEM-GAME-SPAWN DROP ['] IG_ROPE_CELL DROP
  IG_TEST_READY 0 IG_TEST_OP ! 0 IG_TEST_DONE !
  BEGIN IG_TEST_OP @ IF
    IG_TEST_OP @ 1 = IF IG-TEST-INIT ELSE
      IG_TEST_OP @ 3 = IF BLOCKS-REBUILD HERO-DIRTY ELSE
        IG_TEST_OP @ 4 = IF IG-TEST-SPAWN ELSE
          IG_TEST_OP @ 5 = IF ITEM-GAME-INIT ELSE
            IG_TEST_OP @ 6 = IF IG-TEST-ROPE-CELL ELSE IG-TEST-STEP THEN THEN THEN
      THEN
    THEN
    0 IG_TEST_OP ! 1 IG_TEST_DONE +!
  THEN AGAIN ;
