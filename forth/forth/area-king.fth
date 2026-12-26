\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-king.fth: `yetiKing` and `boss` in reference/area-ice.js. Bank 48, behind area-more.fth. Both are 32 high: they move to the right
\ and down pixel by pixel (AMOST, ADOWN), as the cells that a creature knows end there.
\ King: MSTAT 0 stands, 1 walks, 2 turns, 3 yells; pictures 0-3 look left, 4-7 right; bits 4-7 of APIC: steps until he feels a blow again.
\ Boss of the aliens: MSTAT 0 sits, 99 dead; pictures: sits, hurt, dying, dead.
\ Both: AYA = steps until he may yell, or send a wave, again; AYB = steps of the pictures
HEX
7F46 CONSTANT ALOOSEN  \ cells of ice that a yell has loosened and that wait, up to 4: the game makes blocks of them that fall, and takes them off this list
7F47 CONSTANT ALOOSEC  \ their columns
7F4B CONSTANT ALOOSER  \ their rows
7F4F CONSTANT AYELL    \ not 0: thin ice near the view loses 2. The cells' code sets it 0
7F50 CONSTANT AOFF     \ not 0: the boss of the aliens is dead, his barriers go out. The cells' code sets it 0
CODE ABIGGAPS \ MAX, MAY = pixels between the two pictures' boxes, 0 if they overlap, 1 side by side; right up to 96. Carry set: more for sure
  jsr ADX
  lda MDXL
  clc
  adc #104
  sta MAX
  lda MDXH
  adc #0
  bne far
  lda MAX
  cmp #240
  bcs far
  jsr ADY
  lda MDYL
  clc
  adc #104
  sta MAY
  lda MDYH
  adc #0
  bne far
  lda MAY
  cmp #240
  bcs far
  jsr AHEROBOX
  ldy APIC,x
  lda APX,y
  ldy AHERO
  clc
  adc #104
  sec
  sbc AHR,y
  sta MT
  ldy APIC,x
  lda APW,y
  sta MT2
  ldy AHERO
  lda AHW,y
  ldy MAX
  jsr gap
  sta MAX
  ldy APIC,x
  lda APY,y
  clc
  adc #104
  sta MT
  lda APH,y
  sta MT2
  ldy AHERO
  lda AHH,y
  ldy MAY
  jsr gap
  sta MAY
  clc
  rts
far: sec
  rts
gap: clc               \ A = his size, MT2 = ours less 2, MT = the last place at our left edge, Y = his place
  adc MT2
  adc MT
  sta MT2              \ the last place at our right edge
  cpy MT
  bcs r
  tya
  eor #$FF
  sec
  adc MT
  rts
r: tya
  sec
  sbc MT2
  bcs is
  lda #0
is: rts
END-CODE
CODE AFOUR \ A = roll(4) - roll(4), signed. MAX and MT are lost
  jsr AROLL4
  sta MAX
  jsr AROLL4
  sta MT
  lda MAX
  sec
  sbc MT
  rts
END-CODE
CODE ATHROWS \ A = type, MAX, MAY = pixels a step: a thing at the middle, 16 from our place. X stays
  jsr ATHING
  bcc no
  lda MAX
  sta OVXH,x
  lda MAY
  sta OVYH,x
  clc
  lda OXL,x
  adc #8
  sta OXL,x
  bcc qa
  inc OXH,x
qa: clc
  lda OYL,x
  adc #8
  sta OYL,x
  bcc qb
  inc OYH,x
qb: ldx AMINE
no: rts
END-CODE
CODE AOUT \ something solid in our box: 2 up
  jsr AINWALL
  bcc no
  lda OYL,x
  sec
  sbc #2
  sta OYL,x
  bcs qy
  dec OYH,x
qy: lda OSTATUS,x
  ora #2
  sta OSTATUS,x
  lda OYL,x
  sta MYL
  lda OYH,x
  sta MYH
no: rts
END-CODE
CODE ALOOSENS \ his yell: in each of its ten steps one or two rows of the 13 x 13 cells around him; two of 13 cells of ice come loose, at most 4 wait at a time
  lda #1
  sta AYELL
  stx AMINE
  lda AYB,x            \ 29, 31 .. 47
  sec
  sbc #29
  lsr a
  sta MI               \ row 0 .. 9, then 10 .. 12 too
  bne r0
  lda #49              \ sndYetiYell
  sta OLDNOISE
  lda #0
