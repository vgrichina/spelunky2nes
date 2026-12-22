\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs.fth: the creatures of the mines, step by step the same as reference/creatures.js.
\ It fills a PRG bank of its own at C000 and calls nothing outside; entries at the bank's end, see mobs-call.fth.
\ Tables: compiler/mobs-tables.js, which also explains the masks. Run after the hero's step and WAKE-OBJECTS.
\
\ How a step goes: every creature keeps what is solid in the 4x4 cells around it as 16 bits. It looks at the map
\ again only when its origin enters another cell or the map has changed; all other questions are an AND.
\ Push blocks that lie on the grid are painted into those bits. Near one that does not, a creature takes the slow way,
\ MSLOW, which asks pixel by pixel.
HEX
\ --- zero page: the deep end of the data stack, which no game word reaches. Free again after the step ---
0 CONSTANT MXL         \ place of this creature
1 CONSTANT MXH
2 CONSTANT MYL
3 CONSTANT MYH
4 CONSTANT MFX         \ place in its cell, 0-15, + 16 * box
5 CONSTANT MFY
6 CONSTANT MW0         \ solid cells
7 CONSTANT MW1
8 CONSTANT MB          \ columns that are solid beside the body
9 CONSTANT MV0         \ rows that are solid over and under it
A CONSTANT MV1
B CONSTANT MCL         \ contact left, right, top, bottom: not 0
C CONSTANT MCR
D CONSTANT MCT
E CONSTANT MCB
F CONSTANT MBOX
10 CONSTANT MDXL       \ hero's x - x
11 CONSTANT MDXH
12 CONSTANT MDYL
13 CONSTANT MDYH
14 CONSTANT MD
15 CONSTANT MT
16 CONSTANT MT2
17 CONSTANT MSX
18 CONSTANT MP
1A CONSTANT MCOL
1B CONSTANT MROW
1C CONSTANT MRX        \ random numbers, CONTRACTS.md
1E CONSTANT MRW
20 CONSTANT MR
22 CONSTANT MVX0       \ corner of the wake window
24 CONSTANT MVY0
26 CONSTANT MRI        \ place in MORDER: read, write, end
27 CONSTANT MWI
28 CONSTANT MN0
29 CONSTANT MFATE      \ 0 stays, 1 gone, 2 goes to the end of the order
2A CONSTANT MSLOWLY
2B CONSTANT MSAVE
2C CONSTANT MAX        \ bat: distances and their signs
2D CONSTANT MAY
2E CONSTANT MSGX
2F CONSTANT MSGY
30 CONSTANT MQX        \ slow way: a box in question
32 CONSTANT MQY
34 CONSTANT MQW
35 CONSTANT MQH
36 CONSTANT MC0
37 CONSTANT MC1
38 CONSTANT MR0
39 CONSTANT MR1
3A CONSTANT MI
3B CONSTANT MJ

\ --- between steps: 6830-68FF, the end of the KIND plane, which is free in levels of up to 49 rows ---
6830 CONSTANT MORDER   \ slots of the creatures in the order in which they were made
6870 CONSTANT MBLKCOL  \ per column and per row: which push blocks may be near, block n as bit n & 7
68A0 CONSTANT MBLKROW
68D8 CONSTANT MCOUNT
68D9 CONSTANT MDIRTY   \ set it when a cell or a push block has changed
68DA CONSTANT MRANDOM  \ x and w, 4 bytes: the random numbers of play
68DE CONSTANT MUNAL    \ number of push blocks off the grid
68DF CONSTANT MSPIKES  \ not 0: the hero wears spike shoes

\ --- fields. OFL bit 3: known here. OSTATUS bit 1, set by the engine too: look at the map again ---
OXF CONSTANT MSTAT     \ status as in the reference
OTIMERL CONSTANT MTIME \ counter
OWIDTH CONSTANT MWIN0
OHEIGHT CONSTANT MWIN1 \ OFACE: 1 right, 0 left

E0 CONSTANT MT_SPIDER  \ not among the things of a level

\ --- random numbers ---
CODE MROLL \ A, MR = the 16-bit number; X and Y stay
  lda MRX+1
  lsr a
  lda MRX
  ror a
  eor MRX+1
  sta MRX+1
  ror a
  eor MRX
  sta MRX
  eor MRX+1
  sta MRX+1
  clc
  lda MRW
  adc #$87
  sta MRW
  lda MRW+1
  adc #$64
  sta MRW+1
  clc
  lda MRX
  adc MRW
  sta MR
  lda MRX+1
  adc MRW+1
  sta MR+1
  rts
END-CODE
CODE MROLLN \ A = n: roll, A = 0 .. n-1
  sta $5205
  jsr MROLL
  lda MR
  sta $5206
  lda $5206
  sta MR
  lda MR+1
  sta $5206
  clc
  lda $5205
  adc MR
  lda $5206
  adc #0
  rts
END-CODE

\ --- whole pixels of a speed ---
CODE MFRAC \ Y = fraction, not 0: carry set if this step has the extra pixel
  lda MCLASS,y
  tay
  lda H_TIME
  and MCMASK,y
  bne no
  lda MCODD,y
  bmi yes
  sty MT2
  tay
  lda H_PHASES,y
  bne no
  ldy MT2
  lda MCODD2,y
  bmi yes
  tay
  lda H_PHASES,y
  bne no
yes: sec
  rts
no: clc
  rts
END-CODE
CODE MPIXELS \ A, Y = speed high, low (not 0) -> A = pixels, signed, flags set
  sta MT
  cmp #0
  bmi minus
  jsr MFRAC
  lda MT
  adc #0
  rts
minus: tya
  eor #$FF
  tay
  iny
  jsr MFRAC
  lda MT
  bcs out
  adc #1
out: cmp #0
  rts
