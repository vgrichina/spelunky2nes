\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-anim.fth: the sound of what the hero does. The choice of his picture is in game-pose.fth.
HEX HIDE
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
  beq wounded
  lda $7F79            \ HL_LAVA: bit 1 is a pool, oPlayer1.gml 467-473
  and #2
  beq give1
  ldy #41
  bne give1
wounded: bit $7F79    \ the spear and crush branches have no cue
  bmi none1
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