r0:
  jsr row
  lda MI
  cmp #3
  bcs out
  adc #10
  jsr row
out: ldx AMINE
  rts
row: pha
  jsr MCELL
  pla
  sec
  sbc #6
  tay
  clc
  adc MROW
  sta MROW
  cmp ROWS             \ above the map it is over 127
  bcs none
  tya
  asl a
  asl a
  asl a
  asl a
  sta MT
  lda MYL
  and #15
  eor #$FF
  sec
  adc MT               \ from his place to that of the cells: -111 .. 96
  jsr size
  sta MAY
  cmp #96
  bcs none
  lda MCOL
  sec
  sbc #6
  sta MCOL
  lda MXL
  and #15
  eor #$FF
  sec
  adc #$A0
  sta MC0
  lda #13
  sta MC1
cell: lda MCOL
  cmp #42
  bcs next
  lda MC0
  clc
  adc #8
  cmp #33              \ over him, not
  bcc next
  lda MC0
  jsr size
  sta MAX
  cmp #96
  bcs next
  jsr MSQUARE
  cmp #$24             \ nearer than 96
  bcs next
  ldy MROW
  lda MROWLO,y
  clc
  adc MCOL
  sta MP
  lda MROWHI,y
  adc #0
  sta MP+1
  ldy #43
  lda (MP),y
  cmp #K_ICE
  bne next
  lda ALOOSEN
  cmp #4
  bcs none
  lda #13
  jsr MROLLN
  cmp #2
  bcs next
  ldy ALOOSEN
  lda MCOL
  sta ALOOSEC,y
  lda MROW
  sta ALOOSER,y
  inc ALOOSEN
next: inc MCOL
  clc
  lda MC0
  adc #16
  sta MC0
  dec MC1
  bne cell
none: rts
size: cmp #$80
  bcc plus
  eor #$FF
  adc #0               \ carry is set
plus: rts
END-CODE
CODE ATALL \ ACOMMON for one 32 high and wide: lava is asked for at another place
  lda AWET
  and #2
  beq dry
  lda #16
  ldy #30
  jsr AKIND
  tay
  lda ALIQ,y
  bmi burns
  and #2
  beq dry
  lda MYL
  clc
  adc #30
  and #15
  beq dry
burns: lda #0
  sta OHP,x
  sta OVXL,x
  sta OVXH,x
  sta OVYH,x
  sta AGRAV
  lda #26
  sta OVYL,x
  lda #$FF             \ nobody gets this kill
  sta OFRAME,x
  rts
dry: lda AWET
  pha
  and #1
  sta AWET
  lda #154
  jsr ACOMMON
  pla
  sta AWET
  rts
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
CODE ABITEUP \ he is bitten, and thrown up if he is above our place
  jsr ABITE
  lda MDYH
  bpl no
  lda #0
  sta H_VY
  lda #$FA
  sta H_VY+1
no: rts
END-CODE
\ --- king ---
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
CODE AKINGDIES
  lda #4
  sta MI
loop: lda #12
  jsr MROLLN
  ldy #MT_SPIKESHOES
  cmp #0
  beq is
  jsr MROLL
  ldy #MT_ROPEPILE
  asl a                \ carry clear: 0
  bcs is
  ldy #MT_SAPPHIRE
is: sty MJ
  jsr AFOUR
  pha
  jsr MROLL            \ -1 or -2
  asl a
  lda #$FF
  sbc #0
  eor #1
  sta MAY
  pla
  sta MAX
  lda MJ
  jsr ATHROWS
  dec MI
  bne loop
  lda MSTAT,x          \ his yell goes on: thin ice still suffers, the walls no more
  cmp #3
  bne out
  lda AYB,x
  sec
  sbc #28
  cmp #21
  bcs out
  lda #1
  sta AYELL
out: inc MFATE
  lda #0
  rts
END-CODE
CODE AKING \ the yeti king in slot X. A = 0: done
  lda #0
  jsr MLOAD
  jsr ATALL
  jsr AMOVE
  lda AGRAV
  jsr MFALL
  lda #16
  tay
  jsr ASOLID
  bcs dies
  lda OHP,x
  beq dies
  bpl lives
dies: jmp AKINGDIES
lives: lda MCB
  beq a1
  lda #0
  sta OVYL,x
  sta OVYH,x
a1: lda AYA,x
  beq a2
  dec AYA,x
a2: lda APIC,x
  cmp #$10
  bcc a3
  sbc #$10
  sta APIC,x
