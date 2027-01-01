\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-eject.fth: `eject` in reference/area-ice.js, the alien thrown out of a wreck. Bank 48, before area-king.fth.
\ MSTAT 0 rises, 2 on his parachute; AYA 0 left, 1 right, 2 neither; AYB = 256ths of y; MTIME = steps of his pictures
HEX
CODE ALANDS \ an alien instead of him, 8 left of and 12 above the place seen
  lda #$F0
  ldy #$EC
  jsr APUT
  lda #AT_ALIEN
  ldy #AQ_ALIEN
  jsr ABORN
  bcc no
  lda #2
  sta OVXH,x
  lda #128
  sta OVXL,x
  asl a                \ OHP and OFACE are 1 already
  inc AUNMARKED
no: ldx AMINE
  lda #$FF             \ no kill: game-beasts.fth
  sta OFRAME,x
  jmp MREMOVE
END-CODE
CODE EJECTTIMES \ how long his pictures stay, 3 a step
  .byte 5 30 5
END-CODE
CODE EJECT_MOVES \ x in whole pixels only; then his place as it is seen
  jsr AFLIES
  ldy #0
  lda OVXH,x           \ whole pixels only
  bpl p
  dey
p: clc
  adc OXL,x
  sta OXL,x
  tya
  adc OXH,x
  sta OXH,x
  jsr ASEEN
  rts
END-CODE
CODE EJECT_UNDER_ROCK \ carry set: something solid above him
  lda #$FC             \ the line above him: 5 less, but rounded by itself
  ldy #$FB
  jsr APUT
  lda AYB,x
  cmp #128
  bne w
  lda OYL,x            \ a half: from an odd pixel up, from an even one down; 5 higher it is the other way round
  lsr a
  bcs odd
  inc MYL
  bne w
  inc MYH
  bne w
odd: lda MYL
  bne o
  dec MYH
o: dec MYL
w: lda #7
  ldy #0
  jsr AHITS
  rts
END-CODE
CODE EJECT_ON_GROUND \ carry set: solid 6 below his middle
  lda #0
  ldy #6
  jsr APUT
  lda #0
  tay
  jmp AHITS
END-CODE
CODE EJECT_AT_WALL \ carry set: solid 8 to the side that he drifts to
  ldy AYA,x
  lda beside,y
  ldy #0
  jsr APUT
  lda #0
  tay
  jmp AHITS
beside: .byte $F8 8
END-CODE
CODE EJECT_MEETS \ carry set: the pictures touch; MT2 = how much higher the hero is
  lda #$F8        \ his boxes are made for 8 further left: AMEETS
  ldy #0
  jsr APUT
  jsr AMEETS
  bcc out
  lda MDYL             \ the hero above him: against his place with its half pixel, not the one seen
  ldy AYB,x
  beq f
  cpy #129
  bcs f                \ seen one lower: that is the place with the half
  cpy #128
  bne d
  lda OYL,x
  lsr a
  lda MDYL
  bcs f
d: sec
  sbc #1
f: sta MT2
  sec
out: rts
END-CODE
CODE EJECT_STOMPED \ carry set: the hero falls on him
  lda H_DEAD
  ora ASWIM
  bne no
  lda H_STATE
  cmp #15
  beq air
  cmp #16
  bne no
air: lda MT2
  bpl no
  cmp #$FD
  bcs no
  sec
  rts
no: clc
  rts
END-CODE
CODE EJECT_BITES
  lda MT2
  bpl qb
  lda #0
  sta H_VY
  lda #$FA
  sta H_VY+1
qb: lda MDXL            \ left or right of the place seen, which is 8 on
  sec
  sbc #8
  lda MDXH
  sbc #0
  sta MDXH
  jmp ABITE
END-CODE
CODE AFALLER \ the alien thrown out, slot X. The rule: forth/stitch/eject.fth
  .fast FALLER eject.fth rts
END-CODE
DECIMAL
