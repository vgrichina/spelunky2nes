\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-boulder.fth: the boulder of the idol, the same as moveBoulder() of reference/world.js. PRG bank 24, behind the first part of mobs.fth.
\ To all others its body of 28 x 32 is four push blocks of 16 x 16 that overlap, always the last four of H_BLOCKS.
\ While it moves they are taken out, so it never meets itself.
HEX
\ zero page 20-2B: its state, copied in and out by the fixed side, forth/forth/mobs-rock.fth. 00-03: left and upper edge
20 CONSTANT BLX        \ middle
22 CONSTANT BLY
24 CONSTANT BLVX
26 CONSTANT BLVY
28 CONSTANT BLROLL     \ not 0: it has been set rolling
29 CONSTANT BLMOVED    \ out: it has moved, or broken something
2A CONSTANT BLBREAK    \ address: a cell breaks, $7210 = column, $7211 = row
2C CONSTANT BLDROP     \ address: a push block is gone, $7210 = 4 * its number
4 CONSTANT EDG         \ line of pixels before its face
6 CONSTANT EDK         \ how far that line is
7 CONSTANT EDN         \ how far it wants to go
8 CONSTANT EDS         \ how far it can
9 CONSTANT EDD         \ its direction: 0 or $FF
A CONSTANT CLO         \ cells across: first, last, now
B CONSTANT CHI
C CONSTANT CNOW
D CONSTANT CLINE
E CONSTANT RKB         \ a push block: x, y
12 CONSTANT RKLEFT
17 CONSTANT RKDX
34 CONSTANT RKDY       \ 18, 19 are MP
1A CONSTANT RKAX       \ 0: x, 2: y
1B CONSTANT RKR
1C CONSTANT RKR1
1D CONSTANT RKC
1E CONSTANT RKC1
1F CONSTANT RKSTOP
30 CONSTANT RKN
31 CONSTANT RKN1
32 CONSTANT RKQ
33 CONSTANT RKQ1
35 CONSTANT RKNUM      \ how many push blocks are near, and 4 * their numbers in the creatures' room for the same, free between their steps.
\ In reach they are at most 20: that many of 16 x 16 fit side by side into 76 x 86
CODE RKSIZE
  .byte 28 0 32 0
END-CODE
CODE RKFLAGS \ A = column, Y = row -> A = flags of the cell, solid outside. X stays
  cmp $A3
  bcs outside
  cpy $A4
  bcs outside
  clc
  adc RKROWL,y
  sta MP
  lda RKROWH,y
  adc #0
  sta MP+1
  ldy #0
  lda (MP),y
  tay
  lda RKKIND,y
  rts
outside: lda #1
  rts
END-CODE
CODE RKCELLS \ X = 0 or 2: CLO, CHI = the cells that it covers in that direction
  lda 0,x
  sta MT
  lda 1,x
  sta MT2
  jsr div
  sta CLO
  lda 0,x
  clc
  adc RKSIZE,x
  sta MT
  lda 1,x
  adc #0
  sta MT2
  lda MT
  bne n
  dec MT2
n: dec MT
  jsr div
  sta CHI
  rts
div: lda MT            \ MT / 16, and FF if it is negative
  lsr MT2
  ror a
  lsr MT2
  ror a
  lsr MT2
  ror a
  lsr MT2
  ror a
  rts
END-CODE
CODE RKLOAD \ Y = 4 * block: RKB = its place. X, Y stay
  lda H_BLOCKS,y
  sta RKB
  lda H_BLOCKS+1,y
  sta RKB+1
  lda H_BLOCKS+2,y
  sta RKB+2
  lda H_BLOCKS+3,y
  sta RKB+3
  rts
END-CODE
CODE RKNEAR \ those that a step can meet: x -24 .. 36 and y -27 .. 43 from the edges, for up to 7 pixels aside and 8 down
  lda #0
  sta RKNUM
  ldx H_BLOCKCOUNT
  beq out
  tay
