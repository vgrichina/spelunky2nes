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
CODE POSE
  stx XSAVE
  lda MODE
  cmp #1
  bne lives
  lda #A_EXIT
  sta ANIM
  lda #$80
  sta ANIMSPEED
  lda #0
  sta ANIMSPEED+1
  jmp frame
lives: lda H_DEAD
  ora H_STUN
  beq moves
  lda #102             \ 0.4
  sta ANIMSPEED
  lda #0
  sta ANIMSPEED+1
  lda H_VX
  ora H_VX+1
  bne flies
  ldy #A_STUN
  lda H_DEAD
  beq set1
  ldy #A_DEAD
set1: sty ANIM
  jmp frame
flies: lda H_BOUNCED
  beq first
  ldy #A_BOUNCE
  lda H_VY+1
  bmi set1
  ldy #A_DROP
  bne set1
first: ldy #A_DIELEFT
  lda H_VX+1
  bmi set1
  ldy #A_DIERIGHT
  bne set1
moves: lda H_VX
  ldy H_VX+1
  jsr SIZE16
  sta GY+1             \ GY = speed along x
  lda TEMP
  sta GY
  ldy ANIM
  lda H_STATE
  cmp #10
  bne n10
  lda GY+1
  pha
  jsr WHOA?            \ uses GY, keeps the carry in the next four lines
  pla
  sta GY+1
  ldy #A_STAND
  bcc chosen1
  lda #154             \ 0.6
  jsr SPEED8
  ldy #A_WHOA
chosen1: jmp chosen
n10: cmp #11
  bne n11
  jsr RUNSPEED
  ldy #A_RUN
  lda IN
  and #8
  beq chosen1
  ldy #A_LOOKRUN
  bne chosen1
n11: cmp #12
  bne n12
  lda WASFAST          \ in a run with Down, scripts/characterStepEvent.gml 699-727: the speed it had
  beq crawls
  lda IN
  and #3
  beq crawls
  lda ANIMSPEED
  ora ANIMSPEED+1
  bne ducks
  inc ANIMSPEED+1      \ after the whip: 1
  bne ducks
crawls: lda #205       \ 0.8
  jsr SPEED8
ducks: ldy #A_DUCK
  lda GY
  ora GY+1
  beq chosen1
  ldy #A_CRAWL
  lda GY+1
  cmp #3
  bcc chosen1
  ldy #A_RUN
  bne chosen1
n12: cmp #13
  bne n13
  jsr RUNSPEED
  ldy #A_LOOK
  lda GY
  ora GY+1
  beq chosen1
  ldy #A_LOOKRUN
  bne chosen1
n13: cmp #15
  bne n15
  ldy #A_JUMP
  bne chosen
n15: cmp #16
  bne n16
  cmp PREV1
  bne chosen
  cmp PREV2
  bne chosen
  ldy #A_FALL
  bne chosen
n16: cmp #23
  bne n23
  ldy #A_HANG
  bne chosen
n23: cmp #14
  bne n14
  jsr CLIMBSPEED
  ldy ANIM             \ on a rope CLIMBS of game-rare.fth has put it there
  cpy #A_CLIMBROPE
  beq chosen
  cpy #A_ROPEDOWN
  beq chosen
  ldy #A_CLIMB
  bne chosen
n14: cmp #24
  bne chosen
  ldy #A_FLIP
chosen: sty ANIM
  lda PREV1
  sta PREV2
  lda H_STATE
  sta PREV1
  cmp #14
  beq nopush
  cmp #24
  beq flip
  lda H_PUSH+1
  bne push
  lda H_PUSH
  cmp #21
  bcc nopush
push: lda #A_PUSH
  sta ANIM
nopush: lda H_WHIPTIMER \ his arm is out in the last step too, though he is free again
  beq hands
  lda #A_ATTACK        \ a picture a step
  sta ANIM
  lda #11
  sec
  sbc H_WHIPTIMER
  bcs late
  lda #0               \ the first picture of whip and mattock stays for two steps
late: sta ANIMAT+1
  lda #0
  sta ANIMAT
  sta ANIMSPEED
  sta ANIMSPEED+1
  beq frame
hands: lda GY+1       \ 4 pixels a step or more: a picture a step
  cmp #4
  bcc frame
  lda #0
  sta ANIMSPEED
  lda #1
  sta ANIMSPEED+1
frame: ldy ANIM
  lda HHERO
  cmp #1
  beq damsel
  cmp #2
  beq tunnel
  lda H_GEAR_LO
  and #HG_JET
  bne jet
  lda H_GEAR_LO
  and #HG_CAPE
  beq basic
  lda H_FLIGHT
  and #HF_CAPE_OPEN
  bne ordinary
  lda CAPE_ANIMS,y
  jmp costume
basic: lda MOBS_HOME
  cmp #COLD_BANK
  beq normal
  cmp #START_BANK
  bne ordinary
normal: lda BASIC_ANIMS,y
  jmp costume
damsel: lda DAMSEL_ANIMS,y
  jmp costume
tunnel: lda TUNNEL_ANIMS,y
  jmp costume
jet: cpy #A_CLIMB
  bne jetleft
  lda H_FACE+1
  bmi jetleft
  lda JETR_ANIMS,y
  jmp costume
jetleft: lda JET_ANIMS,y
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
flip: lda #11          \ from duck to hang: 0.8 pictures a step from its start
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
  beq frame
END-CODE
SHOW
DECIMAL
