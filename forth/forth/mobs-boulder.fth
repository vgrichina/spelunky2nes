\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-boulder.fth: the boulder of the idol, the same as moveBoulder() of reference/world.js. PRG bank 24, behind the first part of mobs.fth.
\ To all others its body of 28 x 32 is four push blocks of 16 x 16 that overlap, always the last four of H_BLOCKS.
\ While it moves they are taken out, so it never meets itself.
HEX
FAST-WORDS mobs-boulder.fth
FAST-WORDS mobs-position.fth
FAST-WORDS mobs-rock.fth
FAST-WORDS mobs-contact.fth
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
10 CONSTANT RKB_Y
12 CONSTANT RKLEFT
37 CONSTANT RKDX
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
36 CONSTANT RK_WAS_NEAR
38 CONSTANT RK_HIT
39 CONSTANT RK_INDEX
3A CONSTANT RK_TRAVEL
35 CONSTANT RKNUM      \ how many push blocks are near, and 4 * their numbers in the creatures' room for the same, free between their steps.
\ In reach they are at most 20: that many of 16 x 16 fit side by side into 76 x 86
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
CODE RKCOL \ low byte of MT:MT2 divided by 16
  lda MT
  .rep 4
  lsr MT2
  ror a
  .end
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
CODE RK_BREAK \ break the cell at RKC, RKR
  lda RKC
  sta $7210
  lda RKR
  sta $7211
  lda #$9D
  ldy #$F6
  jmp (BLBREAK)
END-CODE
CODE RK_DROP \ remove the block at offset CNOW
  lda CNOW
  sta $7210
  lda #$9D
  ldy #$F3
  jmp (BLDROP)
END-CODE
CODE RKBODY
  .fast ROCK-BODY r3-mobs-boulder.fth rts
END-CODE
CODE RKBUILD
  .fast BOULDER-PARTS r3-mobs-boulder.fth rts
END-CODE
LIST: BOULDER_BIRTH \ BLX, BLY: a new one, at rest
  0 DUP BLVX ! DUP BLVY ! BLROLL C! RKBUILD ;
CODE RKNEGATE
  .fast ROCK-REVERSE mobs-boulder.fth rts
END-CODE
CODE RKHEADLEFT \ carry set if the hero is left of the boulder's middle
  .fast ROCK-HEAD-DIRECTION r3-mobs-boulder.fth cmp #1
  rts
END-CODE
7ED4 CONSTANT RKVALID  \ DYN_GRID_VALID, DYN_GRID, OFFGRID_COUNT and GRID_EPOCH of the engine. OFFGRID_BITS is MCROOKED
7EC4 CONSTANT RKBINS
6906 CONSTANT RKCOUNT
64A CONSTANT RKEPOCH
CODE RKGRID
  .fast ROCK-UPDATE-GRID r3-mobs-boulder.fth rts
END-CODE
CODE RKHALF \ round BLVX / 2 up, with nonnegative input
  lda BLVX
  clc
  adc #1
  sta BLVX
  lda BLVX+1
  adc #0
  lsr a
  sta BLVX+1
  ror BLVX
  rts
END-CODE
CODE RKPIXELS \ A, Y = speed high, low. A = signed whole pixels this step.
  cpy #0
  beq whole
  jmp MPIXELS
whole: rts
END-CODE
CODE BOULDER_MOVE
  .fast BOULDER-STEP r3-mobs-boulder.fth rts
END-CODE
DECIMAL