loop: sec
  lda H_BLOCKS,y
  sbc MXL
  sta MT
  lda H_BLOCKS+1,y
  sbc MXH
  sta MT2
  clc
  lda MT
  adc #24
  sta MT
  lda MT2
  adc #0
  bne next
  lda MT
  cmp #61
  bcs next
  sec
  lda H_BLOCKS+2,y
  sbc MYL
  sta MT
  lda H_BLOCKS+3,y
  sbc MYH
  sta MT2
  clc
  lda MT
  adc #27
  sta MT
  lda MT2
  adc #0
  bne next
  lda MT
  cmp #71
  bcs next
  stx RKSTOP
  ldx RKNUM
  tya
  sta MNBX,x
  inc RKNUM
  ldx RKSTOP
next: iny
  iny
  iny
  iny
  dex
  bne loop
out: rts
END-CODE
CODE RKACROSS \ carry clear: block and boulder share pixels in the direction X, 0 or 2. X, Y stay
  clc                  \ block + 15 - edge must be 0 .. size + 14
  lda RKB,x
  adc #15
  sta MT
  lda RKB+1,x
  adc #0
  sta MT2
  sec
  lda MT
  sbc 0,x
  sta MT
  lda MT2
  sbc 1,x
  bne no
  lda RKSIZE,x
  clc
  adc #14
  cmp MT
  bcc no
  clc
  rts
no: sec
  rts
END-CODE
CODE RKFREE \ A = pixels, signed, X = 0 for x, 2 for y: EDS = how far it can go
  stx RKAX
  ldy #0
  cmp #0
  bpl plus
  dey
  eor #$FF
  clc
  adc #1
plus: sty EDD
  sta EDN
  sta EDS
  cmp #0
  bne go
  rts
go: lda EDD
  bne before
  clc
  lda 0,x
  adc RKSIZE,x
  sta EDG
  lda 1,x
  adc #0
  sta EDG+1
  jmp cells
before: sec
  lda 0,x
  sbc #1
  sta EDG
  lda 1,x
  sbc #0
  sta EDG+1
cells: txa
  eor #2
  tax
  jsr RKCELLS
  lda #0
  sta EDK
  lda EDG+1
  sta MT2
  lda EDG
  .rep 4
  lsr MT2
  ror a
  .end
  sta CLINE
line: lda CLO
  sta CNOW
cell: ldx RKAX
  beq wide
  lda CNOW
  ldy CLINE
  jmp ask
wide: lda CLINE
  ldy CNOW
ask: jsr RKFLAGS
  lsr a
  bcs wall
  lda CNOW
  cmp CHI
  beq further
  inc CNOW
  jmp cell
further: lda EDK        \ to the next line of cells: only for the first is it less than 16
  bne sixteen
  lda EDG
  and #15
  ldy EDD
  bne back
  eor #15
back: clc
  adc #1
  jmp add
sixteen: clc
  adc #16
add: sta EDK
  cmp EDN
  bcs blocks
  lda EDD
  bne up
  inc CLINE
  jmp line
up: dec CLINE
  jmp line
wall: lda EDK
  sta EDS
blocks: ldy RKNUM
  beq done
  sty RKLEFT
block: ldx RKLEFT
  ldy MNBX-1,x
  lda RKAX
  eor #2
  tax
  jsr RKLOAD
  jsr RKACROSS
  bcs next
  ldx RKAX
  lda EDD
  bne above
  sec                  \ block - line
  lda RKB,x
  sbc EDG
  sta MT
  lda RKB+1,x
  sbc EDG+1
  jmp far
above: clc              \ line - block - 15
  lda EDG
  sbc RKB,x
  sta MT
  lda EDG+1
  sbc RKB+1,x
  sta MT2
  sec
  lda MT
  sbc #14
  sta MT
  lda MT2
  sbc #0
far: beq near
  cmp #$FF
  bne next
  lda MT
  cmp #$F1
  bcc next
  lda #0
  sta MT
near: lda MT
  cmp EDS
  bcs next
  sta EDS
next: dec RKLEFT
  bne block
