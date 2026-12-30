\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-more.fth: behind area-base.fth in banks 41 and 42: what monkey, man trap and vampire need and the hoppers do not.
HEX
\ Such a creature has a record of three bytes. Its number is in bits 4-7 of APIC, but only between the steps: ASPLIT, AJOIN.
7F3A CONSTANT AREC     \ number of the record of the creature whose step it is
7F3B CONSTANT AR0      \ 16 each. Monkey: steps until it may grab again; while it sits on him its x - his
7F4B CONSTANT AR1      \ monkey: steps until it may hold on to a vine again; its y - his. Man trap: count of its pictures
7F5B CONSTANT AR2      \ bit 7: in use. Monkey: bits 0-5 steps until it may throw a thing again, bit 6 climbs up.
\                        Man trap, vampire: bit 0 has been thrown, its box is lower. Man trap: bit 1 has eaten a living
\                        shopkeeper, bit 2 MTIME is 256 more. Vampire: bit 1 has touched the floor since he was thrown
7F6B CONSTANT AHIDDEN  \ not 0: the hero is in a man trap, not to be drawn. The hero's code takes it away with the next life
7203 CONSTANT MKMADE
7204 CONSTANT MKGUN
7AC4 CONSTANT MHITS
7ED8 CONSTANT MKTURN
7C98 CONSTANT MKFIRE
71D8 CONSTANT MHOLDS
7025 CONSTANT MGONE
702E CONSTANT MFLY
CODE ACONTACT_RANDOM_IN
  ldy #3
copy: lda MRANDOM,y
  sta MRX,y
  dey
  bpl copy
  rts
END-CODE
CODE ACONTACT_RANDOM_OUT
  ldy #3
copy: lda MRX,y
  sta MRANDOM,y
  dey
  bpl copy
  rts
END-CODE
CODE ASPLIT
  lda APIC,x
  lsr a
  lsr a
  lsr a
  lsr a
  sta AREC
  lda APIC,x
  and #15
  sta APIC,x
  rts
END-CODE
CODE AJOIN
  lda AREC
  asl a
  asl a
  asl a
  asl a
  ora APIC,x
  sta APIC,x
  rts
END-CODE
CODE AENDS \ it is gone, and its record is free
  inc MFATE
  ldy AREC
  lda #0
  sta AR2,y
  rts
END-CODE
CODE AHALT \ leaves A = 0
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  rts
END-CODE
CODE ATURN \ after a late step: A = 0 not in this step, 1 as usual, 2 for two steps. Only for one whom nothing around it concerns
  lda MSLOWED
  beq usual
  lda MUNAL
  bne usual
  lda OSTATUS,x        \ the map around it has changed
  and #2
  bne usual
  cpx MHOLDS
  beq usual
  jmp (MRATEAT)
usual: lda #1
  rts
END-CODE
CODE AFORWARD \ A = pixels a step, towards OFACE
  ldy OFACE,x
  bne right
  eor #$FF
  clc
  adc #1
right: sta OVXH,x
  lda #0
  sta OVXL,x
  rts
END-CODE
CODE AFACES \ A = where its middle is: OFACE = 0 if the hero is to the left of it, 1 else
  clc
  adc MXL
  sta MT
  lda MXH
  adc #0
  sta MT2
  lda H_X
  cmp MT
  lda H_X+1
  sbc MT2              \ no place in a level is negative
  lda #0
  rol a
  sta OFACE,x
  rts
END-CODE
CODE AUNHELD \ Z clear: not in the hero's hands
  cpx MHOLDS
  rts
END-CODE
CODE APAUSES \ stands for 20 + roll(31)
  lda #0
  sta MSTAT,x
  lda #31
  jsr MROLLN
  clc
  adc #20
  sta MTIME,x
  rts
END-CODE
CODE AFLIP
  lda OFACE,x
  eor #1
  sta OFACE,x
  rts
END-CODE
CODE AUPWARD \ up by A pixels a step
  eor #$FF
  clc
  adc #1
  sta OVYH,x
  lda #0
  sta OVYL,x
  rts
END-CODE
CODE ASOLID \ A, Y = offsets of a pixel, -16 .. 31: carry set if it is solid. Only where the window of cells is that of MXL, MYL
  sta MC0
  sty MC1
  lda MXL
  and #15
  clc
  adc MC0
  clc
  adc #16
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda cols,y
  sta MT
  lda MYL
  and #15
  clc
  adc MC1
  clc
  adc #16
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda MW0
  and rows0,y
  and MT
  bne yes
  lda MW1
  and rows1,y
  and MT
  bne yes
  lda MNB
  bne blocks
  clc
  rts
blocks: lda MC0
  ldy MC1
  jmp MPOINT
yes: sec
  rts
cols: .byte $88 $44 $22 $11
rows0: .byte $F0 $0F 0 0
rows1: .byte 0 0 $F0 $0F
END-CODE
CODE AHALF \ MQX = -(A : Y) / 2, rounded away from 0, as mul(v, 0.5)
  cmp #0
  bmi neg
  sta MQX+1
  iny
  bne p
  inc MQX+1
p: tya
  lsr MQX+1
  ror a
  sta MQX
  sec
  lda #0
  sbc MQX
  sta MQX
  lda #0
  sbc MQX+1
  sta MQX+1
  rts
neg: sta MQX+1
  sty MQX
  sec                  \ (1 - v) / 2
  lda #1
  sbc MQX
  sta MQX
  lda #0
  sbc MQX+1
  lsr a
  ror MQX
  sta MQX+1
  rts