END-CODE

\ --- the map ---
CODE MCELL \ MCOL, MROW of the origin
  lda MXH
  asl a
  asl a
  asl a
  asl a
  sta MCOL
  lda MXL
  lsr a
  lsr a
  lsr a
  lsr a
  ora MCOL
  sta MCOL
  lda MYH
  asl a
  asl a
  asl a
  asl a
  sta MROW
  lda MYL
  lsr a
  lsr a
  lsr a
  lsr a
  ora MROW
  sta MROW
  rts
END-CODE
CODE MPAINT \ A = bits of blocks that may be near: those on the grid into MW0, MW1. X is lost
  sta MJ
  ldy #0
loop: cpy H_BLOCKCOUNT
  bcs end
  tya
  and #7
  tax
  lda MBIT,x
  and MJ
  beq next
  tya
  asl a
  asl a
  tax
  lda H_BLOCKS,x
  ora H_BLOCKS+2,x
  and #15
  bne next
  lda H_BLOCKS+1,x
  asl a
  asl a
  asl a
  asl a
  sta MT
  lda H_BLOCKS,x
  lsr a
  lsr a
  lsr a
  lsr a
  ora MT
  clc
  adc #1
  sec
  sbc MCOL
  cmp #4
  bcs next
  sta MT
  lda H_BLOCKS+3,x
  asl a
  asl a
  asl a
  asl a
  sta MT2
  lda H_BLOCKS+2,x
  lsr a
  lsr a
  lsr a
  lsr a
  ora MT2
  clc
  adc #1
  sec
  sbc MROW
  cmp #4
  bcs next
  lsr a
  sta MT2              \ 0: MW0, 1: MW1
  lda #7
  bcc high
  lda #3
high: sec
  sbc MT
  tax
  lda MBIT,x
  ldx MT2
  ora MW0,x
  sta MW0,x
next: iny
  bne loop
end: rts
END-CODE
CODE MLOOK \ read the 16 cells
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
  ldy #0
  lda (MP),y
  tax
  lda MS7,x
  sta MW0
  iny
  lda (MP),y
  tax
  lda MS6,x
  ora MW0
  sta MW0
  iny
  lda (MP),y
  tax
  lda MS5,x
  ora MW0
  sta MW0
  iny
  lda (MP),y
  tax
  lda MS4,x
  ora MW0
  sta MW0
  ldy #42
  lda (MP),y
  tax
  lda MS3,x
  ora MW0
  sta MW0
  iny
  lda (MP),y
  tax
  lda MS2,x
  ora MW0
  sta MW0
  iny
  lda (MP),y
  tax
  lda MS1,x
  ora MW0
  sta MW0
  iny
  lda (MP),y
  tax
  lda MS0,x
  ora MW0
  sta MW0
  ldy #84
  lda (MP),y
  tax
  lda MS7,x
  sta MW1
  iny
  lda (MP),y
  tax
  lda MS6,x
  ora MW1
  sta MW1
  iny
  lda (MP),y
  tax
  lda MS5,x
  ora MW1
  sta MW1
  iny
  lda (MP),y
  tax
  lda MS4,x
  ora MW1
  sta MW1
  ldy #126
  lda (MP),y
  tax
  lda MS3,x
  ora MW1
  sta MW1
  iny
  lda (MP),y
  tax
  lda MS2,x
  ora MW1
  sta MW1
  iny
  lda (MP),y
  tax
  lda MS1,x
  ora MW1
  sta MW1
  iny
  lda (MP),y
  tax
  lda MS0,x
  ora MW1
  sta MW1
  ldy MCOL
  lda MBLKCOL,y
  ldy MROW
  and MBLKROW,y
  beq noblock
  jsr MPAINT
noblock: ldx MSX
  lda MW0
  sta MWIN0,x
  lda MW1
  sta MWIN1,x
  lda OSTATUS,x
  and #$FD
  sta OSTATUS,x
  rts
END-CODE
CODE MLOAD \ A = 16 * box: MFX, MFY, the solid cells, and whether the slow way is needed
  sta MBOX
  lda MXL
  and #15
  ora MBOX
  sta MFX
  lda MYL
  and #15
  ora MBOX
  sta MFY
  lda MUNAL
  bne crooked
known: lda OSTATUS,x
  and #2
  bne look
  lda MWIN0,x
  sta MW0
  lda MWIN1,x
  sta MW1
  rts
crooked: jsr MCELL
  ldy MCOL
  lda MBLKCOL,y
  ldy MROW
  and MBLKROW,y
  sta MSLOWLY
  beq known
look: jmp MLOOK
END-CODE

\ --- the slow way: any box, against cells and blocks in any place ---
CODE MASK? \ MQX, MQY, MQW, MQH (1-16): carry set if something solid is in it. X stays
  stx MSX
  lda MQX+1
  asl a
  asl a
  asl a
  asl a
  sta MC0
  lda MQX
  lsr a
  lsr a
  lsr a
  lsr a
  ora MC0
  sta MC0
  lda MQX
  and #15
  clc
  adc MQW
  sec
  sbc #1
  lsr a
  lsr a
  lsr a
  lsr a
  clc
  adc MC0
  sta MC1
  lda MQY+1
  asl a
  asl a
  asl a
  asl a
  sta MR0
  lda MQY
  lsr a
  lsr a
  lsr a
  lsr a
  ora MR0
  sta MR0
  lda MQY
  and #15
  clc
  adc MQH
  sec
  sbc #1
  lsr a
  lsr a
  lsr a
  lsr a
  clc
  adc MR0
  sta MR1
row: ldy MR0
  lda MROWLO,y         \ row - 1, column - 1: 43 before the cell
  sta MP
  lda MROWHI,y
  sta MP+1
  lda MC0
  clc
  adc #43
  sta MI