done: ldx RKAX
  rts
END-CODE
CODE RKMOVE \ X = 0 or 2: moved by EDS
  lda EDS
  beq out
  sta BLMOVED
  lda EDD
  bne less
  clc
  lda 0,x
  adc EDS
  sta 0,x
  bcc out
  inc 1,x
out: rts
less: sec
  lda 0,x
  sbc EDS
  sta 0,x
  bcs out
  dec 1,x
  rts
END-CODE
CODE RKBRAKE \ 0.1 less in the direction of RKDX, and below 1 nothing
  lda RKDX
  bmi left
  sec
  lda BLVX
  sbc #26
  sta BLVX
  lda BLVX+1
  sbc #0
  sta BLVX+1
  bmi stop
  beq stop
  rts
left: clc
  lda BLVX
  adc #26
  sta BLVX
  lda BLVX+1
  adc #0
  sta BLVX+1
  bpl stop
  cmp #$FF
  bne out
  lda BLVX             \ -256 itself is not below 1
  beq out
stop: lda #0
  sta BLVX
  sta BLVX+1
out: rts
END-CODE
CODE RKDIV \ RKQ = RKN / A, rounded, half up
  sta MT
  lsr a
  clc
  adc RKN
  sta RKN
  bcc h
  inc RKN+1
h: lda #0
  sta RKQ
  sta RKQ+1
  lda RKN+1
  cmp MT
  bcs long
  ldy RKN              \ its high byte is what the first eight turns would leave
  sty RKN+1
  ldy #8
  bne bit1
long: lda #0
  ldy #16
bit1: asl RKN
  rol RKN+1
  rol a
  asl RKQ
  rol RKQ+1
  cmp MT
  bcc no
  sbc MT
  inc RKQ
no: dey
  bne bit1
  rts
END-CODE
CODE RKTIMES \ RKN = the speed A (high), Y (low), not negative, times X
  sta MT2
  sty MT
  lda #0
  sta RKN
  sta RKN+1
add: clc
  lda RKN
  adc MT
  sta RKN
  lda RKN+1
  adc MT2
  sta RKN+1
  dex
  bne add
  rts
END-CODE
CODE RKCRUSH \ rolling at 1 or more: walls and push blocks before it break, but not those lower than 13 under its middle
  lda RKDX
  bmi left
  bne right
out: rts
right: lda BLVX+1
  beq out
  clc                  \ the pixels that it is going to cover
  lda MXL
  adc #28
  sta RKN
  lda MXH
  adc #0
  sta RKN+1
  lda RKDX
  jmp sweep
left: lda BLVX+1
  cmp #$FF
  bne fast
  lda BLVX
  bne out
fast: clc
  lda MXL
  adc RKDX
  sta RKN
  lda MXH
  adc #$FF
  sta RKN+1
  lda #0
  sec
  sbc RKDX
sweep: sta RKSTOP      \ how many
  clc
  lda RKN
  adc RKSTOP
  sta MT
  lda RKN+1
  adc #0
  sta MT2
  lda MT
  bne n
  dec MT2
n: dec MT
  jsr div
  sta RKC1
  lda RKN
  sta MT
  lda RKN+1
  sta MT2
  jsr div
  sta CLO
  lda MYL
  sta MT
  lda MYH
  sta MT2
  jsr div
  sta RKR
  clc
  lda MYL
  adc #29
  sta MT
  lda MYH
  adc #0
  sta MT2
  jsr div
  sta RKR1
row: lda CLO
  sta RKC
cell: ldy RKR
  jsr RKFLAGS
  and #3               \ solid, and it breaks
  cmp #3
  bne keeps
  lda RKC
  ldy RKR
  jsr break
  inc BLMOVED
  jsr RKBRAKE
keeps: lda RKC
  cmp RKC1
  beq ends
  inc RKC
  lda RKC
  jmp cell
ends: lda RKR
  cmp RKR1
  beq blocks
  inc RKR
  jmp row
blocks: ldx RKNUM       \ those that move
  beq all
  ldx #0
