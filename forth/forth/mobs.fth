\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs.fth: the creatures of the mines, step by step the same as reference/creatures.js.
\ It fills a PRG bank of its own at C000 and calls nothing outside; entries at the bank's end, see mobs-call.fth.
\ Snake, bat and spiders are here, in bank 15, with the loop over all creatures. The others are in bank 16: mobs-big.fth
\ and mobs-traps.fth, behind a copy of this file's first part, which forth/mobs.sh cuts at the line with ===.
\ Tables: compiler/mobs-tables.js, which also explains the masks. Run after the hero's step and WAKE-OBJECTS.
\
\ How a step goes: every creature keeps what is solid in the 4x4 cells around it as 16 bits. It looks at the map
\ again only when its origin enters another cell or the map has changed; all other questions are an AND.
\ Push blocks that lie on the grid are painted into those bits. The others are rectangles in a short list; what is near
\ enough of them stops the move once per axis and adds its contacts.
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
26 CONSTANT MRI        \ place in MORDER: the next one, end
28 CONSTANT MN0
29 CONSTANT MFATE      \ 0 stays, 1 gone, 2 goes to the end of the order
2A CONSTANT MNB         \ blocks off the grid that are near, and the number of the box
2B CONSTANT MSAVE
2C CONSTANT MAX        \ bat: distances and their signs
2D CONSTANT MAY
2C CONSTANT MABX       \ the same two for forth/stitch, where MAX is a word
2D CONSTANT MABY
2E CONSTANT MSGX
2F CONSTANT MSGY
30 CONSTANT MBI
32 CONSTANT MQX
32 CONSTANT MREST      \ only in MMOVE: pixels still to go after this piece
36 CONSTANT MC0
37 CONSTANT MC1
38 CONSTANT MR0
39 CONSTANT MR1
3A CONSTANT MI
3B CONSTANT MJ
\ Motion reuses the geometry scratch before hero contact is measured.
15 CONSTANT M_SPEED
16 CONSTANT M_FRACTION
18 CONSTANT M_GAP_ALONG
38 CONSTANT M_GAP_ACROSS
15 CONSTANT M_GAP_FRONT
3B CONSTANT M_GAP_BACK
3A CONSTANT M_GAP_XOR
15 CONSTANT M_GAP_ADD
2C CONSTANT M_AXIS       \ zero for x, one for y
2D CONSTANT M_BACKWARD
2E CONSTANT M_LIMIT
2F CONSTANT M_DELTA
3A CONSTANT M_MAP_HIGH
3B CONSTANT M_MAP_LOW
15 CONSTANT M_MAP_BITS

\ --- between steps: 7000-718F, behind LOOK of 42 rows, CONTRACTS.md. KIND of 55 rows needs the place where they were ---
7000 CONSTANT MNBX     \ low bytes of x and y of those near, up to 12: more do not fit around a creature
700C CONSTANT MNBY
7018 CONSTANT MEPOCH   \ CREATURE_EPOCH when we last looked for new ones
7019 CONSTANT MCAVES   \ how many cavemen the level's list has, up to 8, and their numbers in THINGS
701A CONSTANT MCAVE
7024 CONSTANT TDIRTY   \ for the traps: the map has changed. More of theirs: mobs-traps.fth
7030 CONSTANT MORDER   \ slots of the creatures in the order in which they were made
7106 CONSTANT MBLKCOL  \ per column, 0-42, and row, 0-55: which push blocks may be near, block n as bit n & 7. Behind LOOK of 42 rows
7131 CONSTANT MBLKROW
716A CONSTANT MOFF     \ places in H_BLOCKS of those off the grid, up to 38: no level of 5,600 had more than 18 push blocks, but Olmec is 16 of them
70D8 CONSTANT MCOUNT
70D9 CONSTANT MDIRTY   \ set it when a cell or a push block has changed
70DA CONSTANT MRANDOM  \ x and w, 4 bytes: the random numbers of play
70DE CONSTANT MUNAL    \ how many are in MOFF
70DF CONSTANT MSPIKES  \ not 0: the hero wears spike shoes
6907 CONSTANT MCROOKED \ from the engine: bit n & 7 of byte n / 8: push block n is off the grid

