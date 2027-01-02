\ Headless reference-parity mailbox. Runtime entry points are identical to the game.
HEX
7DF8 CONSTANT ALTARCOL
7DF9 CONSTANT ALTARROW
7D0F CONSTANT DEFILED
DECIMAL
VARIABLE IG_TEST_OP
VARIABLE IG_TEST_DONE
VARIABLE IG_TEST_PAD
VARIABLE IG_TEST_PRICE_HI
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
before:
  .fast MARK-OLD-ARROW items-events.fth inx
  cpx #64
  bcc before
  lda #$90
  jsr IG_BANK
  jsr $DFFA
  jsr SELECT_DATA
  ldx #0
after:
  .fast MARK-NEW-ARROW items-events.fth inx
  cpx #64
  bcc after
  pla
  tax
done: rts
END-CODE
CODE IG_TEST_KIND \ A = kind, Y = 0. Leave the cell address in PTR.
  lda 2,x
  ldy 0,x
  inx
  inx
  jsr CELL_PTR
  ldy #0
  lda (PTR),y
  rts
END-CODE
: IG-TEST-INIT
  POOL-INIT 0 IG_TEST_MCOUNT C! 0 LOGICX ! 0 LOGICY !
  42 COLS C! 34 ROWS C! 34 MOTION_ROWS C! 352 MAXLX ! 304 MAXLY ! 416 MAXX ! 337 MAXY !
  0 THINGS C! IG_TEST_X @ IG_TEST_Y @ HERO-INIT ITEM-GAME-INIT 1 IG_MDIRTY C! IG_TEST_TRAPS_INIT ;
CODE IG-TEST-ALTAR? ( col row -- f ) \ no half of an altar there
  jsr IG_TEST_KIND
  cmp #IK_SACALTARLEFT
  beq is
  cmp #IK_SACALTARRIGHT
  beq is
  dey
is: sty 0,x
  sty 1,x
  rts
END-CODE
CODE IG-TEST-SOLID? ( col row -- f ) \ the cell alone, not what lies there
  jsr IG_TEST_KIND
  tay
  lda IG_KIND_FLAGS,y
  and #1
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
LIST: IG-TEST-ALTAR ( late -- ) \ the game's part, ALTAR-CHANGE and ALTAR-GONE: both halves go when one is broken, and late in the step when it has lost its ground
  ALTARCOL C@ 0= IF DROP EXIT THEN
  IF ALTARCOL C@ ALTARROW C@ 1+ IG-TEST-SOLID? 0= ALTARCOL C@ 1+ ALTARROW C@ 1+ IG-TEST-SOLID? 0= OR ELSE 0 THEN
  ALTARCOL C@ ALTARROW C@ IG-TEST-ALTAR? OR ALTARCOL C@ 1+ ALTARROW C@ IG-TEST-ALTAR? OR IF
    0 0 ALTARCOL C@ ALTARROW C@ CHANGE-CELL DROP 0 0 ALTARCOL C@ 1+ ALTARROW C@ CHANGE-CELL DROP
    0 ALTARCOL C! DEFILED C@ 1+ DEFILED C! 1 IG_MDIRTY C! THEN ;
: IG-TEST-STEP
  IG_TEST_PAD @ DUP 32 AND IF 63 AND THEN HERO-STEP
  \ Production paints the cave wall in WEB-CHANGE. The fixture uses LOOK 0.
  0 BEGIN DUP H_WEBCOUNT C@ U< WHILE
    DUP H_WEBREC + 2 + C@ 1 = IF
      DUP H_WEBREC + 0 0 ROT DUP C@ SWAP 1+ C@
      CHANGE-CELL DROP THEN 3 +
  REPEAT DROP
  H_X @ H_Y @ FOLLOW
  IG_TEST_PAD @ ITEM-GAME-ACTIONS IG_TEST_TRAPS_STEP ITEM-GAME-MOTION 0 IG-TEST-ALTAR ITEM-GAME-FOLLOW 1 IG-TEST-ALTAR
  WAKE-REST 0 QCOUNT C! QTAIL C@ QHEAD C! ;
: IG-TEST-SPAWN
  IG_TEST_PAD @ IG_TEST_X @ IG_TEST_Y @ 0 0
  IG_TEST_PAD @ IT_DIAMOND = IF IG-TRY-NEW ELSE ITEM-GAME-SPAWN THEN IG_TEST_RESULT ! ;
: IG-TEST-ROPE-CELL IG_TEST_X @ IG_TEST_Y @ ITEM-ROPE-CELL IG_TEST_RESULT ! ;
: IG-TEST-MOCK-CREATURE IG_TEST_PAD @ IG_TEST_X @ IG_TEST_Y @ 0 0 MOBS-ITEM-SPAWN IG_TEST_RESULT ! ;
: IG-TEST-CELL \ pad = kind, bit 7: the picture has taken the queue already
  IG_TEST_PAD @ 127 AND 0 IG_TEST_X @ IG_TEST_Y @ CHANGE-CELL DROP
  IG_TEST_PAD @ 128 AND IF WAKE-REST 0 QCOUNT C! QTAIL C@ QHEAD C! THEN ;
: MAIN \ what only the test or a bank's door calls is kept by --root in forth/item-game.sh
  COLD
  IG_TEST_READY 0 IG_TEST_OP ! 0 IG_TEST_DONE !
  BEGIN IG_TEST_OP @ IF
    IG_TEST_OP @ 1 = IF IG-TEST-INIT ELSE
      IG_TEST_OP @ 3 = IF BLOCKS-REBUILD HERO-DIRTY ELSE
        IG_TEST_OP @ 4 = IF IG-TEST-SPAWN ELSE
          IG_TEST_OP @ 5 = IF ITEM-GAME-INIT ELSE
            IG_TEST_OP @ 6 = IF IG-TEST-ROPE-CELL ELSE
              IG_TEST_OP @ 7 = IF IG-TEST-MOCK-CREATURE ELSE
                IG_TEST_OP @ 8 = IF IG_TEST_PAD @ ITEM-GAME-DETACH ELSE
                  IG_TEST_OP @ 9 = IF ITEM-GAME-FOLLOW ELSE
                    IG_TEST_OP @ 10 = IF IG_TEST_PAD @ H_GEAR_LO ! HERO-GEAR-SYNC ELSE
                      IG_TEST_OP @ 11 = IF IG_TEST_PAD @ ITEM-GAME-DIAMOND IG_TEST_RESULT ! ELSE
                        IG_TEST_OP @ 12 = IF IG_TEST_PAD @ IG-PROJECTILE-FIND IG_TEST_RESULT ! ELSE
                          IG_TEST_OP @ 13 = IF IG-TEST-CELL ELSE
                            IG_TEST_OP @ 14 = IF IG_TEST_PAD @ ITEM-PRICE IG_TEST_PRICE_HI ! IG_TEST_RESULT ! ELSE
                              IG_TEST_OP @ 15 = IF IG-TEST-GHOST ELSE IG-TEST-STEP THEN THEN THEN THEN THEN THEN THEN THEN THEN THEN THEN THEN
      THEN
    THEN
    0 IG_TEST_OP ! 1 IG_TEST_DONE +!
  THEN AGAIN ;
