\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-king.fth: `yetiKing` and `boss` in reference/area-ice.js. Bank 48, behind area-more.fth. Both are 32 high: they move to the right
\ and down pixel by pixel (AMOST, ADOWN), as the cells that a creature knows end there.
\ King: MSTAT 0 stands, 1 walks, 2 turns, 3 yells; pictures 0-3 look left, 4-7 right; bits 4-7 of APIC: steps until he feels a blow again.
\ Boss of the aliens: MSTAT 0 sits, 99 dead; pictures: sits, hurt, dying, dead.
\ Both: AYA = steps until he may yell, or send a wave, again; AYB = steps of the pictures
HEX
FAST-WORDS giants.fth
7F46 CONSTANT ALOOSEN  \ cells of ice that a yell has loosened and that wait, up to 4: the game makes blocks of them that fall, and takes them off this list
7F47 CONSTANT ALOOSEC  \ their columns
7F4B CONSTANT ALOOSER  \ their rows
7F4F CONSTANT AYELL    \ not 0: thin ice near the view loses 2. The cells' code sets it 0
7F50 CONSTANT AOFF     \ not 0: the boss of the aliens is dead, his barriers go out. The cells' code sets it 0
CODE ABIGGAPS
  .fast MEASURE-GIANT r3-areas-king.fth lda MROW
  lsr a
  rts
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
  .fast KING-THROW areas-events.fth rts
no: rts
END-CODE
CODE AOUT \ something solid in our box: 2 up
  .fast CLEAR-WALL areas-events.fth rts
END-CODE
CODE ALOOSENS \ his yell: in each of its ten steps one or two rows of the 13 x 13 cells around him; two of 13 cells of ice come loose, at most 4 wait at a time
  stx AMINE
  .fast KING-LOOSENS rare-areas-king.fth ldx AMINE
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
  .fast LOOSEN-ROW-CELLS rare-areas-king.fth rts
row_not_ice: ldy MROW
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
  rts
none: rts
size: cmp #$80
  bcc plus
  eor #$FF
  adc #0               \ carry is set
plus: rts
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
CODE AKINGDROPS \ four gems, ropes or spike shoes. X stays
  .fast KING-DROPS areas-drops.fth rts
END-CODE
CODE AKINGMEETS \ AMEETBIG with the number of his picture alone
  lda APIC,x
  pha
  and #15
  sta APIC,x
  jsr AMEETBIG
  pla
  sta APIC,x
  rts
END-CODE
CODE AKINGTIMES \ how long his pictures stay
  .byte 4 32 20 52
END-CODE
CODE AKING \ the rule: forth/stitch/king.fth
  .fast YETI-KING king.fth rts
END-CODE
\ --- the boss of the aliens ---
CODE ABOSSDIES
  .fast BOSS-DROPS areas-drops.fth rts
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
  .fast WAVE-ORIGIN rare-areas-king.fth lda #AT_PSYCHICWAVE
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
CODE ABOSSTIMES \ how long his pictures stay
  .byte 80 100 180 20
END-CODE
CODE BOSS_GAPS \ from his picture to the hero: MAX, MAY; bit 7 of AREC: far away
  jsr ABIGGAPS
  ror AREC
  rts
END-CODE
CODE BOSS_NEAR \ carry clear: nearer than 96
  bit AREC
  bmi far
  lda MAX
  cmp #96
  bcs out
  lda MAY
  cmp #96
  bcs out
  jsr MSQUARE
  cmp #$24
out: rts
far: sec
  rts
END-CODE
CODE BOSS_MEETS \ carry set: the pictures touch
  clc
  bit AREC
  bmi out
  lda MAX
  ora MAY
  bne out
  sec
out: rts
END-CODE
CODE ABOSS \ the rule: forth/stitch/boss.fth. A = 0: done
  .fast ALIEN-BOSS boss.fth rts
END-CODE
CODE SPAWN_HERO_WAVE ( -- made )
  txa
  pha
  lda #AT_PSYCHICWAVEP
  ldy #AQ_WAVEP
  jsr ABORN
  bcc none
  .fast WAVE-LAUNCH r3-areas-king.fth lda #$FF
  bne result
none: lda #0
result: tay
  pla
  tax
  dex
  dex
  sty 0,x
  sty 1,x
  rts
END-CODE

LIST: HERO_WAVE ( -- made )
  H_FACE C@ 80 AND IF -14 ELSE 4 THEN H_X @ + MXL !
  H_Y @ A - MYL !
  SPAWN_HERO_WAVE ;

CODE AWAVES \ sceptre used from the game
  jsr HERO_WAVE
  lda 0,x
  inx
  inx
  lsr a
  rts
END-CODE
CODE AKINGS \ the creature in slot X. A = 0: done
  .fast KINGS-STEP areas-steps.fth rts
END-CODE
DECIMAL
