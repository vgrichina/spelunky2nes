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
  lda #0
  sta AYA,x
  sta AYB,x
  txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
  sec
no: rts
END-CODE
CODE ASEEN \ 2C-2F = its place, rounded; to the even pixel at a half
  lda OXL,x
  sta MAX
  lda OXH,x
  sta MAY
  lda OYH,x
  sta MSGY
  lda AYB,x
  cmp #128
  bcc down
  bne up
  lda OYL,x
  lsr a
up: lda OYL,x
  bcc is
  adc #0               \ carry is set
  bcc is
  inc MSGY
is: sta MSGX
  rts
down: lda OYL,x
  sta MSGX
  rts
END-CODE
CODE APUT \ A, Y = signed: MXL .. MYH = place seen + A, + Y
  sty MT
  ldy #0
  clc
  adc MAX
  sta MXL
  php
  sec
  sbc MAX              \ A again
  bpl p
  dey
p: plp
  tya
  adc MAY
  sta MXH
  ldy #0
  lda MT
  bpl q
  dey
q: clc
  adc MSGX
  sta MYL
  tya
  adc MSGY
  sta MYH
  rts
END-CODE
CODE AFLIES \ y by its speed
  clc
  lda AYB,x
  adc OVYL,x
  sta AYB,x
  ldy #0
  lda OVYH,x
  bpl p
  dey
p: adc OYL,x
  sta OYL,x
  tya
  adc OYH,x
  sta OYH,x
  rts
END-CODE
CODE AHITS \ A, Y = width, height - 1 of a box at MXL, MYL, at most 15: carry set, something solid in it: MCOL, MROW = the cell, or MROW = FF, MCOL = 4 * number of a block
  sta MD
  sty MT2
  stx MSX
  jsr MCELL
  ldy MROW
  clc
  lda MROWLO,y
  adc MCOL
  sta MP
  lda MROWHI,y
  adc #0
  sta MP+1
  lda MXL
  and #15
  clc
  adc MD
  and #16
  sta MC0              \ into a second column
  lda MYL
  and #15
  clc
  adc MT2
  and #16
  sta MC1
  ldy #43
  jsr see
  bcs cell
  lda MC0
  beq c1
  iny
  jsr see
  bcs cell
c1: lda MC1
  beq blocks
  ldy #85
  jsr see
  bcs cell
  lda MC0
  beq blocks
  iny
  jsr see
  bcs cell
blocks: ldy #0
  lda H_BLOCKCOUNT
  beq none
  sta MT
loop: lda H_BLOCKS,y   \ its x - ours: -15 .. width - 1
  sec
  sbc MXL
  tax
  lda H_BLOCKS+1,y
  sbc MXH
  sta MC1
  txa
  clc
  adc #15
  tax
  lda MC1
  adc #0
  bne next
  txa
  sec
  sbc #15
  bcc inx1
  cmp MD
  beq inx1
  bcs next
inx1: lda H_BLOCKS+2,y
  sec
  sbc MYL
  tax
  lda H_BLOCKS+3,y
  sbc MYH
  sta MC1
  txa
  clc
  adc #15
  tax
  lda MC1
  adc #0
  bne next
  txa
  sec
  sbc #15
  bcc is
  cmp MT2
  beq is
  bcs next
is: sty MCOL
  lda #$FF
  sta MROW
  ldx MSX
  sec
  rts
next: iny
  iny
  iny
  iny
  dec MT
  bne loop
none: ldx MSX
  clc
  rts
see: lda (MP),y
  tax
  lda MSOLID,x
  asl a
  rts
cell: cpy #85
  bcc r
  inc MROW
r: tya
  lsr a
  bcs l
  inc MCOL
l: ldx MSX
  sec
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
  lda #3
  jsr ALESS
  lda #0
  sta OVXL,x
  sta OVYL,x
  lda #$FF
  sta OVXH,x
  lda #$FA
  sta OVYH,x
  lda OTYPE,x
  cmp #MT_CAVEMAN
  bne n1
  lda OHP,x
  beq kills
  bpl n1
kills: lda MSTAT,x
  cmp #98
  bcs n1
  lda #99              \ the mines' code does not ask for his lives
  sta MSTAT,x
n1: lda OFL,x
  lsr a
  bcs out
  inc TDIRTY           \ as in AREA_HIT
out: rts
END-CODE
CODE ARAY \ the ray in slot X
  jsr AFLIES
  lda OVYL,x
  clc
  adc #154
  sta OVYL,x
  lda OVYH,x
  adc #0
  sta OVYH,x
  cmp #4
  bcc v
  bne z
  lda OVYL,x
  beq v
z: lda #0
  sta OVYL,x
  sta OVYH,x
