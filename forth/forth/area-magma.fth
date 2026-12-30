\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-magma.fth: `erupt`, `magma` and `magmaMan` in reference/area-temple.js. Bank 52, behind area-more.fth.
\ Magma: its place in the slot is 8 to the left of and above that of the reference, so it is also the man's. MSTAT = steps of its pictures,
\ MTIME = steps to live, APIC bits 4-7 = its weight in tenths. In the order, but nobody finds it.
\ Magma man: MSTAT 0 stands, 1 walks, 99 dead; APIC bits 4-7 = steps of his pictures; when dead MTIME has them.
\ OHP of both is without a sign, 0 .. 200.
HEX
7BA4 CONSTANT H_ATTACHED_COUNT  \ hero.fth
CODE AOVER \ carry set: its picture and the hero's overlap
  jsr AGAPS
  bcs no
  lda MAX
  ora MAY
  beq yes
no: clc
  rts
yes: sec
  rts
END-CODE
CODE ASCORCH \ it burns the hero: two lives, and he is thrown 6 to the side. A = where its middle is
  sta MD
  lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne out
  jsr AOVER
  bcc out
  lda #41              \ sndFlame, oMagma.gml 70 and oMagmaMan.gml 207
  sta OLDNOISE
  lda #30
  sta H_INVINCIBLE
  lda H_HP+1
  bmi weak
  ora H_HP
  beq weak
  lda H_HP
  sec
  sbc #2
  sta H_HP
  bcs l1
  dec H_HP+1
l1: lda H_HP+1
  bmi dead
  ora H_HP
  bne weak
dead: lda #1
  sta H_DEAD
weak: lda #0
  sta H_VX
  sta H_VY
  sta H_STUN+1
  sta H_STIMER+1
  lda #$FC
  sta H_VY+1
  lda #20
  sta H_STIMER
  lda #1
  sta H_STUN
  lda MDXH             \ his x - its middle
  bmi left
  bne right
  lda MDXL
  cmp MD
  bcs right
left: lda #$FA
  bne vx
right: lda #6
vx: sta H_VX+1
out: rts
END-CODE
CODE AFRAME \ MXL .. MYH = its picture's box; MC0, MC1 = width, height - 1
  ldy APIC,x
  lda APW,y
  clc
  adc #1
  sta MC0
  lda APH,y
  adc #1
  sta MC1
  lda APX,y            \ 0 .. 3
  clc
  adc MXL
  sta MXL
  bcc qy
  inc MXH
  clc
qy: lda APY,y          \ 7 less
  adc #7
  clc
  adc MYL
  sta MYL
  bcc is
  inc MYH
is: rts
END-CODE
CODE AWETCELL \ after AFRAME: carry set, the box touches water or lava
  lda AWET
  beq no
  lda #0
  tay
  jsr AKIND
  tay
  lda ALIQ,y
  sta MSGX             \ all four cells, the upper two and the lower two
  lda MXL
  and #15
  clc
  adc MC0
  and #16
  sta MSGY
  beq o2
  lda MCOL             \ MP is one cell to the left and above: see AKIND
  clc
  adc #44
  tay
  lda (MP),y
  tay
  lda ALIQ,y
  ora MSGX
  sta MSGX
o2: lda MYL
  and #15
  clc
  adc MC1
  sta MT               \ its last line
  and #16
  beq single
  lda MSGX             \ a second row: all of the first one is under a surface
  bne yes
  lda MCOL
  clc
  adc #85
  tay
  lda (MP),y
  sty MT2
  tay
  lda ALIQ,y
  sta MSGX
  lda MSGY
  beq single
  ldy MT2
  iny
  lda (MP),y
  tay
  lda ALIQ,y
  ora MSGX
  sta MSGX
single: lda MSGX
  beq no
  and #$81
  bne yes
  lda MT               \ the surface of lava begins one line lower
  and #15
  bne yes
no: clc
  rts
yes: sec
  rts
END-CODE
CODE ASEAR \ after AFRAME: all creatures in the box lose two lives and are thrown towards the fire. A = where its middle is; 0: a man's, tomb lord and yeti king are not stunned
  sta MSGY
  stx AMINE
  ldy #3
c: lda MXL,y
  sta AP0,y
  dey
  bpl c
  ldx MC0
  inx
  stx AP0+4
  ldx MC1
  inx
  stx AP0+5
  jsr MBOXES
  ldy #0
