\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-ball.fth: ball and chain, Kali's second punishment: objects/oBall.gml and what characterStepEvent.gml 899-925 does to him. The first part is
\ compiled before the hero, in bank 123 at A000, and reached through BALL_LEASH and BALL_TUG of game-draw-head.fth; compiler/game-link.js puts BALL_STEP behind IG_MOVE in bank 18, the rest into item-altar.fth.
\ ORIG and ORIG + 2: low bytes of his speeds before those below 0.1 became 0, from H_APPLY.
HEX
7E65 CONSTANT BALLS    \ 80 + slot of the ball, 0: there is none. 7E45 belongs to game-say.fth
608 CONSTANT FARX      \ BOX2: from the ball to him, 2 bytes each way
609 CONSTANT FARXH
60B CONSTANT FARYH
614 CONSTANT ORIG_Y
7AD5 CONSTANT H_VXH
7AD7 CONSTANT H_VYH
CODE BALL_FAR \ Y = slot of the ball: BOX2, BOX2+2 = from it to him, CELL, LASTCELL = their sizes, FF at most. Carry: 24 pixels or more are between the two
  sec
  lda H_X
  sbc OXL,y
  sta BOX2
  lda H_X+1
  sbc OXH,y
  sta BOX2+1
  sec
  lda H_Y
  sbc OYL,y
  sta BOX2+2
  lda H_Y+1
  sbc OYH,y
  sta BOX2+3
  lda BOX2
  sta FIRSTPERP
  lda BOX2+1
  jsr size
  sta CELL
  lda BOX2+2
  sta FIRSTPERP
  lda BOX2+3
  jsr size
  sta LASTCELL
  sec                  \ half of his width and of the ball's
  sbc #$0D
  bcs high
  lda #0
high: cmp #$18
  bcs far
  sta $5205
  sta $5206
  lda $5205
  sta FIRSTPERP
  lda $5206
  sta LASTPERP
  sec
  lda CELL
  sbc #$0A
  bcs wide
  lda #0
wide: cmp #$18
  bcs far
  sta $5205
  sta $5206
  lda $5205
  clc
  adc FIRSTPERP
  sta FIRSTPERP
  lda $5206
  adc LASTPERP
  sta LASTPERP
  lda FIRSTPERP
  cmp #$40
  lda LASTPERP
  sbc #2
far: rts
size: beq plus
  cmp #$FF
  bne big
  sec
  lda #0
  sbc FIRSTPERP
  bne out
big: lda #$FF
out: rts
plus: lda FIRSTPERP
  rts
END-CODE
CODE CHAIN_TAUT \ carry: see BALL_FAR
  lda BALLS
  and #$7F
  tay
  jmp BALL_FAR
END-CODE
CODE BALL_SWINGS
  lda H_VX+1      \ a quarter of it, the other way
  sta LASTPERP
  bpl right
  jsr turn
right: jsr half
  jsr half
  lda H_VX+1
  bne back
  lda H_VX
  cmp #$1A
  bcs back
  lda #0
  sta H_VX
  beq out
back: lda LASTPERP
  bmi out
  jmp turn
out: rts
half: lda H_VX
  clc
  adc #1
  sta H_VX
  bcc h
  inc H_VX+1
h: lsr H_VX+1
  ror H_VX
  rts
turn: sec
  lda #0
  sbc H_VX
  sta H_VX
  lda #0
  sbc H_VX+1
  sta H_VX+1
  rts
END-CODE
CODE H_LEASH \ between his speeds and his move
  .fast LEASH leash.fth rts   \ the rule: forth/stitch/leash.fth
END-CODE
ORIG 1 + CONSTANT BALL_RESTS
CELL CONSTANT BALL_GAPX
LASTCELL CONSTANT BALL_GAPY
LASTPERP CONSTANT BALL_SIGN
BOX2 CONSTANT BALL_TOXL
BOX2 1 + CONSTANT BALL_TOXH
BOX2 2 + CONSTANT BALL_TOYL
BOX2 3 + CONSTANT BALL_TOYH
OVXL CONSTANT BALL_VXL
OVXH CONSTANT BALL_VXH
OVYL CONSTANT BALL_VYL
OVYH CONSTANT BALL_VYH
H_VX CONSTANT H_VXL
CODE BALL_APART \ X = slot. Carry: see BALL_FAR
  txa
  tay
  jmp BALL_FAR
END-CODE
CODE BALL_TURNS \ its speed across, the other way
  sec
  lda #0
  sbc OVXL,x
  sta OVXL,x
  lda #0
  sbc OVXH,x
  sta OVXH,x
  rts
END-CODE
CODE BALL_HALVES \ half of the size of its speed across; BALL_SIGN: its sign
  lda OVXH,x
  sta LASTPERP
  bpl plus
  jsr BALL_TURNS
plus: lda OVXL,x
  clc
  adc #1
  sta OVXL,x
  bcc h
  inc OVXH,x
h: lsr OVXH,x
  ror OVXL,x
  rts
END-CODE
CODE BALL_PULLS \ X = slot, ORIG+1: it lies on something. It follows him
  .fast BALL-FOLLOWS ball.fth rts   \ the rule: forth/stitch/ball.fth
END-CODE
\ --- behind IG_MOVE ---
CODE BALL_STEP \ X = slot
  jsr IG_PROFILE_OFFSET
  lda #1
  sta ITEM_BOUNCE_RATIO
  sta ITEM_GRAVITY+1
  lda #0
  sta ITEM_GRAVITY
  jsr IG_MOVE
  and #1
  sta ORIG+1
  lda #$9A
  sta ITEM_GRAVITY
  lda #0
  sta ITEM_GRAVITY+1
  jmp BALL_TUG
END-CODE
\ --- in item-altar.fth, decimal ---
: BALL-NEW \ where he is
  IT_BALL H_X @ H_Y @ 0 0 IG-TRY-NEW DUP 0< IF DROP ELSE 2 OVER OSTATUS + C! 128 OR BALLS C! THEN ;   \ 2: partly in a wall, perhaps
\ --- before TELEPORT ---
CODE TP_BALL ( -- ) \ he comes out of the teleporter
  ldy BALLS
  beq none
  lda H_X
  sta OXL-$80,y
  lda H_X+1
  sta OXH-$80,y
  lda H_Y
  sta OYL-$80,y
  lda H_Y+1
  sta OYH-$80,y
  lda #2
  sta OSTATUS-$80,y
none: rts
END-CODE
