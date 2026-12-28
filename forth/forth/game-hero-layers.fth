\ Assembled at $DE00 in the hero-only banks by compiler/game-bank.js.
\ DRAW_FRAME and its window tables work in the mapped page.
  jmp hero
  jmp head
head:
  lda HERO_LAYER_BUDGET
  and #1
  beq done
  lda OAMNEXT
  beq done
  cmp #224
  bcs done
  lda HERO_LAYER_BUDGET
  ora #8
  sta HERO_LAYER_BUDGET
  jsr backPose
  bcs done
  lda H_GEAR_LO
  and #HG_JET
  beq cape
  lda OAMNEXT
  pha
  jsr sideJet
  pla
  jsr markA
cape:
  lda H_GEAR_LO
  and #HG_CAPE
  beq done
  lda OAMNEXT
  pha
  jsr sideCape
  jmp mark
hero:
  lda MOBS_HOME
  cmp #COLD_BANK
  beq game
  cmp #START_BANK
  beq game
  bne body
game:
  lda H_GEAR_LO
  and #HG_CAPE|HG_JET
  ora H_FLIGHT
  ora IG_BOW
  beq body
  lda SHOWN
  cmp #16
  bcs body
  lda LOOSE
  cmp #8
  bcs body
  lda OAMNEXT
  cmp #64               \ leave at least 48 OAM slots for the body and the scene
  bcs body
  lda #1
  sta HERO_LAYER_BUDGET
  jsr arrow
  jsr backPose
  bcc heroBody
  lda H_GEAR_LO
  and #HG_CAPE
  beq jet
  lda OAMNEXT
  pha
  jsr backCape
  pla
  jsr markA
jet:
  lda H_GEAR_LO
  and #HG_JET
  beq heroBody
  lda OAMNEXT
  pha
  jsr backJet
  pla
  jsr markA
heroBody:
  jsr body
  bcs done
  lda H_FLIGHT
  and #HF_PARA_OPEN
  beq done
  jsr origin
  lda OAMNEXT
  pha
  lda #LAYER_PARA
  jsr DRAW_FRAME
  pla
  jsr markA
  clc                   \ marking leaves any carry; set would mean a full list and skip the rest
done: rts
body:
  jsr accent
  jsr HERO_AT
  lda HERO_FRAME_PAGE
  beq primary
  lda FRAMENO
  jmp DRAW_FRAME
primary:
  ldx #<DRAW_FRAME
  ldy #>DRAW_FRAME
  jmp DRAW_PRIMARY_HERO

accent:
  lda OAMNEXT
  cmp #224             \ keep room for the complete body when OAM is nearly full
  bcs none
  lda HERO_HEAD_FRAME
  cmp #$FF
  beq none
  lda OAMNEXT
  pha
  jsr HERO_AT
  lda HERO_HEAD_FRAME
  jsr DRAW_FRAME
mark:
  pla
markA:
  tax
  ldy OAMNEXT
  lda #BLINK_ACTOR
  jmp BLINK_MARK_LOCAL
none: clc
  rts

\ Lower OAM slots draw in front. Front gear leaves room for the back pose.
arrow:
  lda IG_BOW
  beq skip
  ldy HELD+1
  bne skip
  ldy HELD
  lda OTYPE,y
  cmp #IT_BOW
  bne skip
  jsr origin
  lda IG_BOW+1
  bne bomb
  lda #LAYER_ARROW_L
  ldy H_FACE+1
  bmi put
  lda #LAYER_ARROW_R
  bne put
bomb:
  ldy #LAYER_BOMB_L
  lda H_FACE+1
  bmi flash
  ldy #LAYER_BOMB_R
flash:
  lda H_TIME
  and #1
  clc
  sty TEMP
  adc TEMP
put: jmp DRAW_FRAME
skip: rts
backPose:
  lda H_WHIPPING
  bne side
  lda H_STATE
  cmp #H_CLIMB
  beq back
  lda ANIM
  cmp #A_EXIT
  beq back
side: clc
  rts
back: sec
  rts
backJet:
  lda OAMNEXT
  cmp #12               \ two earlier pieces, four for the pack, two for a back pose
  bcs absent
  lda HERO_LAYER_BUDGET
  ora #4
  sta HERO_LAYER_BUDGET
  jsr origin
  lda #LAYER_JET_BACK
  jmp DRAW_FRAME
backCape:
  lda OAMNEXT
  cmp #20               \ four earlier pieces, two for the cape, two for a back pose
  bcs absent
  lda HERO_LAYER_BUDGET
  ora #2
  sta HERO_LAYER_BUDGET
  jsr origin
  lda #LAYER_CAPE_BACK
  jmp DRAW_FRAME
sideJet:
  jsr HERO_AT
  lda #LAYER_JET_SIDE
wear: jmp DRAW_FRAME
absent: clc
  rts
sideCape:
  jsr HERO_AT
  lda H_FLIGHT
  and #HF_CAPE_OPEN
  beq closed
  ldy #LAYER_CAPE_OPEN
  lda H_TIME
  and #1
  bpl phase
closed:
  lda H_VX
  ora H_VX+1
  bne running
  lda #LAYER_CAPE_DOWN
  bne wear
running:
  ldy #LAYER_CAPE_RUN
  lda H_TIME
  and #15
  sta TEMP
  lda H_TIME
  lsr a
  lsr a
  lsr a
  lsr a
  clc
  adc TEMP              \ 16 modulo 5 is 1
reduce: cmp #5
  bcc phase
  sbc #5
  bcs reduce
phase: sty TEMP
  clc
  adc TEMP
  bcc wear
origin:
  jsr HERO_AT
  lda #0                \ the layer frames have their own left and right art
  sta FACING
  rts