block: stx CNOW         \ 4 * the number of this one
  lda H_BLOCKCOUNT
  asl a
  asl a
  cmp CNOW
  beq all
  txa
  tay
  jsr RKLOAD
  ldx #2
  jsr RKACROSS
  bcs next
  sec                  \ its upper edge at most 29 under ours
  lda RKB+2
  sbc MYL
  sta MT
  lda RKB+3
  sbc MYH
  bmi high
  bne next
  lda MT
  cmp #30
  bcs next
high: clc               \ block + 15 - first pixel: 0 .. pixels + 14
  lda RKB
  adc #15
  sta MT
  lda RKB+1
  adc #0
  sta MT2
  sec
  lda MT
  sbc RKN
  sta MT
  lda MT2
  sbc RKN+1
  bne next
  lda RKSTOP
  clc
  adc #14
  cmp MT
  bcc next
  ldx CNOW
  jsr drop
  inc BLMOVED
  jsr RKBRAKE
  ldx CNOW
  jmp block
next: lda CNOW
  clc
  adc #4
  tax
  jmp block
all: rts
div: lda MT
  .rep 4
  lsr MT2
  ror a
  .end
  rts
break: sta $7210        \ for IG_FAR of the items' code: ALTAR_BREAK and ALTAR_DROP in bank 29, item-altar.fth
  sty $7211
  lda #$9D
  ldy #$F6
  jmp (BLBREAK)
drop: stx $7210
  lda #$9D
  ldy #$F3
  jmp (BLDROP)
END-CODE
CODE RKHERO \ who has it over his middle dies
  lda H_DEAD
  bne out
  sec
  lda H_X
  sbc MXL
  tay
  lda H_X+1
  sbc MXH
  bne out
  cpy #28
  bcs out
  sec
  lda H_Y
  sbc MYL
  tay
  lda H_Y+1
  sbc MYH
  bne out
  cpy #32
  bcs out
  lda H_HP
  sbc #98              \ carry is clear: 99
  sta H_HP
  lda H_HP+1
  sbc #0
  sta H_HP+1
  bmi dies
  ora H_HP
  bne lives
dies: lda #1
  sta H_DEAD
lives: lda #0
  sta H_VX
  sta H_VX+1
  sta H_VY
  sta H_STIMER+1
  sta H_STUN+1
  sta H_INVINCIBLE+1
  lda #$FD
  sta H_VY+1
  lda #100
  sta H_STIMER
  lda #1
  sta H_STUN
  lda #30
  sta H_INVINCIBLE
out: rts
END-CODE
CODE RKX
  .byte 0 12 0 12
END-CODE
CODE RKY
  .byte 0 0 16 16
END-CODE
CODE RKBODY \ its four blocks, at the end of the list
  lda H_BLOCKCOUNT
  asl a
  asl a
  tax
  ldy #3
four: clc
  lda MXL
  adc RKX,y
  sta H_BLOCKS,x
  lda MXH
  adc #0
  sta H_BLOCKS+1,x
  clc
  lda MYL
  adc RKY,y
  sta H_BLOCKS+2,x
  lda MYH
  adc #0
  sta H_BLOCKS+3,x
  inx
  inx
  inx
  inx
  inc H_BLOCKCOUNT
  dey
  bpl four
  rts
END-CODE
CODE RKEDGES \ from the middle to the edges
  sec
  lda BLX
  sbc #14
  sta MXL
  lda BLX+1
  sbc #0
  sta MXH
  sec
  lda BLY
  sbc #16
  sta MYL
  lda BLY+1
  sbc #0
  sta MYH
  rts
END-CODE
CODE BOULDER_BIRTH \ BLX, BLY: a new one, at rest
  lda #0
  sta BLVX
  sta BLVX+1
  sta BLVY
  sta BLVY+1
  sta BLROLL
  jsr RKEDGES
  jmp RKBODY
