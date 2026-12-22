\ Stress fixture: 16 walking bodies and 28 falling bodies.
HEX
VARIABLE TESTOP
VARIABLE TESTDONE
VARIABLE STRESS
VARIABLE STEP_DELAY
VARIABLE PROFILED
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
  ldy #1
  lda #3
  sta (OBJ),y
  iny
  lda DUMMY
  asl a
  asl a
  sta TEMP
  asl a
  ldx $C523
  cpx #20
  beq narrow
  asl a
  jmp place
narrow: clc
  adc TEMP
place: clc
  adc #24
  sta (OBJ),y
  iny
  lda #0
  adc #0
  sta (OBJ),y
  iny
  lda #176
  sta (OBJ),y
  ldy #7
  lda #1
  sta (OBJ),y
  inc DUMMY
  lda DUMMY
  cmp $C523
  bcc loop
item: lda #2
  jsr ALLOC_OBJ
  ldy #2
  lda DUMMY
  sec
  sbc $C523
  tax
  lda itemx,x
  sta (OBJ),y
  iny
  lda #0
  cpx #26
  bcc itemhi
  lda #1
itemhi: sta (OBJ),y
  iny
  lda #40
  sta (OBJ),y
  ldy #9
  lda #2
  sta (OBJ),y
  ldy #15
  lda #1
  sta (OBJ),y
  ldy #21
  lda #8
  sta (OBJ),y
  inc DUMMY
  lda DUMMY
  cmp $C524
  bcc item
  ldx XS
  rts
itemx: .byte 32 40 48 56 64 72 80 88 96 104 128 136 144 152 160 168 176 184 192 200 208 216 224 232 240 248 16 24 32 40 48 56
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
: LOGIC
  WAKE-OBJECTS MOVE-OBJECTS
  1 STEPS +!
  ROTATE C@ 1+ 3F AND ROTATE C!
  DELAY_STEP ;
: WAIT-READY BEGIN READY C@ 0= UNTIL ;
CODE PAD_MOVE_AXIS \ A is an axis's 2 pad bits, X is 0 or 2
  cmp #1
  beq plus
  cmp #2
  bne done
  lda #$F8
  ldy #$FF
  bne move
plus: lda #8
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
: FRAME
  TESTOP @ IF TEST_COMMAND THEN
  PAD-TARGET PREPARE SHIFT-OBJECTS SEND
  STRESS @ IF LOGIC THEN
  WAIT-READY
  PAD-TARGET PREPARE DRAW-OBJECTS SEND
  WAIT-READY ;
: MAIN
  COLD TEST_MAP
  2A COLS C! 22 ROWS C!
  1A0 MAXX ! 150 MAXY !
  160 MAXLX ! 130 MAXLY !
  0 TARGETX ! 0 TARGETY !
  0 TESTOP ! 0 TESTDONE ! 1 STRESS ! 0 STEP_DELAY !
  SETUP POOL-INIT 85 FRAMEBANK C! DUMMIES INIT_SCREEN
  WAIT-READY BEGIN FRAME AGAIN ;
DECIMAL