cell: ldy MI
  lda (MP),y
  tax
  lda MS0,x
  bne yes
  inc MI
  lda MI
  sec
  sbc #44
  cmp MC1
  bcc cell
  inc MR0
  lda MR1
  cmp MR0
  bcs row
  ldy #0
block: cpy H_BLOCKCOUNT
  bcs no
  tya
  asl a
  asl a
  tax
  sec                  \ x + width - 1 - block's x, 0 .. width + 14
  lda MQX
  sbc H_BLOCKS,x
  sta MT
  lda MQX+1
  sbc H_BLOCKS+1,x
  sta MT2
  clc
  lda MT
  adc MQW
  sta MT
  lda MT2
  adc #0
  bne next
  lda MT
  beq next
  sec
  sbc #16
  bcc across
  cmp MQW
  bcs next
across: sec
  lda MQY
  sbc H_BLOCKS+2,x
  sta MT
  lda MQY+1
  sbc H_BLOCKS+3,x
  sta MT2
  clc
  lda MT
  adc MQH
  sta MT
  lda MT2
  adc #0
  bne next
  lda MT
  beq next
  sec
  sbc #16
  bcc yes
  cmp MQH
  bcc yes
next: iny
  bne block
no: ldx MSX
  clc
  rts
yes: ldx MSX
  sec
  rts
END-CODE
CODE MQPLACE \ MQX, MQY = place + A, + Y, signed
  pha
  tya
  clc
  adc MYL
  sta MQY
  tya
  bmi up
  lda #0
  beq high
up: lda #$FF
high: adc MYH
  sta MQY+1
  pla
  tay
  clc
  adc MXL
  sta MQX
  tya
  bmi left
  lda #0
  beq wide
left: lda #$FF
wide: adc MXH
  sta MQX+1
  rts
END-CODE
CODE MPOINT \ A, Y = offsets of a pixel from the origin: carry set if solid
  jsr MQPLACE
  lda #1
  sta MQW
  sta MQH
  jmp MASK?
END-CODE
CODE MSIDE \ A = pixels right of the body's left edge, -1 or its width: carry set if the line there is solid
  pha
  lda MBOX
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda MBH,y
  sta MQH
  lda #1
  sta MQW
  pla
  clc
  adc MBX,y
  pha
  lda MBY,y
  tay
  pla
  jsr MQPLACE
  jmp MASK?
END-CODE
CODE MLEVEL \ the same for a line above or below: A = -1 or the height
  pha
  lda MBOX
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda MBW,y
  sta MQW
  lda #1
  sta MQH
  pla
  clc
  adc MBY,y
  pha
  lda MBX,y
  sta MT
  pla
  tay
  lda MT
  jsr MQPLACE
  jmp MASK?
END-CODE
CODE MWIDE \ A = width of the body
  lda MBOX
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda MBW,y
  rts
END-CODE
CODE MHIGH
  lda MBOX
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda MBH,y
  rts
END-CODE
CODE MSLOW \ move and contacts, as MMOVE
  ldy OVXL,x
  lda OVXH,x
  cpy #0
  beq wholex
  jsr MPIXELS
wholex: sta MD
xloop: lda MD
  beq ystart
  bmi left
  jsr MWIDE
  jsr MSIDE
  bcs ystart
  dec MD
  inc MXL
  bne xloop
  inc MXH
  jmp xloop
left: lda #$FF
  jsr MSIDE
  bcs ystart
  inc MD
  lda MXL
  bne lowx
  dec MXH
lowx: dec MXL
  jmp xloop
ystart: ldy OVYL,x
  lda OVYH,x
  cpy #0
  beq wholey
  jsr MPIXELS
wholey: sta MD
yloop: lda MD
  beq contacts
  bmi up
  jsr MHIGH
  jsr MLEVEL
  bcs contacts
  dec MD
  inc MYL
  bne yloop
  inc MYH
  jmp yloop
up: lda #$FF
  jsr MLEVEL
  bcs contacts
  inc MD
  lda MYL
  bne lowy
  dec MYH
lowy: dec MYL
  jmp yloop
contacts: lda MXL
  sta OXL,x
  and #15
  ora MBOX
  sta MFX
  lda MXH
  sta OXH,x
  lda MYL
  sta OYL,x
  and #15
  ora MBOX
  sta MFY
  lda MYH
  sta OYH,x
  jsr MLOOK
  lda OSTATUS,x        \ what is painted into MW0, MW1 later holds for this step only
  ora #2
  sta OSTATUS,x
  lda #$FF
  jsr MSIDE
  lda #0
  rol a
  sta MCL
  jsr MWIDE
  jsr MSIDE
  lda #0
  rol a
  sta MCR
  lda #$FF
  jsr MLEVEL
  lda #0
  rol a
  sta MCT
  jsr MHIGH
  jsr MLEVEL
  lda #0
  rol a
  sta MCB
  rts
END-CODE

\ --- move: x, then y, up to the next wall; then the four contacts. As motion() without the gravity ---
CODE MBESIDE \ MB from the rows of the body
  ldy MFY
  lda MW0
  and MRB0,y
  sta MB
  lda MW1
  and MRB1,y
  ora MB
  sta MB
  rts
END-CODE
CODE MMOVE
  lda MSLOWLY
  beq quick
  jmp MSLOW
quick: ldy MFY
  lda MW0
  and MRB0,y
  sta MB
  lda MW1
  and MRB1,y
  ora MB
  sta MB
  ldy OVXL,x
  bne partx
  lda OVXH,x
  beq xdone
  bne gox
partx: lda OVXH,x
  jsr MPIXELS
  beq xdone
gox: ldy MFX
  cmp #0
  bmi left
  sta MD
  lda MB
  and MRM,y
  bne xdone
  lda MDR,y
  cmp MD
  bcs right
  lda MB
  and MRN,y
  beq right
  lda MDR,y
  sta MD