END-CODE
CODE RKROLLS \ on the ground: 0.99 of the speed, below 0.5 nothing. At first it starts, 4.5, towards the hero
  lda BLVX+1
  sta RKSTOP           \ sign
  bpl plus
  jsr negx
plus: lda BLVX          \ n - n/100. The half goes up, to the right
  sta RKN
  lda BLVX+1
  sta RKN+1
  lda RKSTOP
  bmi up
  lda RKN              \ to the right just half stays: one less before it is rounded
  bne one
  lda RKN+1
  beq up
  dec RKN+1
one: dec RKN
up: lda #100
  jsr RKDIV
  sec
  lda BLVX
  sbc RKQ
  sta BLVX
  lda BLVX+1
  sbc RKQ+1
  sta BLVX+1
  lda BLROLL
  bne slow
  lda BLVX
  ora BLVX+1
  bne slow
  inc BLROLL
  lda #$04             \ 4.5
  sta BLVX+1
  lda #$80
  sta BLVX
  lda H_X              \ he is left of its middle: to the left
  sec
  sbc MXL
  tay
  lda H_X+1
  sbc MXH
  bmi leftward
  bne out
  cpy #14
  bcs out
leftward: jmp negx
slow: lda BLVX+1
  bne sign
  lda BLVX
  bmi sign
  lda #0
  sta BLVX
sign: lda RKSTOP
  bpl out
  jmp negx
out: rts
negx: sec
  lda #0
  sbc BLVX
  sta BLVX
  lda #0
  sbc BLVX+1
  sta BLVX+1
  rts
END-CODE
CODE RKSIDES \ oBoulder.gml: at the level's edges it turns with all its speed. Its middle at 33 or less, at 639 or more
  lda BLVX+1
  bmi left
  ora BLVX
  beq out
  sec
  lda MXL
  sbc #<625
  lda MXH
  sbc #>625
  bcc out
  lda MXL
  bne low
  dec MXH
low: dec MXL
turn: inc BLMOVED
  sec
  lda #0
  sbc BLVX
  sta BLVX
  lda #0
  sbc BLVX+1
  sta BLVX+1
out: rts
left: lda MXH
  bmi in
  bne out
  lda MXL
  cmp #20
  bcs out
in: inc MXL
  bne turn
  inc MXH
  jmp turn
END-CODE
CODE RKHIT \ RKN = x, RKQ = y of a box, RKSTOP, EDN = its width and height less 1: carry set if something solid is in it
  lda RKN
  sta MT
  lda RKN+1
  sta MT2
  jsr div
  sta CLO
  lda RKSTOP
  clc
  adc RKN
  sta MT
  lda RKN+1
  adc #0
  sta MT2
  jsr div
  sta CHI
  lda RKQ
  sta MT
  lda RKQ+1
  sta MT2
  jsr div
  sta RKR
  lda EDN
  clc
  adc RKQ
  sta MT
  lda RKQ+1
  adc #0
  sta MT2
  jsr div
  sta RKR1
row: lda CLO
  sta CNOW
cell: lda CNOW
  ldy RKR
  jsr RKFLAGS
  lsr a
  bcs out
  lda CNOW
  cmp CHI
  beq down
  inc CNOW
  bne cell
down: lda RKR
  cmp RKR1
  beq blocks
  inc RKR
  bne row
blocks: ldx RKNUM
  beq none
block: ldy MNBX-1,x
  jsr RKLOAD
  sec                  \ box - block: -(size - 1) .. 15
  lda RKN
  sbc RKB
  sta MT
  lda RKN+1
  sbc RKB+1
  sta MT2
  lda RKSTOP
  jsr within
  bcc next
  sec
  lda RKQ
  sbc RKB+2
  sta MT
  lda RKQ+1
  sbc RKB+3
  sta MT2
  lda EDN
  jsr within
  bcs out
next: dex
  bne block
none: clc
out: rts
within: sta CLINE
  clc
  adc MT
  sta MT
  lda MT2
  adc #0
  beq near
  clc
  rts
near: lda CLINE
  clc
  adc #15
  cmp MT
  rts