\ --- fields. OFL bit 3: known here. OSTATUS bit 1, set by the engine too: look at the map again ---
OXF CONSTANT MSTAT     \ status as in the reference
OTIMERL CONSTANT MTIME \ counter
OWIDTH CONSTANT MWIN0
OHEIGHT CONSTANT MWIN1 \ OFACE: 1 right, 0 left

\ OEXTRA of a caveman: bits 0-2 steps until he looks out again, bit 5 fatal spear wound, bit 6 lies still, bit 7 has bounced.
\ OEXTRA of a shopkeeper: bits 0-2 kind of his shop, 1-7, 0 the one with the ankh; bits 3-5 his number, bits 6 and 7 as above.
\ MOBS_INIT puts both into the fourth byte of the thing, and there bit 6: he guards the exit.
\ Fourth byte of a thing: bit 7 it has been made, bit 6 a caveman that attacks from the start
E0 CONSTANT MT_SPIDER  \ not among the things of a level
E1 CONSTANT MT_GIANT
E2 CONSTANT MT_SKELETON
E3 CONSTANT MT_GHOST
E4 CONSTANT MT_SIGHT
E5 CONSTANT MT_WEBBALL
E6 CONSTANT MT_BULLET
EE CONSTANT MT_ARROW
\ --- a level has at most one shopkeeper, damsel and giant spider, so what only they have is here, after the items' $71EF ---
71D8 CONSTANT MHOLDS   \ of the items' code: slot of what the hero holds, FFFF nothing
71F0 CONSTANT MSQUIRT  \ giant spider: steps until it may spit again, 2 bytes
71F2 CONSTANT MRESTX   \ ghost: parts of a pixel
71F3 CONSTANT MRESTY
\ In arrays of eight bytes, one per shopkeeper, by his number: the black market has seven of them, and a guard at its exit makes eight
7AC2 CONSTANT MHITG    \ steps until a whip hurts again: giant spider, damsel, shopkeepers
7AC3 CONSTANT MHITD
7AC4 CONSTANT MHITS
7ED8 CONSTANT MKTURN   \ shopkeeper: steps until he may turn, and shoot, again. Before he is made: his column and row in the level, row with bit 7
7C98 CONSTANT MKFIRE
71F7 CONSTANT MFORSALE \ not 0: the damsel is for sale. The items' code takes it away
71F8 CONSTANT MRESCUED \ counts damsels at the exit
71F9 CONSTANT MEXITX   \ middle of the exit, 2 bytes each, set after MOBS-INIT. FFFF: no exit
71FB CONSTANT MEXITY
71FD CONSTANT MWEBS    \ how many cells have become webs in this step, and their columns and rows: to be drawn by the game
71FE CONSTANT MWEBCOL  \ 2
7200 CONSTANT MWEBROW  \ 2
\ Bit n belongs to shopkeeper n. After a theft there is one more, the guard at the exit.
7202 CONSTANT MKALL    \ those of the level
7203 CONSTANT MKMADE   \ those that the engine has made
7204 CONSTANT MKGUN    \ he has his shotgun
7205 CONSTANT MKANGRY  \ he has been angry once. 0: nobody has
7206 CONSTANT MKSHOP   \ set by the items' code with MCOST: the one who will follow him, as he holds something unpaid in his shop, or 0
7207 CONSTANT MTHIEF   \ kept from level to level by the game: how much he is wanted, and that he has killed a shopkeeper
7208 CONSTANT MMURDER
7209 CONSTANT MCOST    \ set by the items' code: 0, or 1 what the hero holds is not paid, or $81 and he is in the shopkeeper's shop: sameShop()
720A CONSTANT MVOID    \ set here: nothing is for sale any more. The items' code takes its prices away
721E CONSTANT MGEMWAY  \ address of the items' ITEM_DIAMOND_SLOT, set after MOBS-INIT, or 0: then the ghost changes a gem itself
7210 CONSTANT MP0      \ what the words for others are given, 6 bytes, see mobs-call.fth
7211 CONSTANT MP1
7212 CONSTANT MP2
7213 CONSTANT MP3
7214 CONSTANT MP4
7215 CONSTANT MP5
7025 CONSTANT MGONE    \ some have type $FF: killed by another in the middle of a step
702E CONSTANT MFLY     \ someone stunned may be flying
720B CONSTANT MRATEAT  \ address of the engine's CREATURE_RATE, 2 bytes
720D CONSTANT MSLOWED  \ the engine's THROTTLE: not 0, those far away take turns
720E CONSTANT MTWICE   \ this one moves for two steps