v: jsr ASEEN
  lda #$FC
  tay
  jsr APUT
  lda #7
  tay
  jsr AHITS
  bcc open
  ldy MROW
  bmi block
  lda MROWLO,y         \ the cell itself
  clc
  adc MCOL
  sta MP
  lda MROWHI,y
  adc #0
  sta MP+1
  ldy #43
  lda (MP),y
  tay
  lda ABREAKS,y
  beq gone             \ it does not break
  ldy ABREAKN
  cpy #4
  bcs waits
  inc ABREAKN
  lda MCOL
  sta ABREAKC,y
  lda MROW
  sta ABREAKR,y
gone: jmp MREMOVE
waits: rts
block: lda ABREAKB
  bne waits
  ldy MCOL
  iny
  sty ABREAKB
  bne gone
open: stx AREC         \ the first creature that it touches; a damsel only if there is no other
  lda #8
  tay
  jsr ASEARCH
  lda #$FF
  sta ADAMSEL
one: jsr AFINDS
  bcc last
  lda OTYPE,x
  cmp #AT_UFO
  beq one
  cmp #$E3             \ a ghost feels nothing
  beq one
  cmp #MT_CAVEMAN      \ nor one from the ice: ATHAW of area-cold.fth
  beq one
  cmp #MT_DAMSEL
  bne hit
  lda ADAMSEL
  bpl one
  stx ADAMSEL
  bmi one
last: ldx ADAMSEL
  bmi miss
hit: jsr ABEAMED
  ldx AREC
  jmp MREMOVE
miss: ldx AREC
  rts
END-CODE
CODE ABURSTS \ an explosion 8 right of and below MXL, MYL. X stays
  stx AREC
  jsr ABLAST
  ldx AREC
  rts
END-CODE
CODE AWRECK \ the wreck in slot X
  jsr AFLIES
  lda OVYH,x
  cmp #6
  bcs v
  lda OVYL,x
  adc #154
  sta OVYL,x
  bcc v
  inc OVYH,x
v: jsr ASEEN
  lda #0
  ldy #4
  jsr APUT
  lda #14
  ldy #9
  jsr AHITS
  bcs bursts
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
  ldx AREC
bursts: lda #0
  tay
  jsr APUT
  jsr ABURSTS
  jmp MREMOVE
miss: ldx AREC
  rts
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
CODE ADRIFTS \ A = how far, 64 or 32: to and fro; a wall turns it
  sta MD
  lda #0
  sta OVXL,x
  lda AYB,x
  bmi left
  lda #1
  sta OVXH,x
  inc AYA,x
  lda AYA,x
  bmi walls
  cmp MD
  bcc walls
  jsr turn
  lda MDXH             \ he is on that side: from 0 again
  bmi walls
  ora MDXL
  beq walls
  jsr zero
  jmp walls
left: lda #$FF
  sta OVXH,x
  dec AYA,x
  lda AYA,x
  bpl walls
  clc
  adc MD
  beq far
  bpl walls
far: jsr turn
  lda MDXH
  bpl walls
  jsr zero
walls: lda MCL
  beq nol
  lda #13              \ the wall on the other side, seen from one pixel on
  ldy #2
  jsr ASOLID
  ror AREC
  lda #13
  ldy #13
  jsr ASOLID
  ror AREC
  inc OXL,x
  bne x1
  inc OXH,x
x1: inc MXL
  bne x2
  inc MXH
x2: jsr again
  lda AYB,x
  and #$7F
  sta AYB,x
  lda #0
  sec
  sbc MD
  sta AYA,x
  lda AREC
  and #$C0
  bne right
  rts
nol: lda MCR
  beq out
right: lda OXL,x
  bne x3
  dec OXH,x
x3: dec OXL,x
  lda MXL
  bne x4
  dec MXH
x4: dec MXL
  lda AYB,x
  ora #$80
  sta AYB,x
  lda MD
  sta AYA,x
again: lda OSTATUS,x
  ora #2
  sta OSTATUS,x
out: rts
turn: lda AYB,x
  eor #$80
  sta AYB,x
  rts
zero: lda MD
  cmp #32
  bne out
  lda #0
  sta AYA,x
  rts
END-CODE
CODE AUFO \ the UFO in slot X. A = 0: done
  lda #0
  jsr MLOAD
  jsr AMOVE
  jsr ADX
  jsr ADY
  lda OHP,x
  beq dies
  bpl lives
dies: jsr fires        \ who dies still fires
  stx AHERO
  lda #$FF             \ its own wreck does not meet it
  sta OTYPE,x
  lda MXL              \ the wreck is where it was
  sec
  sbc #8
  sta MXL
  bcs m1
  dec MXH
m1: lda MYL
  sec
  sbc #8
  sta MYL
  bcs m2
  dec MYH