div: lda MT
  .rep 4
  lsr MT2
  ror a
  .end
  rts
END-CODE
CODE RKNUDGE \ nothing is under its middle: a pixel away from the side where something is, if there is nothing on the other one
  lda #14
  jsr aside
  clc
  lda MYL
  adc #32
  sta RKQ
  lda MYH
  adc #0
  sta RKQ+1
  lda #0
  sta RKSTOP
  sta EDN
  jsr RKHIT
  bcs out
  lda MYL
  sta RKQ
  lda MYH
  sta RKQ+1
  lda #8
  sta RKSTOP
  lda #32
  sta EDN
  lda #22
  jsr aside
  jsr RKHIT
  lda #0
  rol a
  sta RKLEFT
  sec
  lda MXL
  sbc #2
  sta RKN
  lda MXH
  sbc #0
  sta RKN+1
  jsr RKHIT
  bcs left
  lda RKLEFT
  beq out
  inc BLMOVED
  lda MXL
  bne low
  dec MXH
low: dec MXL
out: rts
left: lda RKLEFT
  bne out
  inc BLMOVED
  inc MXL
  bne out
  inc MXH
  rts
aside: clc
  adc MXL
  sta RKN
  lda MXH
  adc #0
  sta RKN+1
  rts
END-CODE
7ED4 CONSTANT RKVALID  \ DYN_GRID_VALID, DYN_GRID, OFFGRID_COUNT and GRID_EPOCH of the engine. OFFGRID_BITS is MCROOKED
7EC4 CONSTANT RKBINS
6906 CONSTANT RKCOUNT
64A CONSTANT RKEPOCH
CODE RKGRID \ it has moved, and that is all: what BLOCKS_REBUILD would do. If one of its blocks has come into a new field of 128 x 64: BLOCKS_REBUILD does it.
  \ A field that it has left stays marked until then: a mark says only that a look at the blocks is needed
  lda RKVALID
  beq full
  lda #4
  sta RKLEFT
  lda H_BLOCKCOUNT
  asl a
  asl a
  tax
part: dex
  dex
  dex
  dex
  lda H_BLOCKS+3,x
  asl a
  asl a
  sta MT
  lda H_BLOCKS+2,x
  rol a
  rol a
  rol a
  and #3
  ora MT
  sta MT
  lda H_BLOCKS,x
  asl a
  lda H_BLOCKS+1,x
  rol a
  tay
  lda MBIT,y
  ldy MT
  and RKBINS,y
  beq full
  txa
  lsr a
  lsr a
  and #7
  tay
  lda MBIT,y
  sta MT
  txa
  .rep 5
  lsr a
  .end
  tay
  lda H_BLOCKS,x
  ora H_BLOCKS+2,x
  and #15
  beq on
  lda MCROOKED,y
  and MT
  bne next
  inc RKCOUNT
  bne turn
on: lda MCROOKED,y
  and MT
  beq next
  dec RKCOUNT
turn: lda MCROOKED,y
  eor MT
  sta MCROOKED,y
next: dec RKLEFT
  bne part
  inc RKEPOCH
  bne e
  inc RKEPOCH+1
e: lda #0               \ BL-MOVE of item-altar.fth: nothing more to do
  sta BLMOVED
full: rts
END-CODE
CODE RKBYHIM \ carry set: one of its blocks is within 80 of where the hero listed the blocks near him, H_NEARBY of hero.fth, or within 16 of that
  ldx #0
axis: sec
  lda MXL,x
  sbc H_NEAR_X,x
  tay
  lda MXL+1,x
  sbc H_NEAR_X+1,x
  beq right
  cmp #$FF
  bne far
  cpy #160
  bcs in
far: clc
  rts
right: cpy #81
  bcs far
in: txa
  bne near
  ldx #2
  bne axis
near: sec
  rts
