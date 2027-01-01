\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-traps.fth: the arrow traps, in bank 16, as arrowTrap() of reference/world.js. The step comes before creatures and
\ items move. A trap fires once, when the hero or any thing with a speed is in its beam: up to 96 pixels, less if something
\ solid is in the way. Only a caveman's look does not count, as in the original (oEnemySight has no parent, so none of the
\ collisions of oArrowTrapTest is with it).
\ Quick: far from the row of every loaded trap a thing costs two looks into TROWS. A beam is measured when something is in its row.
\ 5,600 levels had at most 11 traps, and at most 4 pairs of a trap and a creature in its reach.
HEX
\ --- between steps, in the creatures' part of the KIND plane ---
7022 CONSTANT TCOUNT   \ up to 12
7023 CONSTANT TPAIRS   \ up to 8 pairs: trap, and a thing in its reach, not made yet, that has a speed from the start
7026 CONSTANT TPT
70BE CONSTANT TPS
70E0 CONSTANT TCOL     \ bit 7: shoots to the right
70EC CONSTANT TROW
70F8 CONSTANT TSTATE   \ 0 gone, $80 has fired, else loaded: width of the beam, or $7F: to be measured
\ --- zero page ---
2 CONSTANT TB          \ the box: its right end, its width - 1, its rows
4 CONSTANT TBW
5 CONSTANT TR0
6 CONSTANT TR1
7 CONSTANT TFROM       \ first trap that looks
8 CONSTANT TI          \ the trap
9 CONSTANT TALL        \ bits of OFL that count
A CONSTANT TU          \ 2 bytes
C CONSTANT TC          \ 2 bytes: 16 * column
E CONSTANT TY          \ 2 bytes
10 CONSTANT TSLOT
11 CONSTANT TN
12 CONSTANT TK
1A CONSTANT TROWS      \ 17 bytes, the last as the first: a thing whose middle is in row R is near a trap only if R or R + 1 is marked here (& 15)
2C CONSTANT TMARK      \ 12 bytes: fires in this step
38 CONSTANT TLOADED    \ how many are loaded
39 CONSTANT TW

CODE TMARKROWS \ TROWS from the traps
  lda #0
  sta TLOADED
  ldx #3
clear: sta TROWS,x
  sta TROWS+4,x
  sta TROWS+8,x
  sta TROWS+12,x
  dex
  bpl clear
  ldx TCOUNT
loop: dex
  bmi out
  lda TSTATE,x
  beq loop
  bmi loop
  inc TLOADED
  lda TROW,x           \ a box begins at most one row above the thing's place and ends at most two below it
  tay
  clc
  adc #1
  and #15
  sty TK
  tay
  lda #1
  sta TROWS,y
  ldy TK
  dey
  tya
  and #15
  tay
  lda #1
  sta TROWS,y
  bne loop
out: lda TROWS
  sta TROWS+16
  rts
END-CODE
CODE TPIXEL \ TC = 16 * column of trap X
  lda #0
  sta TC+1
  lda TCOL,x
  asl a
  asl a
  asl a
  rol TC+1
  asl a
  rol TC+1
  sta TC
  rts
END-CODE
CODE TROWAT \ A, TY+1 = 16 * row of trap Y
  lda #0
  sta TY+1
  lda TROW,y
  .rep 4
  asl a
  rol TY+1
  .end
  rts
END-CODE
CODE TBEAM \ measure the beam of trap TI; X stays
  stx MI
  ldx TI
  ldy TROW,x           \ MP + y = the trap's cell
  lda MROWLO,y
  sta MP
  lda MROWHI,y
  sta MP+1
  lda #0
  sta TK
  lda TCOL,x
  and #$7F
  clc
  adc #43
  tay
  lda TCOL,x
  sta TU               \ bit 7: to the right
go: iny
  bit TU
  bmi on
  dey
  dey