right: lda MXL
  clc
  adc MD
  sta MXL
  sta OXL,x
  bcc r1
  inc MXH
  inc OXH,x
r1: and #15
  ora MBOX
  sta MFX
  cpy MFX
  bcs crossx
  bcc xdone
left: eor #$FF
  clc
  adc #1
  sta MD
  lda MB
  and MLM,y
  bne xdone
  lda MDL,y
  cmp MD
  bcs left2
  lda MB
  and MLN,y
  beq left2
  lda MDL,y
  sta MD
left2: lda MXL
  sec
  sbc MD
  sta MXL
  sta OXL,x
  bcs l1
  dec MXH
  dec OXH,x
l1: and #15
  ora MBOX
  sta MFX
  cpy MFX
  bcs xdone
crossx: jsr MLOOK
  jsr MBESIDE
xdone: ldy MFX
  lda MW0
  and MCM,y
  sta MV0
  lda MW1
  and MCM,y
  sta MV1
  ldy OVYL,x
  bne party
  lda OVYH,x
  beq near
  bne goy
near: jmp ydone
party: lda OVYH,x
  jsr MPIXELS
  beq near
goy: ldy MFY
  cmp #0
  bmi up
  sta MD
  lda MV0
  and MRD0,y
  bne near
  lda MV1
  and MRD1,y
  bne near
  lda MDD,y
  cmp MD
  bcs down
  lda MV1
  and MRE,y
  beq down
  lda MDD,y
  sta MD
down: lda MYL
  clc
  adc MD
  sta MYL
  sta OYL,x
  bcc d1
  inc MYH
  inc OYH,x
d1: and #15
  ora MBOX
  sta MFY
  cpy MFY
  bcs crossy
  bcc moved
up: eor #$FF
  clc
  adc #1
  sta MD
  lda MV0
  and MRU0,y
  bne ydone
  lda MV1
  and MRU1,y
  bne ydone
  lda MDU,y
  cmp MD
  bcs up2
  lda MV0
  and MRV,y
  beq up2
  lda MDU,y
  sta MD
up2: lda MYL
  sec
  sbc MD
  sta MYL
  sta OYL,x
  bcs u1
  dec MYH
  dec OYH,x
u1: and #15
  ora MBOX
  sta MFY
  cpy MFY
  bcs moved
crossy: jsr MLOOK
  ldy MFX
  lda MW0
  and MCM,y
  sta MV0
  lda MW1
  and MCM,y
  sta MV1
moved: jsr MBESIDE
ydone: ldy MFX
  lda MB
  and MLM,y
  sta MCL
  lda MB
  and MRM,y
  sta MCR
  ldy MFY
  lda MV0
  and MRU0,y
  sta MCT
  lda MV1
  and MRU1,y
  ora MCT
  sta MCT
  lda MV0
  and MRD0,y
  sta MCB
  lda MV1
  and MRD1,y
  ora MCB
  sta MCB
  rts
END-CODE
CODE MFALL \ A = gravity, 8.8; at most 10 pixels a step
  clc
  adc OVYL,x
  sta OVYL,x
  lda OVYH,x
  adc #0
  bmi ok
  cmp #10
  bcc ok
  lda #0
  sta OVYL,x
  lda #10
ok: sta OVYH,x
  rts
END-CODE
CODE MCENTRE \ carry set: crushed at (x+8, y+8), or on something deadly at (x+8, y+16) faster than 2 pixels
  lda MSLOWLY
  bne slow
  lda MFX
  and #8
  beq c0
  lda #$22
  bne c1
c0: lda #$44
c1: sta MT
  lda MFY
  and #8
  bne low
  lda MW0
  and #$0F
  and MT
  bne dead
  beq speed
low: lda MW1
  and #$F0
  and MT
  bne dead
speed: lda OVYH,x
  bmi alive
  cmp #2
  bcc alive
  bne deadly
  lda OVYL,x
  beq alive
deadly: stx MSX
  jsr MCELL
  lda MFX              \ cell of (x+8, y+16)
  and #8
  beq d0
  inc MCOL
d0: ldy MROW
  lda MROWLO,y
  sta MP
  lda MROWHI,y
  sta MP+1
  lda MCOL
  clc
  adc #85
  tay
  lda (MP),y
  tax
  lda MLETHAL,x
  ldx MSX
  cmp #1               \ carry set unless 0
  rts
alive: clc
  rts
dead: sec
  rts
slow: lda #8
  ldy #8
  jsr MPOINT
  bcc speed
  rts
END-CODE

\ --- the hero ---
CODE MDIST \ hero's place minus ours
  sec
  lda H_X
  sbc MXL
  sta MDXL
  lda H_X+1
  sbc MXH
  sta MDXH
  sec
  lda H_Y
  sbc MYL
  sta MDYL
  lda H_Y+1
  sbc MYH
  sta MDYH
  rts
END-CODE
CODE MFIFTH \ MQX = round(MQX / 5), as hero.js mul(v, 0.2) for v >= 0
  lda MQX
  clc
  adc #2
  sta MQX
  bcc go
  inc MQX+1
go: ldy #16
  lda #0
loop: asl MQX
  rol MQX+1
  rol a
  cmp #5
  bcc less
  sbc #5
  inc MQX
less: dey
  bne loop
  rts
END-CODE
CODE MSTOMP \ the hero lands on it: he bounces, MT = damage
  lda H_VY
  sta MQX
  lda H_VY+1
  sta MQX+1
  sta MI
  bpl down
  sec
  lda #0
  sbc MQX
  sta MQX
  lda #0
  sbc MQX+1
  sta MQX+1