\ --- random numbers ---
MRX CONSTANT IG_RANDOM
MR CONSTANT IG_R
CODE MROLL \ A and MR = the 16-bit number; X and Y stay
  .fast RANDOM-NUMBER random.fth sta MR+1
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
CODE M_WHOLE_PIXELS
  .fast WHOLE-PIXELS r3-mobs2-motion.fth rts
END-CODE
CODE MPIXELS \ A, Y = speed high, low -> A = signed pixels
  sta M_SPEED
  sty M_FRACTION
  jsr M_WHOLE_PIXELS
  lda M_SPEED
  rts
END-CODE

\ --- the map ---
CODE M_GRID_MULTIPLE \ A, Y = low and high byte of a pixel coordinate
  .rep 4
  lsr a
  .end
  ora MSIXTEEN,y
  rts
END-CODE
CODE MCELL \ MCOL, MROW of the origin
  ldy MXH
  lda MXL
  jsr M_GRID_MULTIPLE
  sta MCOL
  ldy MYH
  lda MYL
  jsr M_GRID_MULTIPLE
  sta MROW
  rts
END-CODE
36 CONSTANT M_PAINT_COL
37 CONSTANT M_PAINT_ROW
CODE M_GRID_BLOCK
  lda H_BLOCKS,x
  ora H_BLOCKS+2,x
  and #15
  bne off
  ldy H_BLOCKS+1,x
  lda H_BLOCKS,x
  jsr M_GRID_MULTIPLE
  sta M_PAINT_COL
  ldy H_BLOCKS+3,x
  lda H_BLOCKS+2,x
  jsr M_GRID_MULTIPLE
  sta M_PAINT_ROW
  sec
  rts
off: clc
  rts
END-CODE
CODE M_PAINT_BLOCK
  .fast PAINT-BLOCK r3-mobs2-map.fth rts
END-CODE
CODE MPAINT \ A = bits of blocks that may be near: those on the grid into MW0, MW1. X is lost
  sta MJ
  sta MI
  ldy #0
  beq loop
eight: tya             \ none left of these eight
  and #$F8
  clc
  adc #8
  tay
  lda MI
  sta MJ
loop: cpy H_BLOCKCOUNT
  bcs end
step: lsr MJ
  bcs hit
  beq eight
  iny
  bne step
hit: cpy H_BLOCKCOUNT
  bcs end
  tya
  asl a
  asl a
  tax
  tya
  pha
  jsr M_PAINT_BLOCK
  pla
  tay
next: iny              \ after the last of eight MJ is 0
  tya
  and #7
  bne step
  lda MI
  sta MJ
  bne loop
end: rts
END-CODE
CODE MSEEN \ blocks into MW0, MW1; keep them; X = slot again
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
CODE MCORNER \ MP = cell (c-1, r-1)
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
  rts
END-CODE
CODE M_MAP_ROW \ fold four solid bits at (MP),y into A
  lda #16
  sta M_MAP_BITS
cell: lda (MP),y
  tax
  lda MSOLID,x
  asl a
  rol M_MAP_BITS
  iny
  bcc cell
  lda M_MAP_BITS
  rts
END-CODE
CODE M_MAP_PAIR \ fold two consecutive rows into a cache byte
  jsr M_MAP_ROW
  asl a
  asl a
  asl a
  asl a
  pha
  tya
  clc
  adc #38
  tay
  jsr M_MAP_ROW
  pla
  ora M_MAP_BITS
  rts
END-CODE
CODE M_MAP_COLUMN \ fill the two open bits in each cache byte
  lda (MP),y
  tax
  lda MSOLID,x
  and M_MAP_HIGH
  sta M_MAP_BITS
  tya
  clc
  adc #42
  tay
  lda (MP),y
  tax
  lda MSOLID,x
  and M_MAP_LOW
  ora M_MAP_BITS
  rts