on: lda (MP),y
  tax
  lda MSOLID,x
  bne wall
  inc TK
  lda TK
  cmp #6
  bcc go
wall: lda TK           \ 16 * free cells, but at least 1
  asl a
  asl a
  asl a
  asl a
  bne wide
  lda #1
wide: sta TK
  ldx TI
  jsr TPIXEL
  ldy TI
  jsr TROWAT
  sec                  \ blocks with y between here and here + 15
  sbc #7
  sta TY
  bcs t1
  dec TY+1
t1: lda H_BLOCKCOUNT
  sta TN
block: dec TN
  bmi blocks
  lda TN
  asl a
  asl a
  tay
  sec
  lda H_BLOCKS+2,y
  sbc TY
  tax
  lda H_BLOCKS+3,y
  sbc TY+1
  bne block
  cpx #16
  bcs block
  ldx TI
  lda TCOL,x
  bpl bl
  sec                  \ block's x - (c + 16)
  lda H_BLOCKS,y
  sbc TC
  tax
  lda H_BLOCKS+1,y
  sbc TC+1
  jmp less16
bl: sec                \ c - 16 - block's x
  lda TC
  sbc H_BLOCKS,y
  tax
  lda TC+1
  sbc H_BLOCKS+1,y
less16: sta TU
  txa
  sec
  sbc #16
  tax
  lda TU
  sbc #0
  beq front
  cmp #$FF
  bne block
  cpx #$F2             \ -14 .. -1: it covers the start
  bcc block
  ldx #1
front: cpx TK
  bcs block
  cpx #0
  bne n0
  inx
n0: stx TK
  jmp block
blocks: ldx TI
  lda TK
  sta TSTATE,x
  ldx MI
  rts
END-CODE
CODE TTEST \ the box TB, TBW, TR0, TR1: mark the traps from TFROM on whose beam it touches; X stays
  stx TSLOT
  lda TFROM
  sta TI
loop: ldy TI
  cpy TCOUNT
  bcs out
  lda TSTATE,y
  beq next
  bmi next
  lda TROW,y
  cmp TR0
  bcc next
  cmp TR1
  beq in
  bcs next
in: lda TSTATE,y
  cmp #$7F
  bne measured
  jsr TBEAM
measured: ldx TI
  jsr TPIXEL
  lda TSTATE,x
  sta TW
  lda TCOL,x
  bmi right
  sec                  \ left end of the beam: column - width, or behind the trap
  lda TC
  sbc TW
  sta TC
  bcs r1
  dec TC+1
  bcc r1
right: lda TC
  clc
  adc #16
  sta TC
  bcc r1
  inc TC+1
r1: sec                \ right end - start of the beam: 0 .. width of both - 2
  lda TB
  sbc TC
  sta TU
  lda TB+1
  sbc TC+1
  bne next
  lda TW
  clc
  adc TBW
  cmp TU
  bcc next
  beq next
  lda #1
  sta TMARK,x
next: inc TI
  bne loop
out: ldx TSLOT
  rts
END-CODE
CODE TSPAN \ A, Y = y of its upper end, TK = its height - 1: TR0, TR1. X stays
  sta TU
  sty TU+1
  jsr row
  sta TR0
  lda TU
  clc
  adc TK
  ldy TU+1
  bcc low
  iny
low: jsr row
  sta TR1
  rts
row: lsr a
  .rep 3
  lsr a
  .end
  ora MSIXTEEN,y
  rts
END-CODE
CODE TBOX \ slot X, Y = kind of box: TB .. TR1
  lda OXL,x
  clc
  adc MBR,y
  sta TB
  lda OXH,x
  adc #0
  sta TB+1
  lda MBW,y
  sta TBW
  sec
  lda OYL,x
  sbc #4
  sta TU
  lda OYH,x
  sbc #0
  sta TU+1
  lda TU
  clc
  adc MBT,y
  sta TU
  bcc t
  inc TU+1
