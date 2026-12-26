\ Assembled at $DE00 in the hero-only banks by compiler/game-bank.js.
\ DRAW_FRAME and its window tables work in the mapped page.
  jmp hero
  jmp head
head:
  lda #$81
  sta HERO_LAYER_BUDGET
  jsr HERO_AT
  lda HERO_HEAD_FRAME
  jmp DRAW_FRAME
hero:
  lda MOBS_HOME
  cmp #COLD_BANK
  beq game
  cmp #START_BANK
  bne body
game:
  lda LOADING
  bne room
  bit READY             \ the stage is still queued, so the commit has another picture
  bvc body
room:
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
  jsr jet
  jsr body
  bcs done
  jsr cape
  lda H_FLIGHT
  and #HF_PARA_OPEN
  beq done
  jsr origin
  lda #LAYER_PARA
  jmp DRAW_FRAME
done: rts
body:
  jsr HERO_AT
  lda HERO_FRAME_PAGE
  beq primary
  lda FRAMENO
  jmp DRAW_FRAME
primary:
  ldx #<DRAW_FRAME
  ldy #>DRAW_FRAME
  jmp DRAW_PRIMARY_HERO

\ Lower OAM slots draw in front. The arrow and back of the jetpack are in front.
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
jet:
  lda H_GEAR_LO
  and #HG_JET
  beq skip
  lda H_WHIPPING
  bne skip
  lda ANIM
  cmp #A_EXIT
  beq pack
  cmp #A_CLIMBROPE
  bcc skip
  cmp #A_ROPEDOWN+1
  bcs skip
pack:
  jsr origin
  lda #LAYER_JET_BACK
  jmp DRAW_FRAME
cape:
  lda H_FLIGHT
  and #HF_CAPE_OPEN
  beq skip
  lda H_GEAR_LO
  and #HG_CAPE
  beq skip
  jsr origin
  ldy #LAYER_CAPE_L
  lda H_FACE+1
  bmi flash
  ldy #LAYER_CAPE_R
  bne flash
origin:
  jsr HERO_AT
  lda #0                \ the layer frames have their own left and right art
  sta FACING
  rts
