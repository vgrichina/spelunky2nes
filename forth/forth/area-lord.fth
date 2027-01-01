\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-lord.fth: `tombLord`, `spit` and `fly` in reference/area-temple.js. Bank 51, behind area-more.fth and what it shares with area-king.fth,
\ area-ufo.fth and area-hawk.fth.
\ Tomb lord: MSTAT 0 stands, 1 walks, 2 turns, 3 spits; pictures 0-3 look left, 4-7 right. His record: AR0 = steps until he may spit again, AR1 = steps of
\ his pictures, AR2 bits 0-4 = steps until he feels a blow again. AYA and AYB are the spear traps' in the temple.
\ Fly: its place is its middle, MTIME = 256ths of y, OVXH = whole pixels. In the order, but nobody finds it: no box in ABOX.
\ On level 13 he leaves the sceptre, type $FD: ASCEPTRE.
HEX
FAST-WORDS giants.fth
CODE AFLYHITS \ the fly in slot MSGY meets the creature in slot X: 2 lives, and thrown up, stunned
  lda OTYPE,x
  cmp #AT_MAGMAMAN
  beq man
  lda #2
  jsr ALESS
  jmp hurt
man: sec               \ his lives have no sign
  lda OHP,x
  sbc #2
  bcs m1
  lda #0
m1: sta OHP,x
hurt: ldy MSGY
  lda #0
  sta OVXL,x
  sta OVYL,x
  lda OVXH,y
  sta OVXH,x
  lda #$FC
  sta OVYH,x
  lda OFL,x
  lsr a
  bcs awake
  inc TDIRTY           \ as in AREA_HIT
awake: lda #2
  ora OSTATUS,x
  sta OSTATUS,x
  lda OTYPE,x
  cmp #MT_DAMSEL
  beq lady
  cmp #AT_HAWKMAN
  bne n1
  lda APIC,x           \ no 256 more
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda AR2,y
  and #$F7
  sta AR2,y
n1: lda #8
  sta OLDNOISE
  ldy #98
  lda OTYPE,x
  cmp #MT_CAVEMAN
  bne n2
  lda MSTAT,x          \ one who dies of it: the mines' code does not ask for his lives
  cmp #98
  bcs n2
  lda OHP,x
  beq kills
  bpl n2
kills: iny
n2: tya
  sta MSTAT,x
  sta MFLY
  lda OTYPE,x
  cmp #AT_MAGMAMAN
  bne time
  lda APIC,x           \ a dying one goes on dying: his pictures count there, oMagmaMan.gml:42-48
  cmp #AQ_MAGMAMAN+2
  beq burning
time: lda #20
  sta MTIME,x
burning: rts
lady: cpx MHOLDS
  bne l1
  lda #0
  sta MQX
  sta MQX+1
  jsr MLOSE
  ldy MSGY
  lda OVXH,y
  sta OVXH,x
l1: jsr MTHIRD         \ 0.3 of its speed, and up by 6
  lda #$FA
  sta OVYH,x
  lda #0
  sta OVYL,x
  lda #2
  sta MSTAT,x
  sta MFLY
  lda #120
  sta MTIME,x
  rts
END-CODE
CODE FLY_AWAY \ carry set: behind the view
  sec                  \ more than 4 out of the view
  lda OXL,x
  sbc LOGICX
  tay
  lda OXH,x
  sbc LOGICX+1
  sta MT
  tya
  clc
  adc #4
  tay
  lda MT
  adc #0
  beq inx
  cmp #1
  bne gone
  cpy #73
  bcs gone
inx: sec
  lda OYL,x
  sbc LOGICY
  tay
  lda OYH,x
  sbc LOGICY+1
  sta MT
  tya
  clc
  adc #4
  tay
  lda MT
  adc #0
  bne gone
  cpy #249
  bcs gone
  clc
  rts
gone: sec
  rts
END-CODE
CODE FLY_AT_WALL \ carry set: something solid. Leaves its place for FLY_AT_HIM
  jsr ASEEN
  lda #$FC
  tay
  jsr APUT
  lda #7
  tay
  jsr AHITS
  rts
END-CODE
CODE FLY_AT_HIM \ carry set: in his box
  jsr AHEROBOX     \ his last column - its first: 0 .. his width + 6
  clc
  lda H_X
  adc AHR,y
  sta MT
  lda H_X+1
  adc #0
  sta MT2
  lda AHR,y
  bpl r1
  dec MT2
r1: sec
  lda MT
  sbc MXL
  sta MT
  lda MT2
  sbc MXH
  bne no
  lda AHW,y
  clc
  adc #6
  cmp MT
  bcc no
  clc                  \ his last line, y + 7
  lda H_Y
  adc #7
  sta MT
  lda H_Y+1
  adc #0
  sta MT2
  sec
  lda MT
  sbc MYL
  sta MT
  lda MT2
  sbc MYH
  bne no
  lda AHH,y
  clc
  adc #6
  cmp MT
  bcc no
  sec
  rts
no: clc
  rts