t: lda MBH,y
  sta TK
  lda TU
  ldy TU+1
  jmp TSPAN
END-CODE
CODE TITEM \ slot X, a thing of the items' code: OWIDTH x OHEIGHT, most of them around their middle
  lda OWIDTH,x
  lsr a
  sta TU
  lda OWIDTH,x
  sec
  sbc #1
  sta TBW
  sec
  sbc TU
  clc
  adc OXL,x
  sta TB
  lda OXH,x
  adc #0
  sta TB+1
  ldy #7               \ how much of it is above its middle: IG_PROFILE_OFFSET of the items
off: lda low,y
  cmp OTYPE,x
  beq odd
  dey
  bpl off
  lda OHEIGHT,x
  cmp #$D              \ 13 and 14 high: 5 and 6
  bcc even
  cmp #$F
  bcs even
  sbc #1               \ and the borrow
even: lsr a
  bpl up
odd: lda #0
  cpy #4
  bcc up
  lda #2
up: sta TU
  sec
  lda OYL,x
  sbc TU
  sta TU
  lda OYH,x
  sbc #0
  tay
  lda OHEIGHT,x
  sec
  sbc #1
  sta TK
  lda TU
  jmp TSPAN
low: .byte $0C $1D $0B $37 $20 $1F $0D $1E \ chest, dice, crate, flare crate: 0; bomb bag, bomb box, locked chest, paste: 2
END-CODE
CODE TTHING \ slot X: does it set off a trap? X stays
  lda OFL,x
  and TALL
  beq out
  jsr MSTILL
  beq out
  lda OYL,x
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda TROWS,y
  ora TROWS+1,y
  beq out
  lda OTYPE,x
  beq out
  lda OFL,x
  and #2
  beq item
  lda OTYPE,x          \ creatures: 0 .. 31, and from E0 on
  cmp #$E0
  bcc low
  sbc #$C0
low: tay
  lda MBW,y
  beq out
  jsr TBOX
  jmp TTEST
item: jsr TITEM
  jmp TTEST
out: rts
END-CODE
CODE TROCKFAR \ X = trap, only the boulder has moved. Carry set: not near this row, now or a step ago, when it was at most 8 higher or lower
  txa
  tay
  jsr TROWAT
  sta TC
  sec
  lda $7FF6
  sbc TC
  tay
  lda $7FF7
  sbc TY+1
  beq below
  cmp #$FF
  bne far
  cpy #224             \ its middle is 32 above the row .. 47 below: its blocks count from -23 to 24
  bcc far
near: clc
  rts
below: cpy #48
  bcc near
far: sec
  rts
END-CODE
CODE TCHANGED \ the map has changed: beams are to be measured again, traps may be gone. A = $80: only the boulder has moved
  sta TU
  ldx TCOUNT
trap: dex
  bmi pairs
  lda TSTATE,x
  beq trap
  bmi fired
  lda TU
  cmp #$80
  bne again
  jsr TROCKFAR
  bcs trap
again: lda #$FF         \ now sleepers count too
  sta TALL
  lda #$7F
  sta TSTATE,x
fired: ldy TROW,x
  lda MROWLO,y
  sta MP
  lda MROWHI,y
  sta MP+1
  lda TCOL,x
  and #$7F
  clc
  adc #43
  tay
  lda (MP),y
  cmp #K_ARROWLEFT
  beq trap
  cmp #K_ARROWRIGHT
  beq trap
  lda #0
  sta TSTATE,x
  beq trap
pairs: ldx TPAIRS
pair: dex
  bmi out
  ldy TPT,x
  lda TSTATE,y
  beq pair
  bmi pair
  lda #0               \ made already? Then it counts as a thing
  sta MP+1
  lda TPS,x
  asl a
  rol MP+1
  asl a
  rol MP+1
  adc #<THINGS
  sta MP
  lda MP+1
  adc #>THINGS
  sta MP+1
  ldy #3
  lda (MP),y
  bmi pair
  ldy #1               \ its column
  lda (MP),y
  sta TB
  lda TPT,x
  sta TI
  tay
  lda TSTATE,y
  cmp #$7F
  bne measured
  jsr TBEAM