a3: lda MSTAT,x
  beq stands
  cmp #1
  beq walk
  pha
  lda #0
  sta OVXL,x
  sta OVXH,x
  pla
  cmp #2
  beq acts
  lda #100
  sta AYA,x
  lda AYB,x            \ ten steps of his pictures: 28 .. 48
  sec
  sbc #28
  cmp #21
  bcs acts
  jsr ALOOSENS
acts: jmp stays
walk: jmp walks
stands: lda MTIME,x
  beq s1
  dec MTIME,x
  bne acts
s1: inc MSTAT,x
  bne acts
walks: lda MTIME,x
  beq w1
  dec MTIME,x
w1: jsr ADX
  jsr ADY
  lda MDXL             \ MI = 1: he is before him, 0: neither, $FF: behind him
  sec
  sbc #16
  tay
  lda MDXH
  sbc #0
  bmi neg
  bne pos
  cpy #0
  beq w2
pos: lda #1
  bne w2
neg: lda #$FF
w2: ldy OFACE,x
  bne right
  eor #$FF
  clc
  adc #1
  sta MI
  lda MCL
  jmp wall
right: sta MI
  lda MCR
wall: bne turns
  lda MI
  bpl ahead
  lda MTIME,x
  bne goes
  lda MDYH             \ 17 .. 47
  bne goes
  lda MDYL
  sec
  sbc #17
  cmp #31
  bcs goes
turns: lda #2
  sta MSTAT,x
  jsr ALOOK4
  lda #30
  sta MTIME,x
  bne stays
ahead: beq goes
  lda AYA,x
  bne goes
  clc                  \ -15 .. 47
  lda MDYL
  adc #15
  tay
  lda MDYH
  adc #0
  bne goes
  cpy #63
  bcs goes
  lda #3
  sta MSTAT,x
  jsr ALOOK4
  lda #$FF
  sta AYB,x
  lda #0
  sta OVXL,x
  sta OVXH,x
  beq stays
goes: lda #1
  jsr AFORWARD
stays: jsr AOUT
  lda MSTAT,x
  cmp #2
  bcs touch
  jsr ALOOK4
touch: lda APIC,x      \ the number of his picture alone
  pha
  and #15
  sta APIC,x
  jsr AMEETBIG
  pla
  sta APIC,x
  bcc pics
  lda MDXH             \ at most 16 from his middle
  bne pics
  lda MDXL
  cmp #33
  bcs pics
  lda #8
  jsr ASTOMPED
  bcc side
  lda H_FALL           \ (fall + 15) / 16, and MSTOMP makes 1 + fall / 16
  ora H_FALL+1
  beq soft
  lda H_FALL
  bne d1
  dec H_FALL+1
d1: dec H_FALL
  jsr MSTOMP
  lda MT
  jsr ALESS
  jmp pics
soft: jsr MSTOMP
  jmp pics
side: lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne pics
  lda H_HP+1           \ 2 lives, a dead man none
  bmi bites
  ora H_HP
  beq bites
  jsr ABITEUP
  lda H_HP             \ and the second one
  bne h1
  dec H_HP+1
h1: dec H_HP
  bne pics
  lda #1
  sta H_DEAD
  bne pics
bites: jsr ABITEUP
pics: lda MSTAT,x
  cmp #3
  lda #0
  adc #1               \ twice as fast while he yells
  adc AYB,x
  sta AYB,x
  lda APIC,x
  and #3
  tay
  lda AYB,x
  cmp lengths,y
  bcc over
  sbc lengths,y
  sta AYB,x
  cpy #2
  bcc over
  bne yelled
  jsr AFLIP
  lda #1
  sta MSTAT,x
  bne over
yelled: lda #0
  sta MSTAT,x
  lda #30
  sta MTIME,x
over: lda #0
  rts
lengths: .byte 4 32 20 52
END-CODE
\ --- the boss of the aliens ---
CODE ABOSSDIES
  lda #99
  sta MSTAT,x
  lda #AP_ALIENBOSS+2
  sta APIC,x
  lda #4
  sta MI
loop: lda #3
  jsr MROLLN
  tay
  lda stones,y
  sta MJ
  jsr AFOUR
  sta MAX
  lda #$FE
  sta MAY
  lda MJ
  jsr ATHROWS
  dec MI
  bne loop
  rts