END-CODE
CODE FLY_THROWS_HIM \ the way it flies, and up; stunned for 20 steps
  lda #0
  sta H_VX
  sta H_VY
  sta H_STUN+1
  sta H_STIMER+1
  lda OVXH,x
  sta H_VX+1
  lda #$FC
  sta H_VY+1
  lda #20
  sta H_STIMER
  lda #1
  sta H_STUN
  rts
END-CODE
CODE FLY_HITS_ANOTHER \ carry set: it has hit the first creature that it touches; a damsel only if there is no other. X stays
  stx MSGY       \ the first creature that it touches; a damsel only if there is no other
  lda #8
  tay
  jsr ASEARCH
  lda #$FF
  sta MSGX
one: jsr AFINDS
  bcc last
  lda OTYPE,x
  cmp #AT_TOMBLORD
  beq one
  cmp #$E3             \ a ghost feels nothing
  beq one
  cmp #MT_DAMSEL
  bne hit
  lda MSGX
  bpl one
  stx MSGX
  bmi one
last: ldx MSGX
  bmi miss
hit: jsr AFLYHITS
  ldx MSGY
  sec
  rts
miss: ldx MSGY
  clc
  rts
END-CODE
CODE AFLYBITES \ the fly in slot X, where it is now. The rule: forth/stitch/fly.fth
  .fast FLY-MEETS fly.fth rts
END-CODE
CODE AFLYGOES
  ldy #0
  clc
  lda OVXH,x
  bpl right
  dey
right: adc OXL,x
  sta OXL,x
  tya
  adc OXH,x
  sta OXH,x
  jmp AFLIES
END-CODE
CODE ASPITS \ the lord in slot X, a fly, that takes its first step at once. X stays
  lda #5          \ how much lower
  jsr MROLLN
  sta MI
  jsr MROLL            \ up or down: 128 - roll(768)
  lda MR
  asl a
  sta MT
  lda MR+1
  rol a
  sta MAX
  lda #0
  rol a
  sta MAY
  clc
  lda MT
  adc MR
  lda MAX
  adc MR+1
  sta MAX
  lda MAY
  adc #0
  sta MAY
  sec
  lda #128
  sbc MAX
  sta MAX
  lda #0
  sbc MAY
  sta MAY
  lda #3               \ to the side: 3 .. 5
  jsr MROLLN
  clc
  adc #3
  sta MSGX
  lda #AT_FLY
  ldy #AP_FLY
  jsr ABORN
  bcc no
  lda MAX
  sta OVYL,x
  lda MAY
  sta OVYH,x
  clc
  lda OYL,x
  adc MI
  bcc y1
  inc OYH,x
  clc
y1: adc #4
  sta OYL,x
  bcc y2
  inc OYH,x
y2: ldy AMINE
  lda OFACE,y
  sta OFACE,x
  beq left
  clc
  lda OXL,x
  adc #16
  sta OXL,x
  bcc x1
  inc OXH,x
x1: lda MSGX
  bne vx
left: sec
  sbc MSGX
vx: sta OVXH,x
  lda AMINE
  pha
  jsr AFLYGOES
  jsr AFLYBITES
  pla
  tax
  lda #0
  sta MBOX
  jmp AAGAIN
no: rts
END-CODE
CODE ALORDWAITS \ carry set: another one spits. X stays
  stx MJ
  ldy MCOUNT
loop: dey
  bmi none
  ldx MORDER,y
  cpx MJ
  beq loop
  lda OTYPE,x
  cmp #AT_TOMBLORD
  bne loop
  lda MSTAT,x
  cmp #3
  bne loop
  ldx MJ
  sec
  rts
none: ldx MJ
  clc
  rts
END-CODE
CODE ALAVABELOW \ carry set: lava at (x + 16, y + 30)
  lda #16
  ldy #30
  jsr AKIND
  tay
  lda ALIQ,y
  bmi yes
  and #2
  beq no
  lda MYL
  clc
  adc #30
  and #15
  bne yes
no: clc
  rts
yes: sec
  rts
END-CODE
CODE ASCEPTRE \ on level 13 he leaves it 16 right of and below his place. X stays
  lda $7AA4            \ HLEVEL of game-base.fth
  cmp #13
  bne no
  lda #$FD
  jsr ATHING
  bcc no
  lda OXL,x            \ 8 more
  adc #7               \ carry is set
  sta OXL,x
  bcc c1
  inc OXH,x
c1: clc
  lda OYL,x
  adc #8
  sta OYL,x
  bcc c2
  inc OYH,x
c2: lda #0             \ it points to the right at once, not only after its first step
  sta OFACE,x
  inc $0637         \ ITEM_EPOCH of objects.fth: the items' code looks for new things
  ldx AMINE
no: rts
END-CODE
CODE ALORDTIMES \ how long his pictures stay
  .byte 16 24 28 56
END-CODE
CODE ALORD \ the rule: forth/stitch/lord.fth
  .fast TOMB-LORD lord.fth rts
END-CODE
CODE ALORDS \ the creature in slot X. A = 0: done
  lda OTYPE,x
  cmp #AT_TOMBLORD
  bne fly
  jsr ALORD
  lda #0
  rts
fly: jsr AFLYGOES
  jsr AFLYBITES
  lda #0
  rts
END-CODE
DECIMAL