down: jsr MFIFTH
  bit MI
  bmi rising
  sec                  \ vy = -6 - vy / 5
  lda #0
  sbc MQX
  sta H_VY
  lda #$FA
  sbc MQX+1
  sta H_VY+1
  jmp damage
rising: lda MQX
  sta H_VY
  lda MQX+1
  clc
  adc #$FA
  sta H_VY+1
damage: lda H_FALL     \ 1 + fall / 16
  lsr a
  lsr a
  lsr a
  lsr a
  sta MT
  lda H_FALL+1
  asl a
  asl a
  asl a
  asl a
  ora MT
  sta MT
  inc MT
  lda MSPIKES
  beq plain
  lda MT
  asl a
  adc MT
  sta MT
plain: lda #0
  sta H_FALL
  sta H_FALL+1
  rts
END-CODE
CODE MHURT \ the hero loses one life and is thrown 6 to the side; MDXH bit 7: he is left of the origin
  lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne out
  lda H_HP
  sec
  sbc #1
  sta H_HP
  bcs hp
  dec H_HP+1
hp: lda #0
  sta H_VX
  sta H_VY
  sta H_VY+1
  sta H_STIMER
  sta H_STIMER+1
  sta H_STUN
  sta H_STUN+1
  sta H_INVINCIBLE+1
  lda #30
  sta H_INVINCIBLE
  lda #6
  bit MDXH
  bpl vx
  lda #$FA
vx: sta H_VX+1
  lda H_HP+1
  bmi dead
  ora H_HP
  bne out
dead: lda #1
  sta H_DEAD
out: rts
END-CODE
CODE MTOUCH \ touch() for snake, bat and spiders; needs MDIST
  lda MDXL             \ first roughly: both within 32
  clc
  adc #32
  tay
  lda MDXH
  adc #0
  bne far
  cpy #64
  bcs far
  lda MDYL
  adc #32
  tay
  lda MDYH
  adc #0
  bne far
  cpy #64
  bcs far
  lda H_DEAD
  bne far
  lda MBOX
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda MTH,y
  clc
  adc H_TOP
  sta MT
  lda MDYL
  clc
  adc MTY,y
  cmp MT
  bcs far
  lda H_HALF
  asl a
  adc MTW,y
  sta MT
  lda MDXL
  clc
  adc H_HALF
  sec
  sbc MTX,y
  cmp MT
  bcs far
  lda MDXL             \ at most 12 from the middle
  clc
  adc #4
  cmp #25
  bcs far
  lda H_STATE
  cmp #15
  beq air
  cmp #16
  bne side
air: lda MDYL
  bmi stomp
  cmp #8
  bcs side
stomp: jsr MSTOMP
  lda OHP,x
  sec
  sbc MT
  sta OHP,x
  beq kill
  bcs far
kill: lda #1
  sta MFATE
far: rts
side: jmp MHURT
END-CODE

\ --- snake ---
CODE MFEET \ slow way: the pixels at (-1, 0), (16, 0), (-1, 16), (16, 16) into their cells
  ldy #$44
  lda MFX
  and #15
  bne l
  ldy #$88
l: sty MJ
  lda #$FF
  ldy #0
  jsr MPOINT
  bcc a1
  lda MJ
  and #$0F
  ora MW0
  sta MW0
a1: lda #16
  ldy #0
  jsr MPOINT
  bcc a2
  lda MW0
  ora #$02
  sta MW0
a2: lda #$FF
  ldy #16
  jsr MPOINT
  bcc a3
  lda MJ
  and #$F0
  ora MW1
  sta MW1
a3: lda #16
  ldy #16
  jsr MPOINT
  bcc a4
  lda MW1
  ora #$20
  sta MW1
a4: rts
END-CODE
CODE MSNAKE
  lda #0
  jsr MLOAD
  jsr MMOVE
  lda #154             \ 0.6
  jsr MFALL
  jsr MCENTRE
  bcc alive
  inc MFATE
  rts
alive: lda MSLOWLY
  beq quick
  jsr MFEET
quick: lda MCB
  beq fly
  lda #0
  sta OVYL,x
  sta OVYH,x
fly: lda MSTAT,x
  bne walk
  lda MTIME,x
  beq start
  dec MTIME,x
  jmp touch
start: inc MSTAT,x
  jsr MROLL
  asl a
  lda #0
  rol a
  sta OFACE,x
  jmp touch
walk: lda MCL
  ora MCR
  beq edge
  lda OFACE,x
  eor #1
  sta OFACE,x
edge: ldy #$44         \ mask of the column at x-1
  lda MFX              \ box 0, so this is the place in the cell
  bne l
  ldy #$88
l: sty MT
  tya
  and MW1
  and #$F0
  sta MT2              \ floor on the left
  lda OFACE,x
  beq toleft
  lda MW1
  and #$20
  bne turned
  sta OFACE,x
  beq turned
toleft: lda MT2
  bne turned
  lda #1
  sta OFACE,x
turned: lda MT2        \ stands between two edges or walls: stop
  beq leftshut
  lda MW0
  and MT
  and #$0F
  beq go
leftshut: lda MW1
  and #$20
  beq stop
  lda MW0
  and #$02
  bne stop
go: lda OFACE,x        \ 1 or -1
  asl a
  sec
  sbc #1
  sta OVXH,x
  lda #0
  sta OVXL,x
  beq chance
stop: lda #0
  sta OVXL,x
  sta OVXH,x
chance: jsr MROLL      \ roll(100) = 0 below 656
  cmp #2
  bcc rest
  bne touch
  lda MR
  cmp #$90
  bcs touch
rest: lda #31
  jsr MROLLN
  clc
  adc #20
  sta MTIME,x
  lda #0
  sta MSTAT,x
  sta OVXL,x
  sta OVXH,x
touch: jsr MDIST
  jmp MTOUCH
END-CODE

