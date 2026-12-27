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
DECIMAL

CODE L_DRAW_GOLD
  lda OYL,x          \ clip the one piece before computing its x or touching OAM
  sec
  sbc BASEY
  tay
  lda OYH,x
  sbc BASEY+1
  bne out
  cpy #25
  bcc out
  cpy #217
  bcs out
  lda OXL,x
  sec
  sbc CAMX
  sta LGOLD_X
  lda OXH,x
  sbc CAMX+1
  sta SPRX+1
  lda LGOLD_X
  sec
  sbc #2
  sta LGOLD_X
  lda SPRX+1
  sbc #0
  bne out
  ldx OAMNEXT
  tya
  sec
  sbc #2
  sta OAM,x
  lda #LGOLD_TILE
  sta OAM+1,x
  lda #LGOLD_ATTR
  sta OAM+2,x
  lda LGOLD_X
  sta OAM+3,x
  txa
  clc
  adc #4
  sta OAMNEXT
  beq full
out: clc
  rts
full: sec
  rts
END-CODE

CODE L_DRAW_ROPE
  lda #0
  sta GPX
  jsr L_AT_SLOT
  lda SPRX+1
  ora SPRY+1
  bne edge
  lda SPRX
  cmp #4
  bcc edge
  cmp #254
  bcs edge
  clc
  adc #2
  sta LROPE_MID
  sec
  sbc #6
  sta LROPE_X
  lda SPRY
  cmp #219
  bcs edge
  cmp #27
  bcc out
  sec
  sbc #4
  sta LROPE_Y
  lda OFRAME,x
  sta LROPE_N
  lda OTYPE,x
  ldx OAMNEXT
  cmp #$EB
  bne body
  ldy #0
  jsr end_piece
  bcs full
body: lsr LROPE_N
  bcc pairs
  ldy #1
  jsr piece
  bcs full
  lda LROPE_Y
  sec
  sbc #8
  bcc save
  sta LROPE_Y
pairs: lda LROPE_N
  beq hook
  lda LROPE_Y
  sec
  sbc #8
  bcc save
pair: cmp #23
  bcc save
  tay
  sta OAM,x
  lda $DE00+F_ROPE2
  sta OAM+1,x
  lda $DF00+F_ROPE2
  sta OAM+2,x
  lda LROPE_X
  sta OAM+3,x
  inx
  inx
  inx
  inx
  beq full
  tya
  sec
  sbc #16
  dec LROPE_N
  bne pair
  clc
  adc #8
  sta LROPE_Y
hook: ldy #2
  jsr end_piece
  bcs full
save: stx OAMNEXT
out: clc
  rts
full: stx OAMNEXT
  sec
  rts
edge: jmp L_PUT_ROPE
end_piece: lda LROPE_X
  jmp show_end
piece: lda LROPE_MID
show_end: pha
  lda LROPE_Y
  cmp #23
  bcc absent
  sta OAM,x
  lda tiles,y
  sta OAM+1,x
  lda attrs,y
  sta OAM+2,x
  pla
  sta OAM+3,x
  inx
  inx
  inx
  inx
  beq complete
  clc
  rts
absent: pla
  clc
  rts
complete: sec
  rts
tiles: .byte LROPE_END_TILE LROPE_MID_TILE LROPE_TOP_TILE
attrs: .byte LROPE_END_ATTR LROPE_MID_ATTR LROPE_TOP_ATTR
END-CODE

CODE OLMEC_THINGS
mob: ldy GI
  cpy DRAW_BOUNDS
  bcs wrap
  lda 0,y
  and #$80
  lsr a
  sta FACING
  lda 0,y
  and #63
  tax
  lda OFL,x
  and #2
  beq thing
  cpx HELD
  bne free
  lda HELD+1
  beq drawn
free: jsr L_PUT_BEAST
  bcs out
drawn: inc GI
  bne mob
wrap: lda DRAW_BOUNDS+1
  beq ropes
  sta DRAW_BOUNDS
  lda #0
  sta DRAW_BOUNDS+1
  sta GI
  beq mob
thing: lda OTYPE,x
  cmp #$E7
  beq gold
  cmp #$E9
  beq drawn
  cmp #$EB
  beq drawn
  cmp #$ED
  beq drawn
  jsr L_PUT_ITEM
  bcs out
  bcc drawn
gold: jsr L_DRAW_GOLD
  bcs out
  bcc drawn
ropes: jsr L_FIRST_FRAMES
  lda ROPESEEN
  beq done
  sta LGOLD_X         \ the gold pass is finished, and rope draws preserve this byte
  lda #0
  sta GI
  sta FACING
rope: ldx GI
  cpx SHOWN
  bcs done
  lda 0,x
  and #63
  tax
  lda OTYPE,x
  cmp #$EB
  beq pull
  cmp #$ED
  bne next
pull: jsr L_DRAW_ROPE
  bcs out
  dec LGOLD_X
  beq done
next: inc GI
  bne rope
done: clc
out: rts
END-CODE
