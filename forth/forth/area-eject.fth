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
CODE AFALLER \ the alien thrown out, slot X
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
  lda MSTAT,x
  bne floats
  lda OVYL,x
  eor #128
  sta OVYL,x
  bmi v
  inc OVYH,x
v: lda OVYH,x
  bpl opens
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
  bcc meets
opens: lda #0
  sta OVYL,x
  sta OVYH,x
  lda #2
  sta MSTAT,x
  inc APIC,x
  bne meets
floats: lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  lda #2
  sta OVYH,x
  lda #0
  ldy #6
  jsr APUT
  lda #0
  tay
  jsr AHITS
  bcc n1
  jmp ALANDS
n1: ldy AYA,x
  cpy #2
  bcs meets
  lda ways,y
  sta OVXH,x
  lda beside,y
  ldy #0
  jsr APUT
  lda #0
  tay
  jsr AHITS
  bcc meets
  lda #2
  sta AYA,x
meets: lda #$F8        \ his boxes are made for 8 further left: AMEETS
  ldy #0
  jsr APUT
  jsr AMEETS
  bcc on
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
  lda H_DEAD
  ora ASWIM
  bne side
  lda H_STATE
  cmp #15
  beq air
  cmp #16
  bne side
air: lda MT2
  bpl side
  cmp #$FD
  bcs side
  jsr MSTOMP
  jmp MREMOVE
side: lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne on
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
  jsr ABITE
on: lda MTIME,x        \ his pictures
  clc
  adc #3
  ldy APIC,x
  cmp lengths-AP_ALIENEJECT,y
  bcc counts
  sbc lengths-AP_ALIENEJECT,y
  cpy #AP_ALIENEJECT+1
  bne counts
  inc APIC,x
counts: sta MTIME,x
  rts
ways: .byte $FF 1
beside: .byte $F8 8
lengths: .byte 5 30 5
END-CODE
DECIMAL