m2: lda #AT_WRECK
  ldy #AP_UFOCRASH
  jsr ABORN
  bcc nowreck
  jsr AWRECK
nowreck: ldx AHERO
  inc MFATE
  lda #0
  rts
lives: lda MSTAT,x
  beq seeks
  cmp #2
  beq blasts
  lda #0
  sta OVYL,x
  sta OVYH,x
  lda #64
  jsr ADRIFTS
  jsr ADX              \ it may have moved
  lda MDXL             \ 1 .. 15: over him
  sec
  sbc #1
  cmp #15
  bcs aside
  lda MDXH
  bne aside
  inc MSTAT,x
aside: lda MDYH        \ he is above it, or more than 96 below
  bmi lost
  bne lost
  lda MDYL
  cmp #97
  bcc touch
lost: lda #0
  sta MSTAT,x
  beq touch
blasts: lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  lda #AP_UFO+1
  sta APIC,x
  jsr fires
  jmp touch
seeks: lda ASWIM
  ora H_DEAD
  bne touch
  lda MDYH             \ his y - its y < 48: up
  bmi up
  bne down
  lda MDYL
  cmp #48
  bcs down
up: ldy #$FE
  lda #2
  bne ways
down: ldy #2
  lda #$FE
ways: cmp OVYH,x
  bne same
  inc MSTAT,x
same: tya
  sta OVYH,x
  lda #0
  sta OVYL,x
  lda #32
  jsr ADRIFTS
touch: jsr ATOUCH
  inc AYB,x            \ its pictures
  lda AYB,x
  and #$7F
  ldy APIC,x
  cmp lengths-AP_UFO,y
  bcc out
  lda AYB,x
  and #$80
  sta AYB,x
  cpy #AP_UFO
  beq out
  lda #1
  sta MSTAT,x
  dec APIC,x
out: lda #0
  rts
fires: lda MSTAT,x
  cmp #2
  bne no
  lda AYB,x
  and #$7F
  cmp #32
  bne no
  jmp AFIRES
no: rts
lengths: .byte 16 40
END-CODE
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
CODE AMIDDLE \ MXL .. MYH = its place, rounded, to the even pixel at a half; AYA, AYB = 256ths
  jsr APLACE
  lda AYA,x
  ldy MXL
  jsr more
  bcc qy
  inc MXL
  bne qy
  inc MXH
qy: lda AYB,x
  ldy MYL
  jsr more
  bcc is
  inc MYL
  bne is
  inc MYH
is: rts
more: cmp #128         \ carry set: one more
  bne m
  tya
  lsr a
m: rts
END-CODE
CODE AWAVE \ the boss's wave in slot X: towards the hero, 2 a step; it hurts all others that it meets, and a damsel ends it
  jsr AMIDDLE
  jsr ADX
  jsr ADY
  lda #0
  tay
  jsr AAIM
  jsr ATOWARDS
  asl OVXL,x
  rol OVXH,x
  asl OVYL,x
  rol OVYH,x
  clc
  lda AYA,x
  adc OVXL,x
  sta AYA,x
  ldy #0
  lda OVXH,x
  bpl p
  dey
p: adc OXL,x
  sta OXL,x
  tya
  adc OXH,x
  sta OXH,x
  jsr AFLIES
  jsr AHALT
  jsr AMIDDLE
  lda MTIME,x          \ half its size, 4 steps each
  lsr a
  lsr a
  tay
  lda sizes,y
  sta MT
  sec
  lda MXL
  sbc MT
  sta MXL
  bcs qa
  dec MXH
qa: sec
  lda MYL
  sbc MT
  sta MYL
  bcs qb
  dec MYH
qb: lda MT
  asl a
  tay
  stx AREC
  jsr ASEARCH
  lda #$FF
  sta ADAMSEL
one: jsr AFINDS
  bcc last
  lda OTYPE,x
  cmp #AT_ALIENBOSS
  beq one
  cmp #$E3             \ a ghost feels nothing
  beq one
  cmp #MT_CAVEMAN      \ nor one from the ice: ATHAW of area-cold.fth
  beq one
  cmp #MT_DAMSEL
  bne hit
  stx ADAMSEL
  beq one
hit: tya
  pha
  jsr ABEAMED
  pla
  tay
  jmp one
last: ldx ADAMSEL
  bmi on
  jsr ABEAMED
  ldx AREC
  jmp MREMOVE
on: ldx AREC
  inc MTIME,x
  lda MTIME,x
  cmp #68
  bcc is
  jmp MREMOVE
is: rts
sizes: .byte 1 2 3 5 5 6 6 6 6 6 6 6 6 6 6 6 7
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
n3: cmp #AT_PSYCHICWAVE
  bne n4
  jsr AWAVE
  jmp out
n4: jsr AFALLER
out: lda #0
  rts
END-CODE
DECIMAL
