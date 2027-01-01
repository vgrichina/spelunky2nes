\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-pose.fth: the choice of the hero's picture, by scripts/characterSprite.gml and the end of characterStepEvent.gml. In bank 22, behind its second
\ door: ANIMATE of game-gone.fth calls it once a step.
HEX HIDE
\ as in game-hero.fth
CODE CELLPTR \ A = column, Y = row, inside the level -> PTR into KIND. Keeps X
  sty $5205
  ldy COLS
  sty $5206
  clc
  adc $5205
  sta PTR
  lda $5206
  adc #>KIND
  sta PTR+1
  ldy #0
  rts
END-CODE
CODE CELLFLAGS \ A = column, Y = row -> A = flags of the kind; outside is solid. Keeps X
  cmp COLS
  bcs out
  cpy ROWS
  bcs out
  jsr CELLPTR
  lda (PTR),y
  tay
  lda KIND_FLAGS,y
  rts
out: lda #1
  rts
END-CODE
\ --- which picture of the hero ---
CODE SIZE16 \ A = low, Y = high of a signed number -> TEMP, A = high of its size
  sta TEMP
  tya
  bpl plus
  lda #0
  sec
  sbc TEMP
  sta TEMP
  tya
  eor #$FF
  adc #0
plus: rts
END-CODE
CODE WHOA? \ carry set if there is nothing solid at x-2, y+9: he stands at an edge
  lda H_X
  sec
  sbc #2
  sta GX
  lda H_X+1
  sbc #0
  sta GX+1
  tay
  lda GX
  jsr PIXEL_CELL
  sta GTMP
  lda H_Y
  clc
  adc #9
  sta GY
  lda H_Y+1
  adc #0
  sta GY+1
  tay
  lda GY
  jsr PIXEL_CELL
  tay
  lda GTMP
  jsr CELLFLAGS
  lsr a
  bcs solid
  ldy #0
loop: cpy H_BLOCKCOUNT
  bcs edge
  sty GTMP
  tya
  asl a
  asl a
  tay
  lda GX
  sec
  sbc H_BLOCKS,y
  sta TEMP
  lda GX+1
  sbc H_BLOCKS+1,y
  bne next
  lda TEMP
  cmp #16
  bcs next
  lda GY
  sec
  sbc H_BLOCKS+2,y
  sta TEMP
  lda GY+1
  sbc H_BLOCKS+3,y
  bne next
  lda TEMP
  cmp #16
  bcc solid
next: ldy GTMP
  iny
  bne loop
edge: sec
  rts
solid: clc
  rts
END-CODE
CODE SPEED8 \ A = speed below 1
  sta ANIMSPEED
  lda #0
  sta ANIMSPEED+1
  rts
END-CODE
CODE RUNSPEED \ 0.1 + a tenth of GY: 1/16 + 1/32 + 1/256
  lda GY+1
  sta GTMP
  lda GY
  .rep 4
  lsr GTMP
  ror a
  .end
  sta TEMP
  lsr a
  clc
  adc TEMP
  clc
  adc GY+1
  clc
  adc #26
  jmp SPEED8
END-CODE
CODE CLIMBSPEED \ 0.4 of the bigger speed: 1/4 + 1/8 + 1/32, at most 1
  lda H_VY
  ldy H_VY+1
  jsr SIZE16
  sta GTMP
  cmp GY+1
  bcc other
  bne mine
  lda TEMP
  cmp GY
  bcs mine
other: lda GY
  sta TEMP
  lda GY+1
  sta GTMP
mine: lda GTMP
  cmp #2
  bcs one
  lsr GTMP
  ror TEMP
  lsr TEMP
  lda TEMP
  lsr a
  pha
  lsr a
  lsr a
  sta GTMP
  pla
  clc
  adc TEMP
  clc
  adc GTMP
  jmp SPEED8
one: lda #$FF
  jmp SPEED8
END-CODE
GY 1 + CONSTANT GY_HIGH
ANIMAT 1 + CONSTANT AT_HIGH
CODE SPEED_ACROSS \ GY = the size of his speed along x
  lda H_VX
  ldy H_VX+1
  jsr SIZE16
  sta GY+1
  lda TEMP
  sta GY
  rts
END-CODE
CODE AT_EDGE \ as WHOA?, keeps the high byte of GY
  lda GY+1
  pha
  jsr WHOA?
  pla
  sta GY+1
  rts
END-CODE
CODE POSE_FLIPS \ from duck to hang: 0.8 pictures a step from its start
  lda #11
  sec
  sbc H_DUCKFRAMES
  bcs f1
  lda #0
f1: sta $5205
  lda #205
  sta $5206
  lda $5206
  sta ANIMAT+1
  lda #0
  sta ANIMAT
  sta ANIMSPEED
  sta ANIMSPEED+1
  rts
END-CODE
CODE CHOOSE_POSE
  .fast POSES pose.fth rts   \ the rule: forth/stitch/pose.fth
END-CODE
CODE POSE
  stx XSAVE
  jsr CHOOSE_POSE
  ldy ANIM
  lda HHERO
  cmp #1
  beq damsel
  cmp #2
  beq tunnel
  jmp ordinary
damsel: lda DAMSEL_ANIMS,y
  jmp costume
tunnel: lda TUNNEL_ANIMS,y
costume: tay
ordinary:
  lda #$FF
  sta HERO_HEAD_FRAME
  lda ANIM_PAGE,y
  sta HERO_FRAME_PAGE
  lda ANIMAT+1
wrap: cmp ANIM_LENGTH,y
  bcc fits
  sbc ANIM_LENGTH,y
  bcs wrap
fits: sta ANIMAT+1
  clc
  adc ANIM_START,y
  tay
  lda HERO_FRAME_PAGE
  bne extra
  lda ANIM_PRIMARY_HEADS,y
  sta HERO_HEAD_FRAME
  lda ANIM_FRAMES,y
  jmp remembered
extra: lda ANIM_HEAD_FRAMES,y
  sta HERO_HEAD_FRAME
  lda ANIM_EXTRA_FRAMES,y
remembered:
  sta FRAMENO
  lda ANIMAT
  clc
  adc ANIMSPEED
  sta ANIMAT
  lda ANIMAT+1
  adc ANIMSPEED+1
  sta ANIMAT+1
  ldy #0
  ldx H_VX+1
  cpx #2
  bcc slow
  cpx #$FE
  bcc fast
  bne slow
  lda H_VX
  bne slow
fast: iny
slow: sty WASFAST
  ldx XSAVE
  rts
END-CODE
SHOW
DECIMAL
