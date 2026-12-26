\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ oBall2 starts at (40,186). His chest stop is x=456, so the ball stays
\ supported by the floor to the left of the platform even as it rises.
\ oChain2 draws the links at the four quarters between it and him.
  lda EN_BALL_X
  ora EN_BALL_X+1
  bne distance
  lda #40
  sta EN_BALL_X
distance:
  sec
  lda EN_O+MAN+1
  sbc EN_BALL_X
  sec
  sbc #10                 \ widths, as BALL_FAR does for the game
  bcs wide
  lda #0
wide:
  cmp #24
  bcs pull
  sta $5205
  sta $5206
  lda $5205               \ horizontal separation squared
  sta EN_KX
  lda $5206
  sta EN_N
  sec
  lda #173                \ 186 less the vertical bounds
  sbc EN_O+MAN+4
  tay
  lda #0
  sbc EN_O+MAN+5
  bmi links
  bne pull
  cpy #24
  bcs pull
  sty $5205
  sty $5206
  clc
  lda $5205
  adc EN_KX
  tay
  lda $5206
  adc EN_N
  cmp #2
  bcc links
  bne pull
  cpy #64
  bcc links
pull:
  sec
  lda EN_O+MAN+1
  sbc #24
  sta EN_BALL_X
  lda EN_O+MAN+2
  sbc #0
  sta EN_BALL_X+1
links:
  ldx #MAN
  jsr EN_AT
  sec
  lda EN_O+MAN+1
  sbc EN_BALL_X
  sta EN_RL              \ dx is always 0..34
  clc
  lda EN_PY
  adc EN_VIEWY
  tay
  lda EN_PY+1
  adc #0
  sta EN_M
  tya
  sec
  sbc #186
  sta EN_KX
  lda EN_M
  sbc #0
  sta EN_M               \ signed dy
  lda #2                 \ start both accumulators with rounding for /4
  sta EN_T+2
  sta EN_T+3
  lda #0
  sta EN_T+4
  lda #4
  sta EN_K
link:
  clc
  lda EN_T+2
  adc EN_RL
  sta EN_T+2
  lsr a
  lsr a
  jsr ball_x
  clc
  lda EN_T+3
  adc EN_KX
  sta EN_T+3
  sta EN_PY
  lda EN_T+4
  adc EN_M
  sta EN_T+4
  cmp #$80
  ror a
  ror EN_PY
  cmp #$80
  ror a
  ror EN_PY
  sta EN_PY+1
  jsr ball_y
  lda #EN_CHAIN_LINK
  jsr EN_PUT
  dec EN_K
  bne link
  jsr EN_HE
  lda #0
  jsr ball_x
  lda #0
  sta EN_PY
  sta EN_PY+1
  jsr ball_y
  lda #EN_IRON_BALL
  jmp EN_PUT
ball_x:
  clc
  adc EN_BALL_X
  tay
  lda EN_BALL_X+1
  adc #0
  sta EN_PX+1
  tya
  sec
  sbc EN_VIEW
  sta EN_PX
  lda EN_PX+1
  sbc EN_VIEW+1
  sta EN_PX+1
  rts
ball_y:
  clc
  lda EN_PY
  adc #186
  sta EN_PY
  lda EN_PY+1
  adc #0
  sta EN_PY+1
  sec
  lda EN_PY
  sbc EN_VIEWY
  sta EN_PY
  lda EN_PY+1
  sbc #0
  sta EN_PY+1
  rts
