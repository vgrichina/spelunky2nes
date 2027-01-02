\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-ufo.fth: `ufo`, `laser`, `crash` and `eject` in reference/area-ice.js. Bank 47, behind area-more.fth.
\ UFO: MSTAT 0 seeks his height, 1 flies to and fro over the hero, 2 fires. AYA = way gone, AYB = steps of its pictures, bit 7: to the left
\ Ray and wreck: AYB = 256ths of y. Thrown-out alien: MSTAT 0 rises, 2 on his parachute; AYA 0 left, 1 right, 2 neither; MTIME = steps of his pictures
\ Ray, wreck and thrown-out alien are in the order, but nobody finds them: they have no box in ABOX.
HEX
\ What a ray breaks goes just before the creatures' next turn, all at once: ICE-BREAKS in area-breaks.fth
7F3B CONSTANT ABREAKN  \ cells
7F3C CONSTANT ABREAKC  \ 4 columns
7F40 CONSTANT ABREAKR  \ 4 rows
7F44 CONSTANT ABREAKB  \ 0, or 1 + 4 * number of a push block
7F45 CONSTANT ADAMSEL  \ slot of a damsel in the ray
CODE ABORN \ A = type, Y = its picture: X = a new one, 8 right of and below MXL, MYL, in the order; AMINE = who made it; carry clear: no room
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
  bne others
wave: lda #0
  sta OHP,x
  beq order
others: lda #0
  sta AYA,x
  sta AYB,x
order: txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
  sec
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
CODE ABEAMED \ a ray or wave meets X: 3 lives, and up
  .fast BEAMED beamed.fth rts   \ the rule: forth/stitch/beamed.fth
END-CODE
CODE CELL_IS_BREAKABLE
  ldy MROW
  clc
  lda MROWLO,y
  adc MCOL
  sta MP
  lda MROWHI,y
  adc #0
  sta MP+1
  ldy #43
  lda (MP),y
  tay
  lda ABREAKS,y
  rts
END-CODE
FAST-WORDS areas-ufo.fth
CODE ARAY
  .fast LASER-STEP r3-areas-ufo.fth rts
END-CODE
CODE ABURSTS \ an explosion 8 right of and below MXL, MYL. X stays
  stx AREC
  jsr ABLAST
  ldx AREC
  rts
END-CODE
CODE WRECK_MEETS \ carry set: a creature is in the wreck's way, not a damsel or a ghost. X stays
  stx AREC
  lda #15
  ldy #10
  jsr ASEARCH
one: jsr AFINDS
  bcc miss
  lda OTYPE,x
  cmp #MT_DAMSEL
  beq one
  cmp #$E3
  beq one
  sec
miss: ldx AREC
  rts
END-CODE
CODE AWRECK \ the wreck in slot X
  .fast WRECK wreck.fth rts   \ the rule: forth/stitch/wreck.fth
END-CODE
CODE AFIRES \ a ray from the UFO in slot X, and its first step
  stx AHERO
  lda MYL              \ 16 below its place
  pha
  lda MYH
  pha
  lda MYL
  clc
  adc #8
  sta MYL
  bcc qy
  inc MYH
qy: lda #AT_LASER
  ldy #AP_LASER
  jsr ABORN
  bcc no
  lda MXL
  pha
  lda MXH
  pha
  jsr ARAY
  pla
  sta MXH
  pla
  sta MXL
no: pla
  sta MYH
  pla
  sta MYL
  ldx AHERO
  rts
END-CODE
CODE AWALLED \ carry set: a wall on his right too, seen from one pixel on
  lda #13
  ldy #2
  jsr ASOLID
  ror AREC
  lda #13
  ldy #13
  jsr ASOLID
  ror AREC
  lda AREC
  and #$C0
  cmp #1
  rts
END-CODE
CODE AAWAKE1 \ a wall has moved him: he is no longer where he was
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
  rts
END-CODE
CODE ARIGHT1 \ one pixel to the right
  inc OXL,x
  bne x1
  inc OXH,x
x1: inc MXL
  bne x2
  inc MXH
x2: jmp AAWAKE1
END-CODE
CODE ALEFT1 \ one pixel to the left
  lda OXL,x
  bne x3
  dec OXH,x
x3: dec OXL,x
  lda MXL
  bne x4
  dec MXH
x4: dec MXL
  jmp AAWAKE1
END-CODE
CODE UFO_FIRES \ the ray, in the 32nd step of its second picture, which it has only while it fires
  lda AYB,x
  and #$3F
  cmp #32
  bne no
  lda #47              \ sndLaser
  sta OLDNOISE
  jmp AFIRES