\ --- bat ---
CODE MCEILING \ not 0: solid at (x+8, y-1)
  lda MSLOWLY
  bne slow
  ldy #$44
  lda MFX
  and #8
  beq c
  ldy #$22
c: sty MT
  lda MFY
  and #15
  beq above
  lda #$0F
  bne row
above: lda #$F0
row: and MT
  and MW0
  rts
slow: lda #8
  ldy #$FF
  jsr MPOINT
  lda #0
  rol a
  rts
END-CODE
CODE MAIM8 \ MAX, MAY = distances from our middle, MSGX, MSGY their signs; carry set if one is over 159
  lda MDXL
  sec
  sbc #8
  tay
  lda MDXH
  sbc #0
  sta MSGX
  beq xplus
  cmp #$FF
  bne far
  tya
  beq far
  eor #$FF
  tay
  iny
xplus: sty MAX
  cpy #160
  bcs far
  lda MDYL
  sec
  sbc #8
  tay
  lda MDYH
  sbc #0
  sta MSGY
  beq yplus
  cmp #$FF
  bne far
  tya
  beq far
  eor #$FF
  tay
  iny
yplus: sty MAY
  cpy #160
  rts
far: sec
  rts
END-CODE
CODE MSQUARE \ A = high byte, MT = low byte of MAX * MAX + MAY * MAY; needs both below 160
  lda MAX
  sta $5205
  sta $5206
  lda $5205
  sta MT
  lda $5206
  sta MT2
  lda MAY
  sta $5205
  sta $5206
  clc
  lda $5205
  adc MT
  sta MT
  lda $5206
  adc MT2
  rts
END-CODE
CODE MDIRECTION \ speed 1 towards MAX, MAY; not both 0
  ldy MAX
  lda MAY
  cmp MAX
  bcc flat             \ y smaller
  beq equal
  ldy MAY              \ x smaller
  lda MAX
flat: sta MD           \ smaller; Y = larger
  sta $5205
  lda MAL,y
  sta $5206
  lda $5206
  sta MT
  lda MAH,y
  sta $5206
  lda $5205
  clc
  adc MT
  sty MT
  tay
  lda MOCT,y
  tay
  beq found
  lda MAT,y            \ one too high?
  sta $5205
  lda MT
  sta $5206
  lda MD
  cmp $5206
  bcc lower
  bne found
  lda $5205
  beq found
lower: dey
  jmp found
equal: ldy #16
found: lda MAY         \ steep: x gets the sine
  cmp MAX
  beq shallow
  bcs steep
shallow: lda MUXL,y
  sta OVXL,x
  lda MUXH,y
  sta OVXH,x
  lda MUYL,y
  sta OVYL,x
  lda MUYH,y
  sta OVYH,x
  jmp signs
steep: lda MUYL,y
  sta OVXL,x
  lda MUYH,y
  sta OVXH,x
  lda MUXL,y
  sta OVYL,x
  lda MUXH,y
  sta OVYH,x
signs: bit MSGX
  bpl signy
  sec
  lda #0
  sbc OVXL,x
  sta OVXL,x
  lda #0
  sbc OVXH,x
  sta OVXH,x
signy: bit MSGY
  bpl out
  sec
  lda #0
  sbc OVYL,x
  sta OVYL,x
  lda #0
  sbc OVYH,x
  sta OVYH,x
out: rts
END-CODE
CODE MBAT
  lda #$10
  jsr MLOAD
  lda MSTAT,x
  bne flying
  jsr MCENTRE          \ hangs, speed 0
  bcs dies
  jsr MDIST
  lda H_DEAD
  bne hangs
  jsr MCEILING
  beq wakes
  lda MDYH             \ hero lower than y + 16
  bne hangs
  lda MDYL
  cmp #17
  bcc hangs
  jsr MAIM8
  bcs hangs
  jsr MSQUARE          \ nearer than 90
  cmp #$1F
  bcc wakes
  bne hangs
  lda MT
  cmp #$A4
  bcs hangs
wakes: inc MSTAT,x
hangs: jmp MTOUCH
dies: inc MFATE
  rts
flying: jsr MMOVE
  jsr MCENTRE
  bcs dies
  jsr MDIST
  lda H_DEAD
  bne home
  jsr MAIM8
  bcs home
  jsr MSQUARE          \ nearer than 160
  cmp #$64
  bcs home
  lda MAX
  ora MAY
  bne aim
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  jmp walls
aim: jsr MDIRECTION
walls: lda MSGX        \ a wall in the way: along it
  bmi wl
  lda MAX
  beq ceil
  lda MCR
  jmp w
wl: lda MCL
w: beq ceil
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  lda #1
  bit MSGY
  bpl w2
  lda #$FF
w2: sta OVYH,x
ceil: lda MSGY
  bmi cu
  lda MAY
  beq face
  lda MCB
  jmp c
cu: lda MCT
c: beq face
  lda MDXH             \ and the hero more than 8 from x
  beq dp
  lda MDXL
  cmp #$F8
  bcs face
  bcc cg
dp: lda MDXL
  cmp #9
  bcc face
cg: lda #0
  sta OVYL,x
  sta OVYH,x
  sta OVXL,x
  lda #1
  bit MSGX
  bpl c2
  lda #$FF
c2: sta OVXH,x
face: lda MSGX
  asl a
  lda #1
  bcc f
  lda #0
f: sta OFACE,x
  jmp MTOUCH
home: lda #0           \ up, and hang there
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  jsr MCEILING
  beq rise
  lda #0
  sta MSTAT,x
  sta OVYH,x
  jmp MTOUCH
rise: lda #$FF
  sta OVYH,x
  jmp MTOUCH
END-CODE