END-CODE
CODE M_MAP_COLUMNS
  jsr M_MAP_COLUMN
  ora MW0
  sta MW0
  tya
  clc
  adc #42
  tay
  jsr M_MAP_COLUMN
  ora MW1
  sta MW1
  jmp MSEEN
END-CODE
CODE MLOOK \ rebuild the 4-by-4 cache
  jsr MCORNER
  ldy #0
  jsr M_MAP_PAIR
  sta MW0
  ldy #84
  jsr M_MAP_PAIR
  sta MW1
  jmp MSEEN
END-CODE
CODE MLOOKR
  jsr MCORNER
  lda MW0
  asl a
  and #$EE
  sta MW0
  lda MW1
  asl a
  and #$EE
  sta MW1
  lda #$10
  sta M_MAP_HIGH
  lda #1
  sta M_MAP_LOW
  ldy #3
  jmp M_MAP_COLUMNS
END-CODE
CODE MLOOKL
  jsr MCORNER
  lda MW0
  lsr a
  and #$77
  sta MW0
  lda MW1
  lsr a
  and #$77
  sta MW1
  lda #$80
  sta M_MAP_HIGH
  lda #8
  sta M_MAP_LOW
  ldy #0
  jmp M_MAP_COLUMNS
END-CODE
CODE MLOOKD
  jsr MCORNER
  .rep 4
  asl MW1
  rol MW0
  .end
  ldy #126
  jsr M_MAP_ROW
  ora MW1
  sta MW1
  jmp MSEEN
END-CODE
CODE MLOOKU
  jsr MCORNER
  .rep 4
  lsr MW0
  ror MW1
  .end
  ldy #0
  jsr M_MAP_ROW
  asl a
  asl a
  asl a
  asl a
  ora MW0
  sta MW0
  jmp MSEEN
END-CODE
CODE MNEAR \ list the blocks off the grid that a move or a question of this step could meet
  stx MSX
  lda #0
  sta MNB
  ldy MUNAL
  lda $05E5             \ OLMEC_RASTER. Only the tall room maps the body helper.
  beq loop
  lda #$D9
  sta $5115
  jsr $BD00
  ldx #$81
  stx $5115
  tya
  beq counted
loop: ldx MOFF-1,y
  lda H_BLOCKS,x       \ compare the low byte to supply the borrow into the high byte
  cmp MXL
  lda H_BLOCKS+1,x
  sbc MXH
  beq right
  cmp #$FF
  bne next
  sec
  lda H_BLOCKS,x
  sbc MXL
  cmp #256-MNXLO
  bcc next
  bcs testy
right: sec
  lda H_BLOCKS,x
  sbc MXL
  cmp #MNXW-MNXLO
  bcs next
testy: lda H_BLOCKS+2,x
  cmp MYL
  lda H_BLOCKS+3,x
  sbc MYH
  beq below
  cmp #$FF
  bne next
  sec
  lda H_BLOCKS+2,x
  sbc MYL
  cmp #221
  bcc next
  bcs near
below: sec
  lda H_BLOCKS+2,x
  sbc MYL
  cmp #MNYHI
  bcs next
near: sty MT2
  ldy MNB
  cpy #12
  bcs full
  lda H_BLOCKS,x
  sta MNBX,y
  lda H_BLOCKS+2,x
  sta MNBY,y
  inc MNB
full: ldy MT2
next: dey
  bne loop
counted: lda MNB
  beq done
  lda MBOX
  .rep 4
  lsr a
  .end
  sta MBI
done: ldx MSX
  rts
END-CODE
CODE MLOAD \ load the box and map cache for this move
  sta MBOX
  .fast LOAD-MOVEMENT r3-mobs2-motion.fth rts
END-CODE

\ --- blocks off the grid, as rectangles. Low bytes are enough: they are near ---
CODE M_BLOCK_GAP \ MD = distance in pixels. Iterate nearby rectangles backwards.
  ldy MNB
  dey
loop: lda MT2
  sec
  sbc (M_GAP_ACROSS),y
  cmp MC0
  bcs next
  lda (M_GAP_ALONG),y
  eor M_GAP_XOR
  clc
  adc M_GAP_ADD
  bmi overlap
  cmp MD
  bcs next
  sta MD
  bcc next
overlap: cmp #$F1
  bcs stop
next: dey
  bpl loop
  rts
