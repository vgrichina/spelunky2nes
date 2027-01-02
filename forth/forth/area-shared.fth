\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ What more than one creature bank of levels 5-16 uses, behind area-more.fth; a bank takes only the words it needs.
HEX
CODE AICEWAITS \ stops, and stands for a while
  .fast BROTHER-WAITS r3-areas-brothers.fth rts
END-CODE
CODE ASIDES \ MSGX: bit 0 floor under the pixel to the left of it, bit 1 wall there; MSGY the same to the right. After AMOVE
  .fast BROTHER-SIDES r3-areas-brothers.fth rts
END-CODE
CODE AGOES \ looks left or right, and walks
  .fast BROTHER-WALKS r3-areas-brothers.fth rts
END-CODE
CODE AFARTURN \ A = 0: not in this step. A late step makes those far away take turns; who walks then moves twice, who stands waits twice
  .fast BROTHER-TURN r3-areas-brothers.fth lda MROW
  rts
END-CODE
CODE ALETGO \ he falls from the hero's hands
  .fast BROTHER-RELEASE r3-areas-brothers.fth rts
END-CODE
CODE TIMES16 \ A -> A, Y = low, high byte of 16 * A
  sta MT
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda MT
  asl a
  asl a
  asl a
  asl a
  clc
  rts
END-CODE
CODE AAIM \ aim at the target offset A, Y
  sta MT
  sty MT2
  .fast SWIM-AIM r3-areas-fish.fth lda MC0
  ora MC1
  cmp #1
  rts
END-CODE
CODE ATOWARDS
  .fast STEER-SWIMMER r3-areas-fish.fth rts
END-CODE
CODE ABORN_ANY \ A = type, Y = its picture: X = a new one, 8 right of and below MXL, MYL, in the order; AMINE = who made it; carry clear: no room
  sty MT2
  jsr ATHING
  bcc no
  lda MT2
  sta APIC,x
  lda #$0A
  sta OFL,x
  lda OTYPE,x
  cmp #$C8             \ AT_PSYCHICWAVEP; not all banks with this word know the name. AYA and AYB are the spear traps' in the temple
  beq wave
  cmp #$C4             \ AT_PSYCHICWAVE
  bne order
wave: lda #0
  sta OHP,x
order: txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
  sec
no: rts
END-CODE
CODE ABORN \ the same where AYA and AYB are free: they start at 0, but not of the waves
  jsr ABORN_ANY
  bcc no
  lda OTYPE,x
  cmp #$C8             \ AT_PSYCHICWAVEP
  beq yes
  cmp #$C4             \ AT_PSYCHICWAVE
  beq yes
  lda #0
  sta AYA,x
  sta AYB,x
yes: sec
no: rts
END-CODE
CODE ASEEN
  .fast SEEN-UFO r3-areas-ufo.fth rts
END-CODE
CODE APUT \ signed offsets from the rounded point
  sta MT2
  sty MT
  .fast OFFSET-UFO r3-areas-ufo.fth rts
END-CODE
CODE AFLIES
  .fast GLIDE-Y r3-areas-ufo.fth rts
END-CODE
CODE AHITS \ intersect a rectangle up to 16 pixels wide and high
  sta RECT_WIDTH
  sty RECT_HEIGHT
  .fast RAY-RECTANGLE r3-areas-rect.fth lda MD
  lsr a
  rts
END-CODE
CODE ASEARCH \ 7210 .. = MXL .. MYH: the box for AFINDS. A, Y = width, height
  sta AP0+4
  sty AP0+5
  ldy #3
c: lda MXL,y
  sta AP0,y
  dey
  bpl c
  jsr MBOXES
  ldy #0
  rts
END-CODE
CODE ABIGGAPS
  .fast MEASURE-GIANT r3-areas-king.fth lda MROW
  lsr a
  rts
END-CODE
CODE AOUT \ something solid in our box: 2 up
  .fast CLEAR-WALL areas-events.fth rts
END-CODE
CODE ATALL
  .fast GIANT-FEELS r3-areas-king.fth rts
END-CODE
CODE AMEETBIG \ carry set: the pictures overlap
  jsr ABIGGAPS
  bcs no
  lda MAX
  ora MAY
  bne no
  sec
  rts
no: clc
  rts
END-CODE
CODE ABITEUP
  .fast GIANT-BITE r3-areas-king.fth rts
END-CODE
CODE ALOOK4 \ APIC = picture A of the four to the side that he looks to; bits 4-7 stay
  ldy OFACE,x
  beq left
  clc
  adc #4
left: sta MT
  lda APIC,x
  and #$F0
  ora MT
  sta APIC,x
  rts
END-CODE
CODE ADROWNS \ A = middle. Carry set if covered; MC1 is the kind at (middle, y+14)
  sta AHERO
  ldy #15
  jsr AKIND
  sta MC1
  ldy MCOL
  iny
  lda (MP),y
  tay
  lda MYL
  and #15
  cmp #1
  bne above
  sty MC1              \ y+14 is one row earlier than y+15 only here
above: lda ALIQ,y
  bmi yes
  and #2
  beq no
  lda MYL
  and #15
  cmp #1
  bne yes
no: clc
  rts
yes: sec
  rts
END-CODE
DECIMAL
