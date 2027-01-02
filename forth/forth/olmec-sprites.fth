\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ olmec-sprites.fth: Olmec's jewel and his yellow balls, after olmec-call.fth and draw.fth. The art pack supplies their frame numbers.
\ Between WINDOW_BEGIN and the other sprites: OLMEC_JEWEL first, then OLMEC_THROWN, both native, with CAMX, BASEY and OAMNEXT set.
\ C000 must hold their sprite page; both leave it there. OLMEC-LOOK has to be asked before, its answer kept in OLMEC_AT.
HEX
VARIABLE OLMEC_AT      \ x, y, jewel as OLMEC-LOOK gave them
4 BUFFER OLMEC_AT2
VARIABLE OLMEC_N
VARIABLE OLMEC_PIC     \ the picture that is drawn
7210 CONSTANT OL_BALL_SPRITE_X
7212 CONSTANT OL_BALL_SPRITE_Y
7214 CONSTANT OL_BALL_SPRITE_PIC
5FC CONSTANT OLMEC_SPRITE_FULL
CODE OLMEC_JEWEL
  lda OLMEC_AT2+2
  beq done
  lda #$20
  jsr WINDOW_RESERVE
  .fast POSITION-JEWEL r3-olmec-sprites.fth lda #OLF_JEWEL
  jmp WINDOW_DRAW_FRAME
done: rts
END-CODE
CODE OLMEC_THROWN
  .fast DRAW-THROWN r3-olmec-sprites.fth lda OLMEC_SPRITE_FULL
  lsr a
  rts
draw_ball_frame:
  jsr WINDOW_DRAW_FRAME
  lda #0
  rol a
  sta OLMEC_SPRITE_FULL
  rts
END-CODE
DECIMAL
