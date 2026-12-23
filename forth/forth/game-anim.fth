\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-anim.fth: the choice of the hero's picture, by scripts/characterSprite.gml and the end of characterStepEvent.gml.
HEX HIDE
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
CODE ANIMATE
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
nopush: lda H_WHIPPING
  ora H_WHIPTIMER      \ his arm is out in the last step of the whip too, though he is free again
  beq hands
  lda #A_ATTACK        \ a picture a step
  sta ANIM
  lda #10
  ldy IG_ATTACK
  bne blade
  lda #11
blade: sec
  sbc H_WHIPTIMER
  bcs late
  lda #0               \ the whip's first picture stays for two steps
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
  lda ANIMAT+1
wrap: cmp ANIM_LENGTH,y
  bcc fits
  sbc ANIM_LENGTH,y
  bcs wrap
fits: sta ANIMAT+1
  clc
  adc ANIM_START,y
  tay
  lda ANIM_FRAMES,y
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

\ --- sounds. The original has the lines for landing and pushing, but commented out: 0 is like the original ---
0 CONSTANT LANDPUSH
CODE IN_AIR \ A = state; carry set for 15 and 16
  cmp #15
  bcc no
  cmp #17
  bcs not
  sec
no: rts
not: clc
  rts
END-CODE
CODE NOISE ( -- effect | 0 )
  dex
  dex
  lda #0
  sta 1,x
  lda PUSHWAIT
  beq p0
  dec PUSHWAIT
p0: lda H_HP
  cmp OLDHP
  beq whole
  ldy #10
  lda H_DEAD
  bne give1
  ldy #11              \ a long fall, or what a creature did: that is said already
  lda OLDNOISE
  beq give1
  ldy #0
give1: jmp give
whole: lda H_DEAD
  ora H_STUN
  bne none1
  lda IN               \ jumped: A went down and he now goes up, which he did not before
  and NEWDOWN
  bpl nojump
  lda H_VY+1
  bpl nojump
  lda H_STATE
  jsr IN_AIR
  bcc nojump
  lda OLDSTATE
  jsr IN_AIR
  bcc jump
  lda OLDVY
  bmi nojump
jump: ldy #1
  bne give
nojump: lda CLIMBWAIT
  beq noclimb
  dec CLIMBWAIT
  bne noclimb
  lda CLIMBSIDE
  eor #1
  sta CLIMBSIDE
  clc
  adc #24
  tay
  bne give
none1: jmp none
noclimb: lda H_STATE
  cmp #14
  bne nowait
  lda CLIMBWAIT
  bne nowait
  lda H_VY
  ora H_VY+1
  beq nowait
  lda #8
  sta CLIMBWAIT
nowait: lda #LANDPUSH
  beq none
  lda PUSHED
  beq nopush
  lda PUSHWAIT
  bne nopush
  lda #19
  sta PUSHWAIT
  ldy #27
  bne give
nopush: lda OLDSTATE
  jsr IN_AIR
  bcc none
  lda H_STATE
  cmp #14
  bcs none
  ldy #2
  bne give
none: ldy #0
give: tya
  sta 0,x
  rts
END-CODE
DECIMAL