one: jsr AFINDS
  bcc last
  lda OTYPE,x
  cmp #AT_MAGMAMAN
  beq one
  cmp #MT_DAMSEL
  beq one
  cmp #$E3             \ a ghost feels nothing
  beq one
  lda MSTAT,x
  cmp #98
  beq burns
  lda #41              \ sndFlame
  sta OLDNOISE
burns: tya
  pha
  lda #2
  jsr ALESS
  lda #0
  sta OVXL,x
  sta OVYL,x
  lda #$FC
  sta OVYH,x
  lda OFL,x
  lsr a
  bcs awake
  inc TDIRTY           \ as in AREA_HIT
awake: lda #2
  ora OSTATUS,x
  sta OSTATUS,x
  ldy AMINE            \ its middle < x: to the left
  clc
  lda OXL,y
  adc MSGY
  sta MT
  lda OXH,y
  adc #0
  sta MT2
  lda MT
  cmp OXL,x
  lda MT2
  sbc OXH,x
  lda #3
  bcs right
  lda #$FD
right: sta OVXH,x
  lda OTYPE,x
  ldy MSGY
  bne stuns
  cmp #AT_TOMBLORD
  beq next
  cmp #AT_YETIKING
  beq next
stuns: cmp #AT_HAWKMAN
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
n1: ldy #98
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
  lda #50
  sta MTIME,x
next: pla
  tay
  jmp one
last: ldx AMINE
  rts
END-CODE
CODE AMAGMA \ the magma in slot X. If it goes, then by MREMOVE; as a man it stays in its slot: carry set
  sec                  \ gone if its middle is more than 4 out of the view
  lda MXL
  sbc LOGICX
  tay
  lda MXH
  sbc LOGICX+1
  sta MT
  tya
  clc
  adc #12
  tay
  lda MT
  adc #0
  beq inx
  cmp #1
  bne far
  cpy #73
  bcs far
inx: sec
  lda MYL
  sbc LOGICY
  tay
  lda MYH
  sbc LOGICY+1
  sta MT
  tya
  clc
  adc #12
  tay
  lda MT
  adc #0
  bne far
  cpy #249
  bcs far
  lda MTIME,x
  bne lives
far: jmp gone
lives: dec MTIME,x
  jsr ASPLIT
  lda #0
  jsr MLOAD
  jsr AMOVE
  lda AWET
  and #2
  beq dry
  lda #8               \ 4 over its middle
  ldy #4
  jsr AKIND
  tay
  lda ALIQ,y
  bmi far
  and #2
  beq dry
  lda MYL
  clc
  adc #4
  and #15
  bne far
dry: lda OVYH,x
  bmi falls
  cmp #6
  bcs ceil
falls: ldy AREC
  clc
  lda OVYL,x
  adc weight-1,y
  sta OVYL,x
  bcc ceil
  inc OVYH,x
ceil: lda MCT
  beq side
  lda OVYH,x
  bpl side
  sec                  \ -vy * 4 / 5
  lda #0
  sbc OVYL,x
  sta MQX
  lda #0
  sbc OVYH,x
  asl MQX
  rol a
  asl MQX
  rol a
  sta MQX+1
  jsr MFIFTH
  lda MQX
  sta OVYL,x
  lda MQX+1
  sta OVYH,x
side: lda MCL
  ora MCR
  beq floor
  lda OVXH,x
  ldy OVXL,x
  jsr AHALF
  lda MQX
  sta OVXL,x
  lda MQX+1
  sta OVXH,x
floor: lda MCB
  beq burns
  jsr AHALT
  lda #AP_MAGMA+1
  sta APIC,x
burns: lda #8
  jsr ASCORCH
  jsr AFRAME
  jsr AWETCELL
  bcs gone
  lda #8
  jsr ASEAR
  jsr AJOIN
  lda MSTAT,x          \ its pictures
  clc
  adc #3
  sta MSTAT,x
  lda APIC,x
  and #15
  cmp #AP_MAGMA+1
  lda MSTAT,x
  bcs lies
  cmp #40
  bcc is
  sbc #40
  sta MSTAT,x
is: clc
  rts
gone: jsr MREMOVE
  clc
  rts
lies: cmp #70
  bcc is
  lda #0               \ a man, asleep until his turn, and the last one in the order
  sta MSTAT,x
  sta MTIME,x
  sta OVYL,x
  sta OVYH,x
  lda #2
  sta OVXH,x
  sta OSTATUS,x
  lda #128
  sta OVXL,x
  lda #1
  sta OFACE,x
  lda #AT_MAGMAMAN
  sta OTYPE,x
  lda #AP_MAGMAMAN
  sta APIC,x
  lda OFL,x
  and #$FE
  sta OFL,x
  sec
  rts