measured: ldy TI
  lda TCOL,y
  bmi right
  sec
  sbc TB
  jmp cells
right: and #$7F
  eor #$FF
  sec
  adc TB
cells: asl a           \ the beam reaches it from 16 * cells - 13 on
  asl a
  asl a
  asl a
  sec
  sbc #13
  cmp TSTATE,y
  beq seen
  bcs pair
seen: lda #1
  sta TMARK,y
  bne pair
out: rts
END-CODE
CODE TARROW \ trap TI fires
  lda #MT_ARROW
  jsr MALLOC
  ldy TI
  lda #$80
  sta TSTATE,y
  bcc full
  stx TSLOT
  lda #1
  sta OFL,x
  lda #8
  sta OWIDTH,x
  sta OHEIGHT,x
  tya
  tax
  jsr TPIXEL
  ldx TSLOT
  jsr TROWAT
  ora #4
  sta OYL,x
  lda TY+1
  sta OYH,x
  lda TCOL,y
  bpl left
  lda #8               \ its speed, and how far from the trap it starts
  ldy #18
  bne off
left: lda #$F8
  ldy #$FE
off: sta OVXH,x
  tya
  clc
  adc TC
  sta OXL,x
  lda TC+1
  adc #0
  sta OXH,x
  cpy #$80
  bcc made
  dec OXH,x
made: jsr TMARKROWS    \ the traps after this one see the arrow already
  lda TI
  pha
  clc
  adc #1
  sta TFROM
  ldx TSLOT
  jsr TTHING
  pla
  sta TI
  rts
full: jmp TMARKROWS
END-CODE
CODE TSEE \ the rows from A, Y down TK lines: which traps see what is there?
  jsr TSPAN
  jmp TTEST
END-CODE
CODE AT_CLEAR \ no trap has seen anything yet. Z clear: the map or a trap has changed
  lda #0
  sta TFROM
  ldx #11
clear: sta TMARK,x
  dex
  bpl clear
  lda #1
  sta TALL
  lda MDIRTY
  ora TDIRTY
  inx                  \ 0
  stx TDIRTY
  tay
  rts
END-CODE
CODE AT_MOVES \ Z clear: he moves
  lda H_VX
  ora H_VX+1
  ora H_VY
  ora H_VY+1
  rts
END-CODE
CODE AT_HERO
  lda H_HALF
  asl a
  sec
  sbc #1
  sta TBW
  lda H_X
  clc
  adc H_HALF
  sta TB
  lda H_X+1
  adc #0
  sta TB+1
  lda TB
  bne n1
  dec TB+1
n1: dec TB
  lda H_Y
  sec
  sbc H_TOP
  sta TU
  lda H_Y+1
  sbc #0
  tay
  lda H_TOP
  clc
  adc #7
  sta TK
  lda TU
  jmp TSEE
END-CODE
CODE AT_BLOCKS
  ldx $7FDC        \ LOOSE
block: dex             \ push blocks that fall, collision with oMoveableSolid. $7D30: BFALL, how long it has been falling
  bmi out
  lda $7D30,x
  beq block
  txa
  pha
  asl a
  asl a
  tax
  lda H_BLOCKS,x
  clc
  adc #15
  sta TB
  lda H_BLOCKS+1,x
  adc #0
  sta TB+1
  lda #15
  sta TBW
  sta TK
  lda H_BLOCKS+2,x
  ldy H_BLOCKS+3,x
  jsr TSEE
  pla
  tax
  bpl block