stop: lda #0
  sta MD
  rts
END-CODE
CODE M_CLIP_RULE
  .fast CLIP-BLOCKS r3-mobs2-motion.fth rts
END-CODE
CODE M_CLIP_BLOCKS
  lda #>MNBX
  sta M_GAP_ALONG+1
  sta M_GAP_ACROSS+1
  ldx MSX
  jsr M_CLIP_RULE
  lda MD
  rts
END-CODE
CODE MCLIPX \ compatibility entry for area movement
  stx MSX
  sta MD
  ldx MBI
  lda MYL
  clc
  adc MKB,x
  sta MT2
  lda MKH,x
  sta MC0
  lda MXL
  clc
  adc MKR,x
  sta M_GAP_FRONT
  lda MXL
  clc
  adc MKL,x
  sta M_GAP_BACK
  lda #<MNBX
  sta M_GAP_ALONG
  lda #<MNBY
  sta M_GAP_ACROSS
  jmp M_CLIP_BLOCKS
END-CODE
CODE MCLIPY \ compatibility entry for area movement
  stx MSX
  sta MD
  ldx MBI
  lda MXL
  clc
  adc MKC,x
  sta MT2
  lda MKW,x
  sta MC0
  lda MYL
  clc
  adc MKD,x
  sta M_GAP_FRONT
  lda MYL
  clc
  adc MKU,x
  sta M_GAP_BACK
  lda #<MNBY
  sta M_GAP_ALONG
  lda #<MNBX
  sta M_GAP_ACROSS
  jmp M_CLIP_BLOCKS
END-CODE
CODE MLEAN \ add the contacts with them
  stx MSX
  ldx MBI
  clc
  lda MYL
  adc MKB,x
  sta MT2
  clc
  lda MXL
  adc MKC,x
  sta MT
  lda MKH,x
  sta MC0
  lda MKW,x
  sta MC1
  ldy MNB
loop: lda MT2
  sec
  sbc MNBY-1,y
  cmp MC0
  bcs over
  lda MT               \ right edge - block: -1 .. 14
  sec
  sbc MNBX-1,y
  tax
  inx
  cpx #16
  bcs notright
  ldx #1
  stx MCR
notright: sec          \ left edge - 1 - block: 0 .. 15, that is right edge - block: width .. width + 15
  sbc MC1
  clc
  adc #15
  cmp #16
  bcs over
  lda #1
  sta MCL
over: lda MT
  sec
  sbc MNBX-1,y
  cmp MC1
  bcs next
  lda MT2
  sec
  sbc MNBY-1,y
  tax
  inx
  cpx #16
  bcs notbottom
  ldx #1               \ a block inside the body touches both
  stx MCB
notbottom: sec
  sbc MC0
  clc
  adc #15
  cmp #16
  bcs next
  lda #1
  sta MCT
next: dey
  bne loop
  ldx MSX
  rts
END-CODE
CODE MPOINT \ A, Y = offsets of a pixel from the origin: carry set if in one of them. X stays
  clc
  adc MXL
  sta MT
  tya
  clc
  adc MYL
  sta MT2
  ldy MNB
  beq no
loop: lda MT
  sec
  sbc MNBX-1,y
  cmp #16
  bcs next
  lda MT2
  sec
  sbc MNBY-1,y
  cmp #16
  bcc yes
next: dey
  bne loop
no: clc
  rts
yes: sec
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
CODE MCUT \ A = signed motion on entry, then one piece; MREST = what is left
  cmp #$80
  bcs neg
  sbc #MMOST-1         \ carry is clear
  ldy #MMOST
  bne set
neg: sbc #MLEAST
  ldy #MLEAST
set: sta MREST
  tya
  rts
END-CODE
CODE MMORE \ return the remaining motion, listing blocks near this piece
  lda MUNAL        \ the next piece: which blocks are near there
  beq m
  jsr MNEAR
m: ldy #0
  lda MREST            \ its flags stay
  sty MREST
  rts
END-CODE
CODE M_COLUMNS
  ldy MFX
  lda MW0
  and MCM,y
  sta MV0
  lda MW1
  and MCM,y
  sta MV1
  rts