\ --- spider ---
CODE MHANG \ hangs until the hero is under it. Then the same slot becomes a spider, made last
  lda #$20
  jsr MLOAD
  lda MSLOWLY
  beq quick
  lda #8
  ldy #4
  jsr MPOINT
  bcs dies
  lda #0
  ldy #$F0
  jsr MPOINT
  bcc drops
  bcs hero
quick: ldy #$44        \ inside something at (x+8, y+4)
  lda MFX
  and #8
  beq c
  ldy #$22
c: sty MT
  lda MFY
  and #15
  cmp #12
  bcs low
  lda MW0
  and #$0F
  jmp in
low: lda MW1
  and #$F0
in: and MT
  bne dies
  lda MW0              \ the cell above
  and #$40
  beq drops
hero: jsr MDIST
  lda MDXH             \ x + 1 .. x + 15
  bne stays
  ldy MDXL
  beq stays
  cpy #16
  bcs stays
  lda MDYH             \ under it, and the gap to his top less than 90
  bne stays
  lda MDYL
  beq stays
  sec
  sbc H_TOP
  bcc drops
  cmp #101
  bcs stays
drops: lda #MT_SPIDER
  sta OTYPE,x
  lda #$0A
  sta OFL,x
  lda #$FF
  sta OSOURCE,x
  lda #1
  sta OFACE,x
  lda #0
  sta MSTAT,x
  sta MTIME,x
  lda #2
  sta MFATE
  rts
dies: inc MFATE
  rts
stays: lda #$30        \ its own box, only for the touch
  sta MBOX
  jmp MTOUCH
END-CODE
CODE MHOP \ towards the hero, 2.5 wide; up 2 to 5
  lda MDXH             \ left of x + 8?
  bmi left
  bne right
  lda MDXL
  cmp #8
  bcs right
left: lda #0
  sta OFACE,x
  lda #$80
  sta OVXL,x
  lda #$FD
  sta OVXH,x
  bne up
right: lda #1
  sta OFACE,x
  lda #$80
  sta OVXL,x
  lda #2
  sta OVXH,x
up: jsr MROLL          \ roll(4): the top two bits
  asl a
  rol a
  rol a
  and #3
  eor #$FF             \ -(2 + n) = ~n - 1
  sec
  sbc #1
  sta OVYH,x
  lda #0
  sta OVYL,x
  rts
END-CODE
CODE MFAR? \ carry set: 90 or more between the two boxes
  lda #0
  sta MAX
  sta MAY
  lda MDXH             \ gap in x: d - half - 14 or 2 - d - half
  bmi xm
  bne far
  lda MDXL
  sec
  sbc #14
  bcc rows
  sbc H_HALF
  bcc rows
  sta MAX
  jmp rows
xm: cmp #$FF
  bne far
  lda #2
  sec
  sbc MDXL             \ 2 - d, d = -1 .. -256
  bcs far
  sec
  sbc H_HALF
  bcc rows
  sta MAX
rows: lda MDYH            \ gap in y: d - top - 15 or -d - 2
  bmi ym
  bne far
  lda MDYL
  sec
  sbc #15
  bcc sum
  sbc H_TOP
  bcc sum
  sta MAY
  jmp sum
ym: cmp #$FF
  bne far
  lda #0
  sec
  sbc MDYL
  beq far
  sec
  sbc #2
  bcc sum
  sta MAY
sum: lda MAX
  cmp #90
  bcs out
  lda MAY
  cmp #90
  bcs out
  jsr MSQUARE
  cmp #$1F
  bcc out
  bne far
  lda MT
  cmp #$A4
out: rts
far: sec
  rts
END-CODE
CODE MSPIDER
  lda #$20
  jsr MLOAD
  jsr MMOVE
  lda #51              \ 0.2
  jsr MFALL
  jsr MCENTRE
  bcc alive
  inc MFATE
  rts
alive: lda MCR
  beq nr
  lda #0
  sta OVXL,x
  lda #1
  sta OVXH,x
nr: lda MCL
  beq nl
  lda #0
  sta OVXL,x
  lda #$FF
  sta OVXH,x
nl: jsr MDIST
  lda MSTAT,x
  beq idle
  cmp #2
  beq recover
  jsr MFAR?            \ bouncing
  bcc hunts
  lda #0
  sta MSTAT,x
  beq top
hunts: lda MCB
  beq top
  jsr MHOP
  jsr MROLL
  cmp #$40
  bcs top
  lda #0
  sta MSTAT,x
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  beq top
idle: jsr MROLL        \ 5 + roll(16)
  lsr a
  lsr a
  lsr a
  lsr a
  clc
  adc #5
  sta MTIME,x
  lda #2
  sta MSTAT,x
  bne top
recover: lda MCB
  beq count
  lda #0
  sta OVXL,x
  sta OVXH,x
count: dec MTIME,x
  bne top
  lda #1
  sta MSTAT,x
  lda MCB
  beq top
  jsr MHOP
top: lda MCT
  beq touch
  lda #0
  sta OVYL,x
  lda #1
  sta OVYH,x
touch: jmp MTOUCH
END-CODE

\ --- all of them ---
CODE MADOPT \ X = slot of a new thing of the kind creature: first values, and its place in the order
  lda OFL,x
  ora #8
  sta OFL,x
  lda OTYPE,x
  cmp #MT_SNAKE
  beq snake
  cmp #MT_BAT
  beq known
  cmp #MT_HANG
  beq known
  rts                  \ not made yet
snake: lda #$80
  sta OVXL,x
  lda #2
  sta OVXH,x
known: lda #1
  sta OHP,x
  sta OFACE,x
  stx MSX
  lda OSOURCE,x
  sta MT
  ldy MCOUNT
loop: tya
  beq put
  ldx MORDER-1,y
  lda OSOURCE,x
  cmp MT
  bcc put
  txa
  sta MORDER,y
  dey
  jmp loop
