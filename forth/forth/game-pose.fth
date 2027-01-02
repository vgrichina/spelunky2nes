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
GX 1 + CONSTANT GX_HIGH
GY 1 + CONSTANT GY_HIGH
CODE WHOA? \ carry set if there is nothing solid at x-2, y+9
  .fast EDGE-POINT gamea-pose.fth ldy GY_HIGH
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
GY CONSTANT SPEED_SIDE
FAST-WORDS gamea-pose.fth
CODE RUNSPEED
  .fast RUN-ANIMATION-SPEED r3-game-pose.fth rts
END-CODE
CODE CLIMBSPEED
  .fast CLIMB-ANIMATION-SPEED r3-game-pose.fth rts
END-CODE
ANIMAT 1 + CONSTANT AT_HIGH
CODE SPEED_ACROSS
  .fast ACROSS-SPEED r3-game-pose.fth rts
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
H_VX CONSTANT HERO_SPEED_LO
H_VX 1 + CONSTANT HERO_SPEED_HI
TEMP CONSTANT T0
CODE POSE
  stx XSAVE
  .fast ANIMATE-HERO r3-game-pose.fth ldx XSAVE
  rts
END-CODE
SHOW
DECIMAL