END-CODE
CODE M_TOP \ Y = MFY: what touches the top, in MCT and A
  lda MV0
  and MRU0,y
  sta MCT
  lda MV1
  and MRU1,y
  ora MCT
  sta MCT
  rts
END-CODE
CODE M_BOTTOM \ Y = MFY: what touches the bottom, in MCB and A
  lda MV0
  and MRD0,y
  sta MCB
  lda MV1
  and MRD1,y
  ora MCB
  sta MCB
  rts
END-CODE
CODE M_WALL \ nearest tile, with the current cross-section of the body: zero flag clear if there is one
  lda M_AXIS
  bne vertical
  ldy MFX
  lda M_BACKWARD
  bne left
  lda MB
  and MRM,y
  rts
left: lda MB
  and MLM,y
  rts
vertical: ldy MFY
  lda M_BACKWARD
  beq down
  jmp M_TOP
down: jmp M_BOTTOM
END-CODE
CODE M_EDGE \ gap to the second tile, capped at the size of this piece
  lda M_AXIS
  bne vertical
  ldy MFX
  lda M_BACKWARD
  bne left
  lda MB
  and MRN,y
  beq done
  lda MDR,y
  bne cap
left: lda MB
  and MLN,y
  beq done
  lda MDL,y
  bne cap
vertical: ldy MFY
  lda M_BACKWARD
  bne up
  lda MV1
  and MRE,y
  beq done
  lda MDD,y
  bne cap
up: lda MV0
  and MRV,y
  beq done
  lda MDU,y
cap: cmp M_DELTA
  bcs done
  sta M_DELTA
done: rts
END-CODE
CODE M_POSITION \ M_DELTA pixels along the axis
  lda M_AXIS
  bne vertical
  ldy MFX
  lda M_BACKWARD       \ 0 or 128: backwards is adding the complement and one
  asl a
  lda M_DELTA
  bcc hp
  eor #$FF
hp: adc MXL
  sta MXL
  sta OXL,x
  bit M_BACKWARD
  bmi hb
  bcc hs
  inc MXH
  inc OXH,x
  bcs hs
hb: bcs hs
  dec MXH
  dec OXH,x
hs: and #15
  ora MBOX
  sta MFX
  cpy MFX           \ into another cell?
  bit M_BACKWARD
  bmi hl
  bcc done
  jsr MLOOKR
  jmp MBESIDE
hl: bcs done
  jsr MLOOKL
  jmp MBESIDE
vertical: ldy MFY
  lda M_BACKWARD       \ 0 or 128: backwards is adding the complement and one
  asl a
  lda M_DELTA
  bcc vp
  eor #$FF
vp: adc MYL
  sta MYL
  sta OYL,x
  bit M_BACKWARD
  bmi vb
  bcc vs
  inc MYH
  inc OYH,x
  bcs vs
vb: bcs vs
  dec MYH
  dec OYH,x
vs: and #15
  ora MBOX
  sta MFY
  cpy MFY           \ into another cell?
  bit M_BACKWARD
  bmi vl
  bcc done
  jsr MLOOKD
  jmp M_COLUMNS
vl: bcs done
  jsr MLOOKU
  jmp M_COLUMNS
done: rts
END-CODE
CODE M_HORIZONTAL_CONTACTS
ldy MFX
  lda MB
  and MLM,y
  sta MCL
  lda MB
  and MRM,y
  sta MCR
  rts
END-CODE
CODE M_VERTICAL_CONTACTS
  ldy MFY
  jsr M_TOP
  jmp M_BOTTOM
END-CODE
CODE M_CUT_PIECE
  .fast CUT-PIECE r3-mobs2-motion.fth rts
END-CODE
CODE M_AXIS_MOVE
  .fast ADVANCE-AXIS r3-mobs2-motion.fth rts
END-CODE
CODE MSLIDE \ move only in x, leaving the vertical contacts alone
  .fast SLIDE-X r3-mobs2-motion.fth rts
END-CODE
CODE MMOVE \ move in x, then y, then sample the contacts
  .fast MOVE-XY r3-mobs2-motion.fth rts
END-CODE
CODE MSTEPS \ move twice if the last step was skipped
  .fast MOVE-ONCE-OR-TWICE r3-mobs2-motion.fth rts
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
CODE MCRUSHED
  .fast CHECK-MIDDLE r3-mobs2-contact.fth lda MT
  lsr a
  rts
