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
14 CONSTANT T_SAVED_X
15 CONSTANT T_RIGHT
13 CONSTANT T_OFFSET
16 CONSTANT T_BLOCK_X
0 CONSTANT T_BLOCK_Y
3A CONSTANT T_GAP
2B CONSTANT T_ARROW
7FF4 CONSTANT T_BOULDER_X
7FF6 CONSTANT T_BOULDER_Y
7FF8 CONSTANT T_BOULDER_VX
7FFA CONSTANT T_BOULDER_VY
7FFF CONSTANT T_BOULDER_ON

CODE TMARKROWS \ TROWS from the traps
  lda #0
  sta TLOADED
  ldx #15
clear: sta TROWS,x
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
CODE T_MEASURE_TILES \ scan up to six cells in the direction of the beam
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
  sta T_RIGHT          \ bit 7: to the right
  and #$7F
  clc
  adc #43
  tay
go: iny
  bit T_RIGHT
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
  ldx MI
  rts
END-CODE
CODE T_POSITION
  stx T_SAVED_X
  ldx TI
  jsr TPIXEL
  lda TCOL,x
  and #$80
  sta T_RIGHT
  ldy TI
  jsr TROWAT
  sta TY
  ldx T_SAVED_X
  rts
END-CODE
CODE TBEAM
  .fast MEASURE-BEAM r3-mobs2-traps.fth rts
END-CODE
CODE TTEST
  .fast TEST-TRAPS r3-mobs2-traps.fth rts
END-CODE
CODE TSPAN \ A, Y = y of its upper end, TK = its height - 1: TR0, TR1. X stays
  sta TU
  sty TU+1
  jsr M_GRID_MULTIPLE
  sta TR0
  lda TU
  clc
  adc TK
  ldy TU+1
  bcc low
  iny
low: jsr M_GRID_MULTIPLE
  sta TR1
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
13 CONSTANT T_TOP
CODE T_ITEM_TOP \ pixels of a resting item above its origin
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
  bpl done
odd: lda #0
  cpy #4
  bcc done
  lda #2
done: rts
low: .byte $0C $1D $0B $37 $20 $1F $0D $1E \ chest, dice, crate, flare crate: 0; bomb bag, bomb box, locked chest, paste: 2
END-CODE
CODE TITEM
  .fast ITEM-TRIGGER-BOX r3-mobs2-traps.fth rts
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
  cmp #85
  bcc low
  cmp #$E0
  bcc area
  sbc #$C0
low: tay
  lda MBW,y
  beq out
  jsr TBOX
  jmp TTEST
area: jsr $DFF0
  bcs out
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
A CONSTANT T_DIRTY_KIND
2B CONSTANT TPAIR_INDEX
2 CONSTANT T_PAIR_COL
13 CONSTANT T_PAIR_DISTANCE
K_ARROWLEFT CONSTANT TRAP_LEFT_KIND
K_ARROWRIGHT CONSTANT TRAP_RIGHT_KIND
CODE T_ROCK_FAR
  ldx TI
  jmp TROCKFAR
END-CODE
CODE T_TILE_KIND
  ldx TI
  ldy TROW,x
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
  rts
END-CODE
CODE T_PAIR_COLUMN
  ldx TPAIR_INDEX
  lda #0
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
  bmi made
  ldy #1
  lda (MP),y
  sta TB
  dey
  lda (MP),y
  cmp #102
  bne left
  ldy TPT,x
  lda TCOL,y
  bmi left
  inc TB
left: lda TPT,x
  sta TI
  rts
made: sta T_PAIR_COL
  rts
END-CODE
CODE T_PAIR_GAP
  ldy TI
  lda TCOL,y
  bmi right
  sec
  sbc TB
  jmp cells
right: eor #$7F
  sec
  adc TB
cells: asl a
  asl a
  asl a
  asl a
  sta T_PAIR_DISTANCE
  rts
END-CODE
CODE TCHANGED
  sta T_DIRTY_KIND
  .fast TRAP-MAP-CHANGED r3-mobs2-traps.fth rts
END-CODE
CODE T_ALLOCATE
  lda #MT_ARROW
  jsr MALLOC
  bcs slot
  ldx #$FF
slot: stx TSLOT
  rts
END-CODE
CODE T_CHAIN
  ldx TSLOT
  jmp TTHING
END-CODE
CODE TARROW
  .fast LAUNCH-ARROW r3-mobs2-traps.fth rts
END-CODE
CODE TSEE \ the rows from A, Y down TK lines: which traps see what is there?
  jsr TSPAN
  jmp TTEST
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
CODE TRAPS_STEP
  txa                  \ not in MSAVE: T_ARROW and TPAIR_INDEX lie there
  pha
  jsr go
  pla
  tax
  rts
go:
  .fast TRAPS-STEP r3-mobs-traps.fth rts
END-CODE
CODE TRAPS_SCAN \ scan the map and the thing records into the trap tables
  stx MSAVE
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
  cmp #102
  beq moving
  cmp #103
  beq moving
  cmp #MT_CAVEMAN
  bne nextthing
  ldy MCAVES
  cpy #8
  bcs moving
  lda TN
  sta MCAVE,y
  inc MCAVES
moving: ldy #0
  ldx #1
  lda (MP),y
  cmp #102
  bne low
  inx
low: stx TW               \ his rows
  iny
  lda (MP),y
  sta TR0
  iny
  lda (MP),y
  sta TR1
  ldx TCOUNT
t: dex
  bmi nextthing
  lda TROW,x
  sec
  sbc TR1
  cmp TW
  bcs t
  lda TCOL,x
  bpl l2
  eor #$7F
  sec
  adc TR0
  jmp cells
l2: sec
  sbc TR0
cells: beq t           \ 1 .. 6 cells away
  cmp #8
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
ends: ldx MSAVE
  rts
END-CODE
CODE TRAPS_RESET
  .fast RESET-TRAPS mobs-level.fth rts
END-CODE
LIST: TRAPS_INIT TRAPS_RESET TRAPS_SCAN 1 TDIRTY C! ;
DECIMAL
