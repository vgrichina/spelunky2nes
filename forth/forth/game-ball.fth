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
BOX2 2 + CONSTANT BALL_Y_LOW
BOX2 3 + CONSTANT BALL_Y_HIGH
TEMP CONSTANT BALL_GAP_SIZE
5205 CONSTANT BALL_PRODUCT
\ The VM's W and N bytes are idle in these native rules. No list runs with a live value here.
F2 CONSTANT GAME_SCRATCH
F4 CONSTANT T0
F5 CONSTANT T1
CODE BALL_FAR \ Y selects the ball. BOX2 holds the two gaps. Carry set when the chain is tight.
  txa
  pha
  tya
  tax
  .fast CHAIN-REACH r3-game-ball.fth jmp restore_x
restore_x: pla
  tax
  rts
square_byte: sta $5205
  sta $5206
  rts
chain_tight: sec
  rts
chain_loose: clc
  rts
END-CODE
CODE CHAIN_TAUT \ carry: see BALL_FAR
  lda BALLS
  and #$7F
  tay
  jmp BALL_FAR
END-CODE
H_VX CONSTANT H_VXL
CODE BALL_SWING_HALF
  lda H_VX
  clc
  adc #1
  sta H_VX
  bcc half
  inc H_VX+1
half: lsr H_VX+1
  ror H_VX
  rts
END-CODE
CODE BALL_SWING_TURN
  .fast TURN-SWING gamea-ball.fth rts
END-CODE
CODE BALL_SWINGS
  .fast SWING-BACK gamea-ball.fth rts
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
CODE BALL_APART \ X = slot. Carry: see BALL_FAR
  txa
  tay
  jmp BALL_FAR
END-CODE
CODE BALL_TURNS \ its speed across, the other way
  .fast TURN-BALL gamea-ball.fth rts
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
ITEM_GRAVITY 1 + CONSTANT ITEM_GRAVITY_HI
CODE BALL_STEP \ X = slot
  .fast MOVE-BALL gamea-ball.fth jmp BALL_TUG
END-CODE
\ --- in item-altar.fth, decimal ---
LIST: BALL-NEW \ where he is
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
