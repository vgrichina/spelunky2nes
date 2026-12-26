\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod. Not for sale. Terms: COPYING.txt.
\ Bank 89 at A000, with the caller's creature bank still at C000.
\ Y returns the number of records the caller still needs to search.
CODE OLMEC_MOBS_MISS
  ldy MUNAL
  cpy #16
  bcc near
  lda LOOSE
  asl a
  asl a
  cmp MOFF-16,y
  bne near
  tax
  lda MAPPER_BANK
  sec
  sbc #$8F
  cmp #3
  bcc limits
  lda #1
limits: tay
  lda left,y
  sta MT
  lda rights,y
  sta MT2
  sec
  lda H_BLOCKS,x
  sbc MXL
  tay
  lda H_BLOCKS+1,x
  sbc MXH
  beq right
  cmp #$FF
  bne far
  cpy MT
  bcc far
  bcs row
right: cpy MT2
  bcs far
row: sec
  lda H_BLOCKS+2,x
  sbc MYL
  tay
  lda H_BLOCKS+3,x
  sbc MYH
  beq below
  cmp #$FF
  bne far
  cpy #256-35-48
  bcc far
  bcs near
below: cpy #MNYHI
  bcs far
near: ldy MUNAL
  rts
far: lda MUNAL
  sec
  sbc #16
  tay
  rts
left: .byte 231-48 228-48 220-48
rights: .byte 20 28 46
END-CODE

CODE M_BODY_LOOKS \ X = first body record. Only actors near the moving body need to look again.
  sec
  lda H_BLOCKS,x
  sbc #96
  sta MC0
  lda H_BLOCKS+1,x
  sbc #0
  sta MC1
  sec
  lda H_BLOCKS+2,x
  sbc #96
  sta MR0
  lda H_BLOCKS+3,x
  sbc #0
  sta MR1
  ldy MCOUNT
  beq done
loop: ldx MORDER-1,y
  lda OXL,x
  cmp MC0
  lda OXH,x
  sbc MC1
  bne next
  lda OYL,x
  cmp MR0
  lda OYH,x
  sbc MR1
  bne next
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
next: dey
  bne loop
done: rts
END-CODE

CODE M_BODY_OFFGRID \ Append the sixteen equally unaligned body records in order.
  lda H_BLOCKCOUNT
  sec
  sbc MI
  cmp #16
  bne no
  lda MI
  asl a
  asl a
  tax
  lda H_BLOCKS,x
  ora H_BLOCKS+2,x
  and #15
  beq no
  ldy MUNAL
  cpy #23
  bcs no
  txa
  clc
  .rep 16
  sta MOFF+I,y
  adc #4
  .end
  tya
  adc #16
  sta MUNAL
  sec
  rts
no: clc
  rts
END-CODE