END-CODE
CODE ADRAG \ vx * 0.3, below 0.1 nothing
  lda OVXH,x
  beq small
  cmp #$FF
  bne third
  lda OVXL,x
  cmp #$E7             \ -25 .. -1
  bcc third
  bcs none
small: lda OVXL,x
  cmp #26
  bcs third
none: lda #0
  sta OVXL,x
  sta OVXH,x
  rts
third: jmp MTHIRD
END-CODE
CODE ATUMBLE \ thrown or stunned, after AMOVE; from now on its box is the lower one
  ldy AREC
  lda AR2,y
  ora #1
  sta AR2,y
  lda MCR
  beq nr
  lda OXL,x
  bne d
  dec OXH,x
d: dec OXL,x
  jmp side
nr: lda MCL
  beq middle
  inc OXL,x
  bne side
  inc OXH,x
side: lda #2
  ora OSTATUS,x
  sta OSTATUS,x
  lda OVXH,x
  ldy OVXL,x
  jsr AHALF
  lda MQX
  sta OVXL,x
  lda MQX+1
  sta OVXH,x
middle: lda MCB
  bne lands
  lda MCT
  beq out
  inc OYL,x
  bne i
  inc OYH,x
i: lda #2
  ora OSTATUS,x
  sta OSTATUS,x
out: rts
lands: lda OVYH,x
  ldy OVYL,x
  cmp #0
  beq still            \ less than 1
  bmi rises
  cmp #1
  bne back
  cpy #0
  beq drags            \ 1 stays
back: jsr AHALF
  lda MQX
  sta OVYL,x
  lda MQX+1
  sta OVYH,x
  jmp drags
rises: cmp #$FF
  bne drags
  cpy #0
  beq drags            \ and so does -1
still: lda #0
  sta OVYL,x
  sta OVYH,x
drags: jmp ADRAG
END-CODE
CODE APLACE
  lda OXL,x
  sta MXL
  lda OXH,x
  sta MXH
  lda OYL,x
  sta MYL
  lda OYH,x
  sta MYH
  rts
END-CODE
CODE AAGAIN \ its place in the slot is another one now: MXL .. MYH, and the cells around it
  jsr APLACE
  lda MBOX
  jmp MLOAD
END-CODE
CODE AINWALL \ carry set: something solid in its box. After AMOVE, or AAGAIN
  ldy MFX
  lda MW0
  and MCM,y
  sta MV0
  lda MW1
  and MCM,y
  sta MV1
  ldy MFY
  lda MV0
  and MRB0,y
  bne yes
  lda MV1
  and MRB1,y
  bne yes
  ldy MNB
  beq no
  stx MSX
  ldx MBI
  clc
  lda MXL
  adc MKC,x
  sta MT               \ last column and row of the box
  clc
  lda MYL
  adc MKB,x
  sta MT2
loop: lda MT
  sec
  sbc MNBX-1,y
  cmp MKW,x
  bcs next
  lda MT2
  sec
  sbc MNBY-1,y
  cmp MKH,x
  bcc in
next: dey
  bne loop
  ldx MSX
no: clc
  rts
in: ldx MSX
yes: sec
  rts
END-CODE
CODE ALOOT \ A = type: a thing at our origin, X = its slot; carry clear: no room
  jsr ATHING
  bcc no
  lda MXL
  sta OXL,x
  lda MXH
  sta OXH,x
  lda MYL
  sta OYL,x
  lda MYH
  sta OYH,x
no: rts
END-CODE
CODE ACARRIED \ in the hero's hands
  lda H_STATE
  cmp #12              \ he ducks, slower than 2: 2 lower
  bne up
  lda H_VX+1
  cmp #2
  bcc low
  cmp #$FF
  beq low
  cmp #$FE
  bne up
  lda H_VX
  bne low
up: lda #12
  bne high
low: lda #10
high: sta MT
  sec
  lda H_Y
  sbc MT
  sta OYL,x
  lda H_Y+1
  sbc #0
  sta OYH,x
  ldy #1
  lda #4
  bit H_FACE+1
  bpl right
  dey
  lda #12
right: sta MT
  tya
  sta OFACE,x
  sec
  lda H_X
  sbc MT
  sta OXL,x
  lda H_X+1
  sbc #0
  sta OXH,x
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
  jmp AHALT
END-CODE
CODE ASTOMPED \ canStomp(o, h, A): carry set if he lands on it. After AMEETS
  sta MT
  lda H_DEAD
  ora ASWIM
  bne no
  lda H_STATE
  cmp #15
  beq air
  cmp #16
  bne no
air: lda MDYL
  bmi yes
  cmp MT
  bcc yes
no: clc
  rts
yes: sec
  rts
END-CODE
CODE ASTOMP_CREDIT \ for enemies whose own stomp event restores kill credit
  lda OSTATUS,x
  and #$BF
  sta OSTATUS,x
  jmp MSTOMP
END-CODE
CODE ATHROWN \ stunned by his feet: up by 6, and away from him
  lda #98
  sta MSTAT,x
  sta MFLY
  lda #6
  jsr AUPWARD
  lda MDXH             \ his x < x + 8
  bmi right
  lda MDXL
  cmp #8
  bcc right
  dec OVXH,x
  rts
right: inc OVXH,x
  rts
END-CODE
DECIMAL