weight: .byte 26 51 77 102 128 154
END-CODE
CODE AERUPTS \ A = its lives: magma where MXL .. MYH is. X = its slot, carry clear: no room, X stays. AMINE = X before
  pha
  jsr MROLL            \ to the side: roll(1024) - roll(1024)
  sta MSGX
  lda MR
  sta MAX
  jsr MROLL
  sta MT2
  lda MR
  ldy #6
half: lsr MT2
  ror a
  lsr MSGX
  ror MAX
  dey
  bne half
  sta MT
  sec
  lda MAX
  sbc MT
  sta MAX
  lda MSGX
  sbc MT2
  sta MSGX
  jsr MROLL            \ up: 256 + roll(512)
  sta MSGY
  lda MR
  ldy #7
half2: lsr MSGY
  ror a
  dey
  bne half2
  sta MAY
  sec
  lda #0
  sbc MAY
  sta MAY
  lda #$FF
  sbc MSGY
  sta MSGY
  lda #6
  jsr MROLLN
  asl a
  asl a
  asl a
  asl a
  adc #$10+AP_MAGMA
  sta MD
  lda #AT_MAGMA
  jsr ATHING
  pla
  bcc no
  sta OHP,x
  lda #$0A             \ it wakes in its own step
  sta OFL,x
  lda MXL
  sta OXL,x
  lda MXH
  sta OXH,x
  lda MYL
  sta OYL,x
  lda MYH
  sta OYH,x
  lda MAX
  sta OVXL,x
  lda MSGX
  sta OVXH,x
  lda MAY
  sta OVYL,x
  lda MSGY
  sta OVYH,x
  lda MD
  sta APIC,x
  lda #60
  sta MTIME,x
  txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
  sec
no: rts
END-CODE
CODE ASPAWNS \ A = its lives: the man in slot X throws up magma, that takes its first step at once. X stays, MXL .. MYH do not
  jsr AERUPTS
  bcc no
  lda AREC
  pha
  lda AMINE
  pha
  jsr AMAGMA
  pla
  tax
  pla
  sta AREC
no: rts
END-CODE
CODE ABOMBS \ after AFRAME: a bomb in the box is lit, or burns shorter, and flies away. X stays
  stx AMINE
  ldx #63
loop: lda OTYPE,x
  cmp #$E8
  beq bomb
next: dex
  bpl loop
  ldx AMINE
out: rts
bomb: clc              \ its box is 8 wide, 4 around its place: x + 3 - left < 8 + width - 1
  lda OXL,x
  adc #3
  tay
  lda OXH,x
  adc #0
  sta MT
  tya
  sec
  sbc MXL
  tay
  lda MT
  sbc MXH
  bne next
  tya
  sbc #7
  bcc inx
  cmp MC0
  beq inx
  bcs next
inx: clc
  lda OYL,x
  adc #3
  tay
  lda OYH,x
  adc #0
  sta MT
  tya
  sec
  sbc MYL
  tay
  lda MT
  sbc MYH
  bne next
  tya
  sbc #7
  bcc iny
  cmp MC1
  beq iny
  bcs next
iny: lda OFL,x
  and #4
  bne next2
  lda OTIMERH,x
  bne long
  lda OTIMERL,x
  beq long
  cmp #41
  bcc short
long: lda #5
  jsr MROLLN
  clc
  adc #8
  sta OTIMERL,x
  lda #0
  sta OTIMERH,x
short: jsr third
  sta MQX
  ldy AMINE
  lda OXL,x
  cmp OXL,y
  lda OXH,x
  sbc OXH,y
  bcs right
  lda #0
  sec
  sbc MQX
  sta MQX
right: lda MQX
  sta OVXH,x
  lda #0
  sta OVXL,x
  lda OYL,x
  cmp OYL,y
  lda OYH,x
  sbc OYH,y
  bcs lower
  jsr third
  eor #$FF
  clc
  adc #1
  sta OVYH,x
  lda #0
  sta OVYL,x
lower: lda OSTATUS,x   \ it lies no more: IG-WAKE-ITEM. One that is part of the background (OFL bit 2) only its own code can wake: that one is left alone, see above
  and #234
  ora #2
  sta OSTATUS,x
  lda OANIM,x          \ nor does it stick to anyone
  beq loose
  lda #0
  sta OANIM,x
  dec H_ATTACHED_COUNT
