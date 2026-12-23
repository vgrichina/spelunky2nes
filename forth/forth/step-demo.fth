\ Stress fixture: 16 walking bodies and 28 falling bodies.
HEX
VARIABLE TESTOP
VARIABLE TESTDONE
VARIABLE STRESS
VARIABLE STEP_DELAY
VARIABLE BURSTRESULT
CODE TEST_MAP
  ldy #0
loop:
  .rep 6
  lda $C600+I*256,y
  sta KIND+I*256,y
  lda $CC00+I*256,y
  sta LOOK+I*256,y
  .end
  iny
  bne loop
  lda #0
  sta THINGS
  rts
END-CODE
CODE DUMMIES
  stx XS
  lda #0
  sta DUMMY
loop: lda #1
  jsr ALLOC_OBJ
  lda #3
  sta OFL,x
  lda DUMMY
  asl a
  asl a
  sta TEMP
  asl a
  ldy $C523
  cpy #20
  beq narrow
  asl a
  jmp place
narrow: clc
  adc TEMP
place: clc
  adc #24
  sta OXL,x
  lda #0
  adc #0
  sta OXH,x
  lda #176
  sta OYL,x
  lda #1
  sta OVXH,x
  inc DUMMY
  lda DUMMY
  cmp $C523
  bcc loop
item: lda #2
  jsr ALLOC_OBJ
  lda DUMMY
  sec
  sbc $C523
  tay
  lda itemx,y
  sta OXL,x
  lda #0
  cpy #26
  bcc itemhi
  lda #1
itemhi: sta OXH,x
  lda #40
  sta OYL,x
  lda #2
  sta OVYH,x
  lda #1
  sta OFRAME,x
  lda #8
  sta OHEIGHT,x
  cpy $C526
  bcc moving
  lda #184
  sta OYL,x
  lda #1
  sta OSTATUS,x
  lda #0
  sta OVYH,x
  lda $C525
  beq moving
  \ Real-load fixture: the 18 resting objects occupy distinct background cells.
  tya
  sec
  sbc $C526
  tay
  lda restcols,y
  tay
  lda #13
  sta LOOK+11*42,y
  tya
  asl a
  asl a
  asl a
  asl a
  clc
  adc #4
  sta OXL,x
  tya
  lsr a
  lsr a
  lsr a
  lsr a
  sta OXH,x
  lda #5
  sta OFL,x
moving: inc DUMMY
  lda DUMMY
  cmp $C524
  bcc item
  ldx XS
  rts
itemx: .byte 32 40 48 56 64 72 80 88 96 104 128 136 144 152 160 168 176 184 192 200 208 216 224 232 240 248 16 24 32 40 48 56
restcols: .byte 1 2 3 4 5 6 8 9 10 11 12 13 14 15 17 18 19 20
END-CODE
CODE TEST_COMMAND
  stx XS
  lda TESTOP
  cmp #1
  bne touch
  ldx COLLIDE_AXIS
  lda COLLIDE_DELTA
  jsr SWEEP_AXIS
  sta COLLIDE_RESULT
  jmp done
touch: cmp #2
  bne wake
  jsr BOX_TOUCH
  sta TOUCH_RESULT
  jmp done
wake: cmp #3
  bne alloc
  jsr WAKE_THINGS
  jsr UPDATE_AWAKE
  jmp done
alloc: cmp #4
  bne done
  lda #3
  jsr ALLOC_OBJ
  sta ACTUAL_COUNT
done: lda #0
  sta TESTOP
  inc TESTDONE
  ldx XS
  rts
END-CODE
CODE DELAY_STEP
  stx XS
  lda STEP_DELAY
  beq done
  tay
outer: ldx #0
inner: dex
  bne inner
  dey
  bne outer
done: ldx XS
  rts
END-CODE

\ Delays are only enabled by the real/limit stress fixture.
CODE BENCH_SOUND
  lda BENCHMODE
  beq done
  stx XS
  ldx #0
whole: dex
  bne whole
  ldx #42
tail: dex
  bne tail
  ldx XS
done: rts
END-CODE
CODE BENCH_LOGIC
  lda BENCHMODE
  beq done
  stx XS
  ldy #7
outer: ldx #0
inner: dex
  bne inner
  dey
  bne outer
  ldx #100
tail: dex
  bne tail
  ldx XS
done: rts
END-CODE

: LOGIC
  THROTTLE-STEP WAKE-OBJECTS MOVE-OBJECTS BENCH_LOGIC
  1 STEPS +!
  ROTATE C@ 1+ 3F AND ROTATE C!
  DELAY_STEP ;
: WAIT-READY BEGIN READY C@ 0= UNTIL ;
CODE PAD_MOVE_AXIS \ A is an axis's 2 pad bits, X is 0 or 2
  cmp #1
  beq plus
  cmp #2
  bne done
  lda #$F0
  ldy #$FF
  bne move
plus: lda #16
  ldy #0
move: clc
  adc TARGETX,x
  sta TARGETX,x
  tya
  adc TARGETX+1,x
  sta TARGETX+1,x
done: rts
END-CODE
CODE PAD_MOVE
  stx XS
  lda PAD
  and #3
  ldx #0
  jsr PAD_MOVE_AXIS
  lda PAD
  lsr a
  lsr a
  and #3
  ldx #2
  jsr PAD_MOVE_AXIS
  ldx XS
  rts
END-CODE
: PAD-TARGET PADS PAD_MOVE ;
: TEST-EDIT
  NEWKIND C@ NEWLOOK C@ CELLX C@ CELLY C@ CHANGE-CELL DROP
  WAKE-REST 0 TESTOP ! 1 TESTDONE +! ;
: TEST-BURST
  0 BURSTRESULT !
  21 FOR
    NEWKIND C@ NEWLOOK C@ CELLX C@ CELLY C@ CHANGE-CELL IF 1 BURSTRESULT +! THEN
    CELLX C@ 1+ CELLX C!
  NEXT
  WAKE-REST 0 TESTOP ! 1 TESTDONE +! ;
: FRAME
  TESTOP @ 6 = IF TEST-BURST ELSE TESTOP @ 5 = IF TEST-EDIT ELSE TESTOP @ IF TEST_COMMAND THEN THEN THEN
  PAD-TARGET BENCH_SOUND
  WAKE-REST PREPARE_STAGE_DIRTY
  TEST_SHAKE_REQUEST PREPARE-STEP SEND_STAGE
  STRESS @ IF LOGIC THEN
  DRAW-OBJECTS
  WAIT-READY PREPARE_DIRTY
  PADS BENCH_SOUND SEND_COMMIT
  WAIT-READY ;
: MAIN
  COLD TEST_SHAKE_ORDERS TEST_MAP
  2A COLS C! 22 ROWS C!
  1A0 MAXX ! 150 MAXY !
  160 MAXLX ! 130 MAXLY !
  0 TARGETX ! 0 TARGETY !
  0 TESTOP ! 0 TESTDONE ! 0 BURSTRESULT ! 1 STRESS ! 0 STEP_DELAY ! 0 TEST_SHAKE !
  SETUP C528 C@ IF SPRITE-WINDOW-ON THEN TEST_HUD POOL-INIT C525 C@ BENCHMODE C! C527 C@ THROTTLE_ENABLED C! 18 FOCUSX ! B0 FOCUSY ! 85 FRAMEBANK C! DUMMIES INIT_SCREEN
  WAIT-READY 1 ATOMIC ! 10 CAMSTEP ! BEGIN FRAME AGAIN ;
DECIMAL
