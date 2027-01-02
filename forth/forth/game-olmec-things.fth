\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Level 16 uses the common list and order. Its gold and ropes are fixed
\ one-piece pictures. Draw them without the general frame decoder.
HEX
30 CONSTANT LROPE_Y
31 CONSTANT LROPE_X
32 CONSTANT LROPE_MID
33 CONSTANT LROPE_N
34 CONSTANT LGOLD_X
37 CONSTANT L_PIECE_X
38 CONSTANT L_PIECE_Y
39 CONSTANT L_PIECE_TILE
3A CONSTANT L_PIECE_ATTR
DE00 F_ROPE2 + CONSTANT L_ROPE_PAIR_TILE
DF00 F_ROPE2 + CONSTANT L_ROPE_PAIR_ATTR
0 CONSTANT L_DRAW_ORDER
35 CONSTANT L_DRAW_SLOT
36 CONSTANT L_DRAW_FULL
DRAW_BOUNDS 1 + CONSTANT L_DRAW_WRAP
HELD 1 + CONSTANT L_HELD_HI

CODE plot_item_piece
  ldy OAMNEXT
  lda L_PIECE_Y
  sta OAM,y
  lda L_PIECE_TILE
  sta OAM+1,y
  lda L_PIECE_ATTR
  sta OAM+2,y
  lda L_PIECE_X
  sta OAM+3,y
  tya
  clc
  adc #4
  sta OAMNEXT
  bne room
  inc L_DRAW_FULL
room: rts
END-CODE
CODE rope_at_edge
  jsr L_PUT_ROPE
  lda #0
  rol a
  sta L_DRAW_FULL
  rts
END-CODE
CODE L_DRAW_GOLD
  .fast GOLD-PIECE r3-olmec-thing-pieces.fth rts
END-CODE
CODE L_DRAW_ROPE
  .fast ROPE-PIECES r3-olmec-thing-pieces.fth rts
END-CODE
CODE OLMEC_THINGS
  jsr draw_things
  lda L_DRAW_FULL
  lsr a
  rts
draw_things:
  .fast DRAW-ROOM-THINGS r3-olmec-things.fth rts
draw_slot:
  tax
  rts
draw_item:
  jsr L_PUT_ITEM
  jmp full_flag
draw_beast:
  jsr L_PUT_BEAST
  jmp full_flag
draw_gold:
  jmp L_DRAW_GOLD
draw_rope:
  jmp L_DRAW_ROPE
full_flag:
  lda #0
  rol a
  sta L_DRAW_FULL
  rts
END-CODE
DECIMAL