stones: .byte MT_EMERALD MT_SAPPHIRE MT_RUBY
END-CODE
CODE AONFLOOR \ carry set: something solid under him, before he moves
  .rep 4
  lda OVXL+I*64,x
  pha
  .end
  jsr AHALT
  jsr AMOVE
  .rep 4
  pla
  sta OVXL+192-I*64,x
  .end
  lda MCB
  cmp #1
  rts
END-CODE
CODE ASENDS \ his wave, from his middle
  lda MXL
  pha
  lda MXH
  pha
  lda MYL
  pha
  lda MYH
  pha
  clc
  lda MXL
  adc #8
  sta MXL
  bcc qa
  inc MXH
qa: clc
  lda MYL
  adc #8
  sta MYL
  bcc qb
  inc MYH
qb: lda #AT_PSYCHICWAVE
  ldy #AQ_WAVE
  jsr ABORN
  ldx AMINE
  pla
  sta MYH
  pla
  sta MYL
  pla
  sta MXH
  pla
  sta MXL
  rts
END-CODE
CODE ABOSS \ the boss in slot X. A = 0: done
  lda #16
  jsr MLOAD
  lda #8
  tay
  jsr ASOLID
  bcc a1
  lda #0
  sta OHP,x
a1: lda OHP,x
  beq dying
  bpl a2
dying: lda MSTAT,x
  cmp #99
  beq a2
  jsr ABOSSDIES
a2: lda #154
  jsr MFALL
  jsr MSLOW
  jsr AONFLOOR
  bcc a3
  lda #0
  sta OVYL,x
  sta OVYH,x
a3: lda MSTAT,x
  bne a4
  sta OVXL,x
  sta OVXH,x
a4: jsr AMOVE
  jsr AOUT
  jsr ABIGGAPS
  ror AREC             \ bit 7: far away
  lda AYA,x
  beq may
  dec AYA,x
  jmp touch
may: lda MSTAT,x
  cmp #99
  beq touch
  lda H_DEAD
  ora H_STUN
  ora H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne touch
  bit AREC
  bmi touch
  lda MAX
  cmp #96
  bcs touch
  lda MAY
  cmp #96
  bcs touch
  jsr MSQUARE
  cmp #$24             \ nearer than 96
  bcs touch
  jsr ASENDS
  lda #48              \ sndPsychic
  sta OLDNOISE
  lda #36              \ oPsychicCreate
  ldy #16
  jsr AFX_AT
  lda #100
  sta AYA,x
touch: bit AREC
  bmi pics
  lda MAX
  ora MAY
  bne pics
  lda #8
  jsr ASTOMPED
  bcc side
  jsr MSTOMP
  lda MT
  jsr ALESS
  jmp pics
side: lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne pics
  lda MSTAT,x
  cmp #99
  beq pics
  jsr ABITEUP
pics: ldy APIC,x
  lda #5
  cpy #AP_ALIENBOSS+1  \ hurt: faster
  bne slow
  lda #16
slow: clc
  adc AYB,x
  cmp lengths-AP_ALIENBOSS,y
  bcc counts
  sbc lengths-AP_ALIENBOSS,y
  cpy #AP_ALIENBOSS+2
  bne n1
  inc APIC,x
  inc AOFF
n1: cpy #AP_ALIENBOSS+1
  bne counts
  dec APIC,x
counts: sta AYB,x
  lda #0
  rts
lengths: .byte 80 100 180 20
END-CODE
CODE AWAVES \ a door for the game: he uses the sceptre, a wave 12 before him, 2 above his middle. Carry clear: there is no room. X stays
  txa
  pha
  ldy #0
  lda H_FACE
  bmi left
  lda #4               \ ABORN adds 8
  bne side
left: dey
  lda #$EC
side: clc
  adc H_X
  sta MXL
  tya
  adc H_X+1
  sta MXH
  sec
  lda H_Y
  sbc #10
  sta MYL
  lda H_Y+1
  sbc #0
  sta MYH
  lda #AT_PSYCHICWAVEP
  ldy #AQ_WAVEP        \ area-ufo.fth steps it
  jsr ABORN
  bcc none
  ldy #6
  lda H_FACE
  bpl right
  ldy #$FA
  lda #0
  sta OFACE,x
right: tya
  sta OVXH,x
  sec
none: pla
  tax
  rts
END-CODE
CODE AKINGS \ the creature in slot X. A = 0: done
  lda OTYPE,x
  cmp #AT_YETIKING
  bne n1
  jmp AKING
n1: jmp ABOSS
END-CODE
DECIMAL