loose: cpx MHOLDS
  bne next2
  lda #$FF
  sta MHOLDS
  sta MHOLDS+1
next2: jmp next
third: lda #3
  jsr MROLLN
  clc
  adc #2
  rts
END-CODE
CODE AMAGMAMAN \ the magma man in slot X; carry set: he is gone
  jsr ASPLIT
  lda OHP,x
  beq h1
  dec OHP,x
h1: lda #16
  jsr MLOAD
  lda OVXL,x           \ what he touches now, before he moves
  pha
  lda OVXH,x
  pha
  jsr AHALT
  jsr AMOVE
  pla
  sta OVXH,x
  pla
  sta OVXL,x
  lda OHP,x
  beq dies
  lda #8
  tay
  jsr ASOLID
  bcc stays
dies: lda MSTAT,x
  cmp #99
  beq d2
  lda #99
  sta MSTAT,x
  lda APIC,x
  cmp #AP_MAGMAMAN+2
  beq d2               \ a fly has struck him as he died
  lda AREC             \ his pictures go on counting there
  sta MTIME,x
d2: jsr AHALT
  lda #AP_MAGMAMAN+2
  sta APIC,x
stays: lda MCB
  bne stands
  lda #200             \ no floor under him: magma again
  jsr ASPAWNS
  lda MSTAT,x
  bne ends
  lda MTIME,x
  bne ends
  jsr splits
ends: jsr MREMOVE
  sec
  rts
splits: lda #6         \ on the edge of a floor he becomes two
  jsr MROLLN
  cmp #0
  bne no
  jsr APLACE
  lda OHP,x
  jsr ASPAWNS
  sec
  rts
no: clc
  rts
stands: lda MSTAT,x
  beq idle
  cmp #1
  bne moves
  lda MCL
  ora MCR
  beq w1
  jsr AFLIP
w1: ldy OFACE,x
  lda speeds,y
  sta OVXH,x
  lda #128
  sta OVXL,x
  lda edges,y
  ldy #16
  jsr ASOLID
  bcs w2
  jsr rests
w2: lda #100
  jsr MROLLN
  cmp #0
  bne moves
  jsr rests
  jmp moves
rests: lda #31
  jsr MROLLN
  clc
  adc #20
  sta MTIME,x
  lda #0
  sta MSTAT,x
  sta OVXL,x
  sta OVXH,x
  rts
idle: lda MTIME,x
  beq walks
  dec MTIME,x
  bne moves
walks: jsr MROLL
  asl a
  lda #0
  rol a
  sta OFACE,x
  inc MSTAT,x
  jsr splits
  bcs ends
moves: jsr AMOVE
  jsr AINWALL
  bcc free
  lda #2
  ora OSTATUS,x
  sta OSTATUS,x
  sec
  lda OYL,x
  sbc #2
  sta OYL,x
  sta MYL
  lda OYH,x
  sbc #0
  sta OYH,x
  sta MYH
free: lda MSTAT,x
  cmp #98
  bcs burns
  lda OVXL,x
  ora OVXH,x
  beq p1
  lda #1
p1: clc
  adc #AP_MAGMAMAN
  sta APIC,x
burns: lda #0
  jsr ASCORCH
  jsr AFRAME
  jsr ABOMBS
  lda #0
  jsr ASEAR
  lda APIC,x
  cmp #AP_MAGMAMAN+2
  bne counts
  inc MTIME,x
  lda MTIME,x
  cmp #26
  bcs ends2
  clc
  rts
ends2: jmp ends
counts: ldy AREC
  iny
  tya
  ldy APIC,x
  cmp lengths-AP_MAGMAMAN,y
  bcc c1
  sbc lengths-AP_MAGMAMAN,y
c1: sta AREC
  jsr AJOIN
  clc
  rts
speeds: .byte $FE 1
edges: .byte $FF 16
lengths: .byte 8 12
END-CODE
CODE AFRESH \ not 0: the magma in slot X came out of the lava in this step and has had its turn: area-spurts.fth takes the bit away again
  lda APIC,x
  and #$80
  rts