put: ldx MSX
  txa
  sta MORDER,y
  inc MCOUNT
  rts
END-CODE
CODE MNEW \ find what WAKE-OBJECTS has made: a creature's flags are then 3
  ldx #56
group: lda OFL,x
  cmp #3
  beq some
  lda OFL+1,x
  cmp #3
  beq some
  lda OFL+2,x
  cmp #3
  beq some
  lda OFL+3,x
  cmp #3
  beq some
  lda OFL+4,x
  cmp #3
  beq some
  lda OFL+5,x
  cmp #3
  beq some
  lda OFL+6,x
  cmp #3
  beq some
  lda OFL+7,x
  cmp #3
  beq some
next: txa
  sec
  sbc #8
  tax
  bpl group
  rts
some: stx MI
  lda #8
  sta MJ
one: lda OFL,x
  cmp #3
  bne not
  lda OTYPE,x
  beq free
  jsr MADOPT
  jmp not
free: sta OFL,x
not: inx
  dec MJ
  bne one
  ldx MI
  jmp next
END-CODE
CODE MAROUND \ A = high, Y = low byte of a block's x or y: MC0 .. MC1 = cells -2 .. +1 around it, MT2 not 0: off the grid
  asl a
  asl a
  asl a
  asl a
  sta MC0
  tya
  lsr a
  lsr a
  lsr a
  lsr a
  ora MC0
  sta MC0
  clc
  adc #1
  sta MC1
  tya
  and #15
  beq on
  inc MC1
  inc MT2
on: lda MC0
  sec
  sbc #2
  bcs ok
  lda #0
ok: sta MC0
  rts
END-CODE
CODE MCHANGED \ the map is not what it was: note where blocks are, and everyone looks again
  lda #0
  sta MDIRTY
  sta MUNAL
  ldy #103             \ both, and what lies between
clear: sta MBLKCOL,y
  dey
  bpl clear
  sta MI
block: lda MI
  cmp H_BLOCKCOUNT
  bcs looks
  and #7
  tay
  lda MBIT,y
  sta MJ
  lda MI
  asl a
  asl a
  tax
  lda #0
  sta MT2
  ldy H_BLOCKS,x
  lda H_BLOCKS+1,x
  jsr MAROUND
  ldy MC0
cols: lda MBLKCOL,y
  ora MJ
  sta MBLKCOL,y
  iny
  cpy MC1
  bcc cols
  beq cols
  ldy H_BLOCKS+2,x
  lda H_BLOCKS+3,x
  jsr MAROUND
  ldy MC0
rows: lda MBLKROW,y
  ora MJ
  sta MBLKROW,y
  iny
  cpy MC1
  bcc rows
  beq rows
  lda MT2
  beq even
  inc MUNAL
even: inc MI
  bne block
looks: ldy MCOUNT
  beq out
l: ldx MORDER-1,y
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
  dey
  bne l
out: rts
END-CODE
CODE MOBS_INIT \ a new level: after POOL-INIT and HERO-INIT
  lda #0
  sta MCOUNT
  sta MSPIKES
  lda #1
  sta MDIRTY
  rts
END-CODE
CODE MOBS_STEP
  stx MSAVE
  ldx #3
r: lda MRANDOM,x
  sta MRX,x
  dex
  bpl r
  sec                  \ awake: view - 20 < x < view + 324, view - 20 < y < view + 244
  lda LOGICX
  sbc #19
  sta MVX0
  lda LOGICX+1
  sbc #0
  sta MVX0+1
  sec
  lda LOGICY
  sbc #19
  sta MVY0
  lda LOGICY+1
  sbc #0
  sta MVY0+1
  jsr MNEW
  lda MDIRTY
  beq same
  jsr MCHANGED
same: lda MCOUNT
  sta MN0
  lda #0
  sta MRI
  sta MWI
  sta MSLOWLY
  sta MFATE
next: ldy MRI
  cpy MN0
  bcs over
  inc MRI
  ldx MORDER,y
  sec
  lda OXL,x
  sta MXL
  sbc MVX0
  tay
  lda OXH,x
  sta MXH
  sbc MVX0+1
  beq inx1
  cmp #1
  bne asleep
  cpy #87
  bcs asleep
inx1: sec
  lda OYL,x
  sta MYL
  sbc MVY0
  tay
  lda OYH,x
  sta MYH
  sbc MVY0+1
  beq awake
  cmp #1
  bne asleep
  cpy #7
  bcc awake
asleep: lda OFL,x
  lsr a
  bcc keep
  dec OFL,x
  bcs keep
over: jmp end
awake: lda OFL,x
  lsr a
  bcs on
  inc OFL,x
on: lda OTYPE,x
  cmp #MT_SNAKE
  bne t1
  jsr MSNAKE
  jmp done
t1: cmp #MT_BAT
  bne t2
  jsr MBAT
  jmp done
t2: cmp #MT_HANG
  bne t3
  jsr MHANG
  jmp done
t3: jsr MSPIDER
done: lda #0
  sta MSLOWLY
  lda MFATE
  bne fate
keep: txa
  ldy MWI
  sta MORDER,y
  inc MWI
  jmp next
fate: ldy #0
  sty MFATE
  cmp #2
  beq last
  tya
  sta OTYPE,x
  sta OFL,x
  jmp next
last: txa              \ behind all others; it steps from the next step on
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
  jmp next
end: ldy MN0           \ close the gap
move: cpy MCOUNT
  bcs closed
  lda MORDER,y
  ldx MWI
  sta MORDER,x
  inc MWI
  iny
  bne move
closed: lda MWI
  sta MCOUNT
  ldx #3
w: lda MRX,x
  sta MRANDOM,x
  dex
  bpl w
  ldx MSAVE
  rts
END-CODE
DECIMAL