END-CODE
CODE MCENTRE \ the same, or something deadly at (x+8, y+16) and faster than 2 pixels
  jsr MCRUSHED
  bcs out
  lda OVYL,x           \ more than 2.0
  cmp #1
  lda OVYH,x
  bmi alive
  sbc #2
  bcc alive
  jsr MCORNER
  ldy #85              \ cell of (x+8, y+16)
  lda MFX
  and #8
  beq d0
  iny
d0: lda (MP),y
  tay
  lda MLETHAL,y
  beq alive
  lda OHP,x
  beq spiked
  bmi spiked
  lda OTYPE,x
  cmp #MT_SHOPKEEPER   \ oShopkeeper counts his death without reading countsAsKill
  beq spiked
  sec
  ror OTIMERH,x        \ CWAIT bit 7: nobody's kill, oEnemy 3_0
spiked: sec            \ compiler/area-beasts.js puts the way to FX_BLOODY here: spikes get red, unless he has no blood
  rts
  .rep 5
  .byte 0
  .end
alive: clc
out: rts
END-CODE

\ --- the hero ---
CODE MDIST \ hero's place minus ours
  .fast HERO-DISTANCE mobs-position.fth rts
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
CODE MSTOMP
  .fast HERO-BOUNCES r3-mobs2-contact.fth rts
END-CODE
16 CONSTANT M_HERO_HURT
CODE MHURT \ carry set if the hero took the hit
  .fast HERO-TAKES-HIT r3-mobs2-contact.fth lda M_HERO_HURT
  lsr a
  rts
END-CODE
CODE MOVERLAP \ carry set: the box touches that of the living hero; needs MDIST
  lda MDXL             \ first roughly: both from -32 to 31, or 63 for a wide one
  clc
  adc #32
  tay
  lda MDXH
  adc #0
  bne far
  cpy #MROUGH
  bcs far
  lda MDYL
  adc #32
  tay
  lda MDYH
  adc #0
  bne far
  cpy #MROUGH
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
  sec
  rts
far: clc
  rts
END-CODE
CODE MLESS \ OHP - MT after a stomp, no lower than -128; carry set: none below 0
  lda OHP,x
  sec
  sbc MT
  bcs lives            \ no lower than -128, as ALESS
  bmi lives
  lda #$80
lives: sta OHP,x
  rts
END-CODE
CODE MTOUCH \ touch() for snake, bat, spiders and skeleton; needs MDIST
  jsr MOVERLAP
  bcc far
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
  jsr MLESS
  beq kill
  bcs far
kill: lda #1
  sta MFATE
far: rts
side: jmp MHURT
END-CODE
CODE MMEET \ MDIST and MTOUCH, but most are too far away in x already
  sec
  lda H_X
  sbc MXL
  sta MDXL
  tay
  lda H_X+1
  sbc MXH
  sta MDXH
  beq right
  cmp #$FF
  bne far
  cpy #$E0
  bcs near
far: rts
right: cpy #32
  bcs far
near: sec
  lda H_Y
  sbc MYL
  sta MDYL
  lda H_Y+1
  sbc MYH
  sta MDYH
  jmp MTOUCH
END-CODE

\ --- for several of them ---
CODE MFEET \ blocks off the grid at the pixels (-1, 0), (16, 0), (-1, 16), (16, 16) into their cells
  stx MSX
  ldy #$44
  lda MFX
  and #15
  bne l
  ldy #$88
l: sty MJ              \ column of x - 1
  ldy MNB
loop: lda MYL
  sec
  sbc MNBY-1,y
  ldx #$0F             \ 0 .. 15: beside, row of y
  cmp #16
  bcc row
  cmp #$F0             \ -16 .. -1: row of y + 16
  bcc next
  ldx #$F0
row: stx MT
  lda MXL
  sec
  sbc MNBX-1,y
  beq next
  ldx MJ
  cmp #17              \ 1 .. 16
  bcc hit
  ldx #$22
  cmp #$F0             \ -16 .. -1
  bcc next
hit: txa
  and MT
  bit MT
  bmi below
  ora MW0
  sta MW0
  bne next
below: ora MW1
  sta MW1
next: dey
  bne loop
  ldx MSX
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
