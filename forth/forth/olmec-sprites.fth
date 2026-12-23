\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ olmec-sprites.fth: Olmec's jewel and his yellow balls, after olmec-call.fth and draw.fth. Both are on frame page 4 of his area.
\ Between WINDOW_BEGIN and the other sprites: OLMEC_JEWEL first, then OLMEC_THROWN, both native, with CAMX, BASEY and OAMNEXT set.
\ C000 must hold frame page 4; both leave it there. OLMEC-LOOK has to be asked before, its answer kept in OLMEC_AT.
HEX
8E CONSTANT OLF_JEWEL
14 CONSTANT OLF_BALL
VARIABLE OLMEC_AT      \ x, y, jewel as OLMEC-LOOK gave them
4 BUFFER OLMEC_AT2
VARIABLE OLMEC_N
VARIABLE OLMEC_PIC     \ the picture that is drawn
CODE OLMEC_JEWEL
  lda OLMEC_AT2+2
  beq done
  lda #$20
  jsr WINDOW_RESERVE
  lda OLMEC_AT
  and #$FE
  clc
  adc #28
  tay
  lda OLMEC_AT+1
  adc #0
  sta SPRX+1
  tya
  sec
  sbc CAMX
  sta SPRX
  lda SPRX+1
  sbc CAMX+1
  sta SPRX+1
  clc
  lda OLMEC_AT2
  adc #11
  tay
  lda OLMEC_AT2+1
  adc #0
  sta SPRY+1
  tya
  sec
  sbc BASEY
  sta SPRY
  lda SPRY+1
  sbc BASEY+1
  sta SPRY+1
  lda #0
  sta FACING
  lda #OLF_JEWEL
  jmp WINDOW_DRAW_FRAME
done: rts
END-CODE
CODE OLMEC_THROWN \ his balls. Carry set: OAM is full
  lda #0
  sta OLMEC_N
ball: lda OLMEC_N
  jsr OLMEC_BALL
  beq done
  sec
  lda $7210
  sbc CAMX
  sta SPRX
  lda $7211
  sbc CAMX+1
  sta SPRX+1
  sec
  lda $7212
  sbc BASEY
  sta SPRY
  lda $7213
  sbc BASEY+1
  sta SPRY+1
  lda #0
  sta FACING
  clc
  lda $7214
  adc #OLF_BALL
  jsr WINDOW_DRAW_FRAME
  bcs full
  inc OLMEC_N
  bne ball
done: clc
full: rts
END-CODE
DECIMAL
