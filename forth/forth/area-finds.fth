\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Who touches a box, in the creature banks of levels 5-16: as MFINDS, but most creatures are too far away, and that is asked first.
HEX
CODE ALOWER \ A = number of its box + 128: that of one who has been thrown is another one
  and #127
  pha
  lda OTYPE,x
  cmp #AT_YETI
  bne jungle
  lda AYB,x
  jmp low
jungle:   lda APIC,x
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda $7F5B,y
low: lsr a
  pla
  bcc no
  lda OTYPE,x
  cmp #AT_JAWS
  beq mouth
  lda #AB_THROWN
no: rts
mouth: lda #AB_BEHIND  \ and the mega mouth's lies behind it, on the other side
  rts
END-CODE
CODE AFINDS \ after MBOXES; Y = place in MORDER: carry set, X = the next creature that touches the box, and Y = the place after it
loop: cpy MCOUNT
  bcs none
  ldx MORDER,y
  iny
  sec
  lda MC0
  sbc OXL,x
  sta MT
  lda MC1
  sbc OXH,x
  beq right
  cmp #$FF
  bne loop
  sta MI
  lda MT
  cmp #AB_LEFT
  bcc loop
  bcs near
right: sta MI
  lda MT
  sbc #AB_RIGHT
  bcc near
  cmp MP4
  bcs loop
near: sty MT2
  lda OTYPE,x
  tay
  lda ABOX,y           \ 0: gone in this step, or no creature
  beq no
  bpl t
  jsr ALOWER
t: tay
  clc
  lda MT
  adc FX,y
  sta MT
  lda MI
  adc #0
  bne no
  lda FW,y             \ width - 1
  clc
  adc MP4
  sbc MT               \ carry is clear: one less
  bcc no               \ carry is set
  lda MR0
  sbc OYL,x
  sta MT
  lda MR1
  sbc OYH,x
  sta MI
  clc
  lda MT
  adc FY,y
  sta MT
  lda MI
  adc #0
  bne no
  lda FH,y
  clc
  adc MP5
  sbc MT               \ carry is clear: one less
  bcc no
  ldy MT2              \ carry is set
  rts
no: ldy MT2
  bne loop
none: clc
  rts
END-CODE
DECIMAL