out: rts
END-CODE
CODE AT_BOULDER
  lda $7FFF         \ the boulder too, if it moves: objects/oArrowTrapTest.gml, collision with oBoulder. Its place and speed: BL_STATE of item-altar.fth
  beq out
  lda $7FF8
  ora $7FF9
  ora $7FFA
  ora $7FFB
  beq out
  lda #27
  sta TBW
  lda $7FF4
  clc
  adc #13
  sta TB
  lda $7FF5
  adc #0
  sta TB+1
  lda $7FF6
  sec
  sbc #16
  sta TU
  lda $7FF7
  sbc #0
  tay
  lda #31
  sta TK
  lda TU
  jmp TSEE
out: rts
END-CODE
CODE AT_THINGS
  ldx #63
two: lda OFL,x
  ora OFL-1,x
  and TALL
  beq none
  lda OVXL,x           \ most lie still
  ora OVXL-1,x
  ora OVXH,x
  ora OVXH-1,x
  ora OVYL,x
  ora OVYL-1,x
  ora OVYH,x
  ora OVYH-1,x
  beq none
  jsr TTHING
  dex
  jsr TTHING
  inx
none: dex
  dex
  bpl two
  rts
END-CODE
CODE AT_SHOOT
  ldy #0
each: cpy TCOUNT
  bcs done
  lda TMARK,y
  beq no
  lda TSTATE,y
  bmi no
  sty TI
  jsr TARROW
  ldy TI
no: iny
  bne each
done: rts
END-CODE
CODE TRAPS_STEP
  stx MSAVE
  jsr go
  ldx MSAVE
  rts
go:
  .fast ARROW-TRAPS arrow-traps.fth rts
END-CODE
CODE TRAPS_INIT \ after the level is made: its traps, and what of its things concerns them and the cavemen
  stx MSAVE
  lda #0
  sta TCOUNT
  sta TPAIRS
  sta MCAVES
  sta TR0              \ row
  lda #$60
  sta MP+1
  lda #0
  sta MP
row: ldy #0
cell: lda (MP),y
  cmp #K_ARROWLEFT
  beq left
  cmp #K_ARROWRIGHT
  beq right
nextcell: iny
  cpy #42
  bcc cell
  lda MP
  clc
  adc #42
  sta MP
  bcc p
  inc MP+1
p: inc TR0
  lda TR0
  cmp ROWS
  bcc row
  jmp list
left: tya
  jmp trap
right: tya
  ora #$80
trap: ldx TCOUNT
  cpx #12
  bcs nextcell
  sta TCOL,x
  lda TR0
  sta TROW,x
  lda #$7F
  sta TSTATE,x
  inc TCOUNT
  bne nextcell
list: lda #<THINGS     \ the things: type, column, row, extra
  sta MP
  lda #>THINGS
  sta MP+1
  lda #0
  sta TN
thing: ldy #0
  lda (MP),y
  beq ends
  cmp #MT_SNAKE
  beq moving
  cmp #MT_CAVEMAN
  bne nextthing
  ldy MCAVES
  cpy #8
  bcs moving
  lda TN
  sta MCAVE,y
  inc MCAVES
moving: ldy #1         \ they have a speed from the start: which traps could see them?
  lda (MP),y
  sta TR0
  iny
  lda (MP),y
  sta TR1
  ldx TCOUNT
t: dex
  bmi nextthing
  lda TROW,x
  cmp TR1
  bne t
  lda TCOL,x
  bpl l2
  and #$7F
  eor #$FF
  sec
  adc TR0
  jmp cells
l2: sec
  sbc TR0
cells: beq t           \ 1 .. 6 cells away
  cmp #7
  bcs t
  ldy TPAIRS
  cpy #8
  bcs t
  txa
  sta TPT,y
  lda TN
  sta TPS,y
  inc TPAIRS
  bne t
nextthing: lda MP
  clc
  adc #4
  sta MP
  bcc q
  inc MP+1
q: inc TN
  lda TN
  cmp #160
  bcc thing
ends: lda #1
  sta TDIRTY
  ldx MSAVE
  rts
END-CODE
DECIMAL