END-CODE
CODE AFIRES \ the creature in slot X. A = 0: done. In level 16 their turn comes later: AMAGMAS
  lda AREA_NUMBER
  cmp #4
  beq out
  lda OTYPE,x
  cmp #AT_MAGMA
  bne man
  lda APIC,x
  bmi out
  lda $7FD1            \ SPARE: only offer a trail when the last step finished early
  cmp #9
  bcc move
  lda $7F8C            \ LTIME: one opportunity every other step in the Temple
  and #1
  bne move
  lda #$BF             \ oMagma creates oMagmaTrail at its position before moving
  ldy #0
  jsr AFX_AT
move: jsr AMAGMA
  bcc out
  lda #2
  sta MFATE
  bne out
man: jsr AMAGMAMAN
out: lda #0
  rts
END-CODE
CODE AINVIEW \ carry set, OFL bit 0 = 1: slot X is awake, as in MOBS_STEP: view - 20 < x < view + 324, view - 20 < y < view + 244
  lda OFL,x
  and #$FE
  sta OFL,x
  sec
  lda MXL
  sbc LOGICX
  tay
  lda MXH
  sbc LOGICX+1
  sta MT
  tya
  clc
  adc #19
  tay
  lda MT
  adc #0
  beq inx
  cmp #1
  bne no
  cpy #87
  bcs no
inx: sec
  lda MYL
  sbc LOGICY
  tay
  lda MYH
  sbc LOGICY+1
  sta MT
  tya
  clc
  adc #19
  tay
  lda MT
  adc #0
  beq yes
  cmp #1
  bne no
  cpy #7
  bcs no
yes: inc OFL,x
  sec
  rts
no: clc
  rts
END-CODE
CODE AMAGMAS \ level 16: all men, then all magma, but not what comes out of a man in this step. X stays
  txa
  pha
  ldy MCOUNT
  beq finished
  lda MGONE
  bne any
find: ldx MORDER-1,y
  lda OTYPE,x
  cmp #AT_MAGMA
  beq any
  cmp #AT_MAGMAMAN
  beq any
  dey
  bne find
finished: pla
  tax
  rts
any: lda MCOUNT
  pha
  jsr MCOMES
  lda #0
men: sta MRI
  tay
  ldx MORDER,y
  lda OTYPE,x
  cmp #AT_MAGMAMAN
  bne m1
  jsr APLACE
  jsr AINVIEW
  bcc m1
  jsr AMAGMAMAN
m1: ldx MRI
  inx
  pla
  pha
  sta MN0
  txa
  cmp MN0
  bcc men
  pla
  sta MN0
  lda #0
all: sta MRI
  tay
  ldx MORDER,y
  lda OTYPE,x
  cmp #AT_MAGMA
  bne a1
  jsr APLACE
  jsr AINVIEW
  bcc a1
  jsr AFRESH
  bne a1
  jsr AMAGMA
  bcc a1
  txa                  \ a man now: behind all others
  ldy MRI
shift: iny
  cpy MCOUNT
  bcs last
  ldx MORDER,y
  dey
  pha
  txa
  sta MORDER,y
  pla
  iny
  bne shift
last: dey
  sta MORDER,y
  dec MN0
  lda MRI
  jmp a2
a1: lda MRI
  clc
  adc #1
a2: cmp MN0
  bcc all
  jsr MSWEEP
  jsr MGOES
out: pla
  tax
  rts
END-CODE
CODE AFIREHIT \ a blow, as AREA_HIT of area-common.fth, to the man in slot X: he feels bullets only, and a blast makes two of him. X stays
  lda AP0+3
  cmp #6
  beq blast
  cmp #5
  bne out
  lda #2
  ora OSTATUS,x
  sta OSTATUS,x
  sec
  lda OHP,x
  sbc AP0+2
  bcs h
  lda #0
h: sta OHP,x
  lda AP0+4
  sta OVXL,x
  lda AP0+5
  sta OVXH,x
  lda #0
  sta OVYL,x
  lda #$FC
  sta OVYH,x
out: rts
blast: txa
  pha
  jsr MCOMES
  lda #2
  sta MI
two: jsr APLACE
  sec                  \ 12 higher
  lda MYL
  sbc #12
  sta MYL
  bcs a1
  dec MYH
a1: lda #200
  jsr AERUPTS
  php
  lda #3
  jsr MROLLN
  plp
  bcc full
  eor #$FF
  sta OVYH,x
  lda #0
  sta OVYL,x
full: pla
  pha
  tax
  dec MI
  bne two
  jsr MREMOVE
  jsr MSWEEP
  jsr MGOES
  pla
  tax
  rts
END-CODE
DECIMAL
