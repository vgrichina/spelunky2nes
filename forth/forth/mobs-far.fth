\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-far.fth: bank 24, with the boulder: rare ends of a step that began in bank 23. The zero page is as that one left it.
HEX
CODE MSHOT \ the hero is in the way of a bullet
  .fast SHOT-HERO mobs-contact.fth rts
END-CODE
FAST-WORDS mobs-contact.fth
FAST-WORDS mobs-position.fth
CODE MK_HURT
  jmp MHURT
END-CODE
CODE MKSIDE
  .fast KEEPER-SIDE r3-mobs-keeper-contact.fth rts
END-CODE
CODE MKCONTACT_LOAD \ reload the keeper's terrain and distance after other creatures move
  .fast KEEPER-RELOAD r3-mobs-keeper-contact.fth rts
END-CODE
CODE MKNUM \ Y = number of the shopkeeper in slot X, A = his bit
  lda OEXTRA,x
  lsr a
  lsr a
  lsr a
  and #7
  tay
  lda MBIT,y
  rts
END-CODE
CODE MKRAGES \ A = his bit: he has been angry now, and nothing in the level is for sale any more
  ora MKANGRY
  sta MKANGRY
  .fast CLOSE-SHOP mobs-shop.fth rts
END-CODE
CODE MANGER \ Y = slot of what makes him angry, FF: the hero, FE: each of them for himself. X stays. MP0-5, MGO, MOLD, MOWN too
  ldy MR
  .fast SHOP-ANGER r3-keeper-anger.fth rts
hero: ldy #3
copy: lda H_X,y
  sta MC0,y
  dey
  bpl copy
  rts
place: lda OXL,x       \ to MAX, MAY and MSGX, MSGY, or the same from MC0
  sta MAX,y
  lda OXH,x
  sta MAX+1,y
  lda OYL,x
  sta MAX+2,y
  lda OYH,x
  sta MAX+3,y
  rts
cells: ldy #0          \ A, Y = 16 * A
  sty MT
  .rep 4
  asl a
  rol MT
  .end
  ldy MT
  rts
axis: sec
  lda MAX,x
  sbc MC0,x
  pha
  lda MAY,x
  sbc MC1,x
  tay
  pla                  \ the square of A, Y, under 768, is added to MD, MT, MT2
  sta MR+1
  tya
  bpl pos
  lda #0
  sec
  sbc MR+1
  sta MR+1             \ carry set only if it was 0
  tya
  eor #$FF
  adc #0
pos: tay
  lda MR+1
  sta $5205
  sta $5206
  ldx #0
  jsr add
  tya
  asl a
  sta $5206
  inx
  jsr add
  clc
  lda fours,y
  adc MT2
  sta MT2
  rts
add: clc
  lda $5205
  adc MD,x
  sta MD,x
  lda $5206
  adc MT,x
  sta MT,x
  bcc a1
  inc MT2             \ only of the low bytes: the sum is under 2^20
a1: rts
fours: .byte 0 1 4
END-CODE
CODE MOBS_ONE \ the creature in slot X, a bullet or the shopkeeper. A = 0: done
  lda OTYPE,x
  cmp #MT_BULLET
  bne k
  jsr MSHOT
  lda #0
  rts
k: jsr MKSIDE
  lda #0
  rts
END-CODE
DECIMAL