no: rts
END-CODE
CODE UFO_CRASHES \ the wreck instead of it
  .fast UFO-CRASHES areas-ufo.fth rts
END-CODE
CODE UFO_NEAR \ carry set: he is nearer than 160. MDX, MDY = the way to him
  lda MDXL
  ldy MDXH
  jsr size
  bcs no
  sta MAX
  lda MDYL
  ldy MDYH
  jsr size
  bcs no
  sta MAY
  jsr MSQUARE
  cmp #$64
  bcs no
  sec
  rts
no: clc
  rts
size: cpy #0           \ A, Y: its size, carry set: 160 or more
  beq plus
  iny
  bne far
  eor #$FF
  clc
  adc #1
  beq far
plus: cmp #160
  rts
far: sec
  rts
END-CODE
CODE UFO_RULE
  .fast UFO ufo.fth rts   \ the rule: forth/stitch/ufo.fth. It has a shared word behind it, so it must end in rts
END-CODE
CODE AUFO \ the UFO in slot X. A = 0: done. The rule: forth/stitch/ufo.fth
  jsr UFO_RULE
  lda #0
  rts
END-CODE
CODE AMIDDLE \ MXL .. MYH = its place, rounded, to the even pixel at a half; MSTAT, OHP = 256ths
  jsr APLACE
  .fast ROUND-WAVE-POSITION rare-areas-ufo.fth rts
END-CODE
CODE WAVE_SQUARE
  sta $5205      \ MV0, MV1, MCL + (A + 256 * Y) squared; Y = 0 .. 3
  sta $5206
  clc
  lda MV0
  adc $5205
  sta MV0
  lda MV1
  adc $5206
  sta MV1
  bcc s1
  inc MCL
s1: tya
  beq s2
  asl a
  sta $5206
  clc
  lda MV1
  adc $5205
  sta MV1
  lda MCL
  adc $5206
  adc squares,y
  sta MCL
s2: rts
squares: .byte 0 1 4 9
END-CODE
FAST-WORDS rare-areas-ufo.fth
CODE ANEAREST
  .fast WAVE-NEAREST r3-areas-ufo.fth lda MCR
  asl a
  bcc found
  clc
  rts
found: sec
  rts
END-CODE
CODE ATWICE \ twice as fast
  asl OVXL,x
  rol OVXH,x
  asl OVYL,x
  rol OVYH,x
  rts
END-CODE
CODE AHISWAY \ the way of the sceptre's wave in slot X: 5 steps straight on, 6 a step, then to the nearest enemy, 2 a step
  lda MTIME,x
  cmp #5
  bcc on
  stx AREC
  jsr ANEAREST
  bcc none
  lda #0
  tay
  jsr AAIM
  jsr ATOWARDS
  jmp ATWICE
none: lda MTIME,x      \ nobody is there: on as before
  cmp #5
  bne on
  lda OVXH,x
  asl a
  lda #2
  bcc r
  lda #$FE
r: sta OVXH,x
on: rts
END-CODE
CODE WAVE_MOVES
  .fast GLIDE-WAVE r3-areas-ufo.fth rts
END-CODE
CODE WAVE_BOX \ A = number of its size: MXL .. MYH = the corner of its box, MT = half its side
  tay
  lda sizes,y
  sta MT
  .fast WAVE-BOX-ORIGIN rare-areas-ufo.fth rts
sizes: .byte 1 2 3 5 5 6 6 6 6 6 6 6 6 6 6 6 7
END-CODE
MC1 CONSTANT WAVE_HIT_LADY
CODE WAVE_HITS
  .fast WAVE-STRIKES r3-areas-ufo.fth lda WAVE_HIT_LADY
  lsr a
  rts
END-CODE
CODE AWAVE \ the boss's wave in slot X: towards the hero, 2 a step; it hurts all others that it meets, and a damsel ends it. And the sceptre's: AHISWAY
  .fast WAVE wave.fth rts   \ the rule: forth/stitch/wave.fth
END-CODE
CODE ASAUCERS \ the creature in slot X. A = 0: done
  lda OTYPE,x
  cmp #AT_UFO
  bne n1
  jmp AUFO
n1: cmp #AT_LASER
  bne n2
  jsr ARAY
  jmp out
n2: cmp #AT_WRECK
  bne n3
  jsr AWRECK
  jmp out
n3: jsr AWAVE
out: lda #0
  rts
END-CODE
DECIMAL