END-CODE
CODE BOULDER_MOVE
  lda H_BLOCKCOUNT
  sec
  sbc #4
  sta H_BLOCKCOUNT
  lda #0
  sta BLMOVED
  jsr RKEDGES
  jsr RKBYHIM
  php
  ldy BLVX
  lda BLVX+1
  jsr pixels
  sta RKDX
  ldy BLVY
  lda BLVY+1
  jsr pixels
  sta RKDY
  jsr RKNEAR
  jsr RKCRUSH
  lda BLMOVED
  beq kept
  lda #1               \ the map is not what it was: the hero, the creatures and the traps look again
  sta MDIRTY
  sta H_DIRTY
  sta H_NEAR_DIRTY
  sta H_COL_DIRTY
  lda #0
  sta H_WIN_SAFE
  sta RKVALID
  jsr RKNEAR
kept:
  lda RKDX
  ldx #0
  jsr RKFREE
  ldx #0
  jsr RKMOVE
  lda EDS
  cmp EDN
  beq free
  lda BLVX+1           \ it bounces: half the speed, rounded up, the other way
  bmi wasleft
  jsr half
  sec
  lda #0
  sbc BLVX
  sta BLVX
  lda #0
  sbc BLVX+1
  sta BLVX+1
  jmp free
wasleft: jsr negx
  jsr half
free: lda RKDY
  ldx #2
  jsr RKFREE
  ldx #2
  jsr RKMOVE
  jsr RKSIDES
  clc                  \ 0.6, at most 8
  lda BLVY
  adc #154
  sta BLVY
  lda BLVY+1
  adc #0
  sta BLVY+1
  bmi rises
  cmp #8
  bcc falls
  lda #8
  sta BLVY+1
  lda #0
  sta BLVY
  beq falls
rises: lda #$FF
  ldx #2
  jsr RKFREE
  lda EDS
  bne falls
  sec                  \ against the ceiling: 0.8 of it, down
  lda #0
  sbc BLVY
  tay
  lda #0
  sbc BLVY+1
  ldx #8
  jsr RKTIMES
  lda #10
  jsr RKDIV
  lda RKQ
  sta BLVY
  lda RKQ+1
  sta BLVY+1
falls: lda #1
  ldx #2
  jsr RKFREE
  lda EDS
  beq floor
  jmp ends
floor: lda BLVY+1      \ more than 3: 0.3 of it, up
  bmi rest
  cmp #3
  bcc rest
  bne hops
  ldy BLVY
  beq rest
hops: ldy BLVY
  ldx #3
  jsr RKTIMES
  lda #10
  jsr RKDIV
  sec
  lda #0
  sbc RKQ
  sta BLVY
  lda #0
  sbc RKQ+1
  sta BLVY+1
  jmp rolls
rest: lda #0
  sta BLVY
  sta BLVY+1
rolls: jsr RKROLLS
ends: jsr RKNUDGE
  clc
  lda MXL
  adc #14
  sta BLX
  lda MXH
  adc #0
  sta BLX+1
  clc
  lda MYL
  adc #16
  sta BLY
  lda MYH
  adc #0
  sta BLY+1
  jsr RKHERO
  jsr RKBODY
  jsr RKBYHIM
  lda #0
  rol a
  sta RKLEFT
  pla
  and #1
  ora RKLEFT           \ near him, before or now
  sta RKSTOP
  lda BLMOVED
  beq same
  jsr RKGRID
  lda MDIRTY
  bne more
  lda #$80             \ only the boulder: MCHANGED in mobs.fth, TCHANGED in mobs-traps.fth
  sta MDIRTY
more: lda RKSTOP
  beq same
  sta H_NEAR_DIRTY     \ his window holds cells only
  sta H_COL_DIRTY
same: rts
half: lda BLVX
  clc
  adc #1
  sta BLVX
  lda BLVX+1
  adc #0
  lsr a
  sta BLVX+1
  ror BLVX
  rts
negx: sec
  lda #0
  sbc BLVX
  sta BLVX
  lda #0
  sbc BLVX+1
  sta BLVX+1
  rts
pixels: cpy #0          \ whole pixels
  beq none
  jmp MPIXELS
none: rts
END-CODE
DECIMAL
