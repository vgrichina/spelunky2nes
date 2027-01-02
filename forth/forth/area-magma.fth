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
  .fast SCORCH areas-events.fth rts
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
MSX CONSTANT MAGMA_VISIBLE
CODE MAGMA_CLIP \ A is the margin, Y is the bounds entry, visible if carry clear
  sta MT2
  stx MAGMA_VISIBLE
  ldx #0
axis: clc
  lda MXL,x
  adc MT2
  sta MT
  lda MXH,x
  adc #0
  pha
  lda MT
  sec
  sbc LOGICX,x
  sta MT
  pla
  sbc LOGICX+1,x
  pha
  lda MT
  cmp limits,y
  pla
  sbc highs,y
  bcs out
  iny
  inx
  inx
  cpx #4
  bcc axis
  clc
out: ldx MAGMA_VISIBLE
  rts
limits: .byte 73 249 87 7
highs: .byte 1 0 1 1
END-CODE
CODE MAGMA_FAR
  .fast MAGMA-OFFSCREEN r3-areas-magma.fth lda MAGMA_VISIBLE
  lsr a
  rts
END-CODE
CODE MAGMA_SINKS \ after AMOVE: carry set, 4 over its middle is lava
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
dry: clc
  rts
far: sec
  rts
END-CODE
CODE MAGMA_FALLS \ each has its own weight, up to a speed of 6
  .fast MAGMA-GRAVITY rare-areas-magma.fth rts
weight: .byte 26 51 77 102 128 154
END-CODE
CODE MAGMA_BOUNCES \ off a ceiling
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
  rts
END-CODE
CODE MAGMA_STEP \ the rule: forth/stitch/magma.fth
  .fast MAGMA magma.fth rts
END-CODE
CODE AMAGMA \ the magma in slot X. If it goes, then by MREMOVE; as a man it stays in its slot: carry set
  jsr MAGMA_STEP
  lda MT
  lsr a
  rts
END-CODE
CODE MAGMA_SHIFT \ extract high bits of the last roll
  lda MR+1
  sta MT2
  lda MR
next: lsr MT2
  ror a
  dey
  bne next
  sta MT
  rts
END-CODE
CODE MAGMA_VELOCITY
  .fast ERUPT-VELOCITY r3-areas-magma.fth rts
END-CODE
CODE AERUPTS \ A = its lives: magma where MXL .. MYH is. X = its slot, carry clear: no room, X stays. AMINE = X before
  pha
  jsr MAGMA_VELOCITY
  lda #AT_MAGMA
  jsr ATHING
  pla
  bcc no
  sta OHP,x
  .fast ERUPTED areas-events.fth txa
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
iny:
  .fast BOMB-KICK rare-areas-magma.fth jmp next
kick_speed: lda #3
  jsr MROLLN
  clc
  adc #2
  rts
END-CODE
CODE MAN_LOOKS \ what he touches now, before he moves
  lda OVXL,x
  pha
  lda OVXH,x
  pha
  jsr AHALT
  jsr AMOVE
  pla
  sta OVXH,x
  pla
  sta OVXL,x
  rts
END-CODE
CODE MAN_LIFTED \ out of a wall
  .fast LIFT-OUT areas-motion.fth rts
END-CODE
CODE MAN_SPLITS \ carry set: he threw up magma with his own lives
  lda #6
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
END-CODE
CODE MAN_STEP \ the rule: forth/stitch/magmaman.fth
  .fast MAGMA-MAN magmaman.fth rts
END-CODE
CODE AMAGMAMAN \ the magma man in slot X; carry set: he is gone
  jsr MAN_STEP
  lda MT
  lsr a
  rts
END-CODE
CODE AFRESH \ not 0: the magma in slot X came out of the lava in this step and has had its turn: area-spurts.fth takes the bit away again
  lda APIC,x
  and #$80
  rts
END-CODE
7FD1 CONSTANT MAGMA_SPARE
7F8C CONSTANT MAGMA_TRAIL_TIME
CODE AFIRES
  .fast STEP-FIRES r3-areas-magma.fth lda #0
  rts
END-CODE
CODE AINVIEW
  .fast SHOW-MAGMA r3-areas-magma.fth lda MAGMA_VISIBLE
  lsr a
  rts
END-CODE
CODE MAGMA_MOVE_LAST \ MRI is the current index and X is the new man
  stx MT
  ldy MRI
shift: iny
  cpy MCOUNT
  bcs last
  lda MORDER,y
  dey
  sta MORDER,y
  iny
  bne shift
last: dey
  lda MT
  sta MORDER,y
  rts
END-CODE
CODE MAGMA_SCAN
  ldy MCOUNT
find: ldx MORDER-1,y
  lda OTYPE,x
  cmp #AT_MAGMA
  beq found
  cmp #AT_MAGMAMAN
  beq found
  dey
  bne find
  clc
  rts
found: rts
END-CODE
CODE AMAGMAS
  .fast STEP-OLMEC-MAGMA r3-areas-magma.fth rts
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
  .fast SPLIT-BLAST-MAN rare-areas-magma.fth pla
  tax
  rts
erupt_half: lda #200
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
full: rts
END-CODE
DECIMAL
