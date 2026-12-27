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
26 CONSTANT MRI        \ place in MORDER: read, write, end
27 CONSTANT MWI
28 CONSTANT MN0
29 CONSTANT MFATE      \ 0 stays, 1 gone, 2 goes to the end of the order
2A CONSTANT MNB         \ blocks off the grid that are near, and the number of the box
2B CONSTANT MSAVE
2C CONSTANT MAX        \ bat: distances and their signs
2D CONSTANT MAY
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
  lda MCLASS,y         \ MFRAC again, but this is the usual one
  tay
  lda H_TIME
  and MCMASK,y
  bne whole
  lda MCODD,y
  bmi more
  sty MT2
  tay
  lda H_PHASES,y
  bne whole
  ldy MT2
  lda MCODD2,y
  bmi more
  tay
  lda H_PHASES,y
  beq more
whole: lda MT
  rts
more: lda MT
  clc
  adc #1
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
  ldy MXH
  lda MXL
  lsr a
  lsr a
  lsr a
  lsr a
  ora MSIXTEEN,y
  sta MCOL
  ldy MYH
  lda MYL
  lsr a
  lsr a
  lsr a
  lsr a
  ora MSIXTEEN,y
  sta MROW
  rts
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
CODE MLOOK \ shift the solid bits of four rows into the two cached bytes
  jsr MCORNER
  ldy #0
  .rep 3
  lda (MP),y
  tax
  lda MSOLID,x
  asl a
  rol MW0
  iny
  .end
  lda (MP),y
  tax
  lda MSOLID,x
  asl a
  rol MW0
  ldy #42
  .rep 3
  lda (MP),y
  tax
  lda MSOLID,x
  asl a
  rol MW0
  iny
  .end
  lda (MP),y
  tax
  lda MSOLID,x
  asl a
  rol MW0
  ldy #84
  .rep 3
  lda (MP),y
  tax
  lda MSOLID,x
  asl a
  rol MW1
  iny
  .end
  lda (MP),y
  tax
  lda MSOLID,x
  asl a
  rol MW1
  ldy #126
  .rep 3
  lda (MP),y
  tax
  lda MSOLID,x
  asl a
  rol MW1
  iny
  .end
  lda (MP),y
  tax
  lda MSOLID,x
  asl a
  rol MW1
  jmp MSEEN
END-CODE
\ The origin has gone into the next cell: 12 of the 16 are known, read 4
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
  ldy #3
  lda (MP),y
  tax
  lda MSOLID,x
  and #$10
  ora MW0
  sta MW0
  ldy #45
  lda (MP),y
  tax
  lda MSOLID,x
  and #$1
  ora MW0
  sta MW0
  ldy #87
  lda (MP),y
  tax
  lda MSOLID,x
  and #$10
  ora MW1
  sta MW1
  ldy #129
  lda (MP),y
  tax
  lda MSOLID,x
  and #$1
  ora MW1
  sta MW1
  jmp MSEEN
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
  ldy #0
  lda (MP),y
  tax
  lda MSOLID,x
  and #$80
  ora MW0
  sta MW0
  ldy #42
  lda (MP),y
  tax
  lda MSOLID,x
  and #$8
  ora MW0
  sta MW0
  ldy #84
  lda (MP),y
  tax
  lda MSOLID,x
  and #$80
  ora MW1
  sta MW1
  ldy #126
  lda (MP),y
  tax
  lda MSOLID,x
  and #$8
  ora MW1
  sta MW1
  jmp MSEEN
END-CODE
CODE MLOOKD
  jsr MCORNER
  .rep 4
  asl MW1
  rol MW0
  .end
  ldy #126
  lda (MP),y
  tax
  lda MSOLID,x
  and #$8
  ora MW1
  sta MW1
  iny
  lda (MP),y
  tax
  lda MSOLID,x
  and #$4
  ora MW1
  sta MW1
  iny
  lda (MP),y
  tax
  lda MSOLID,x
  and #$2
  ora MW1
  sta MW1
  iny
  lda (MP),y
  tax
  lda MSOLID,x
  and #$1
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
  lda (MP),y
  tax
  lda MSOLID,x
  and #$80
  ora MW0
  sta MW0
  iny
  lda (MP),y
  tax
  lda MSOLID,x
  and #$40
  ora MW0
  sta MW0
  iny
  lda (MP),y
  tax
  lda MSOLID,x
  and #$20
  ora MW0
  sta MW0
  iny
  lda (MP),y
  tax
  lda MSOLID,x
  and #$10
  ora MW0
  sta MW0
  jmp MSEEN
END-CODE
CODE MNEAR \ list the blocks off the grid that a move or a question of this step could meet
  stx MSX
  lda #0
  sta MNB
  ldy MUNAL
  \ Olmec bounds begin
  lda $05E5             \ OLMEC_RASTER. Only the tall room maps the body helper.
  beq loop
  lda #$D9
  sta $5115
  jsr $BD00
  ldx #$81
  stx $5115
  tya
  beq counted
  \ Olmec bounds end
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
crooked: jsr MNEAR
  jmp known
look: jmp MLOOK
END-CODE

\ --- blocks off the grid, as rectangles. Low bytes are enough: they are near ---
CODE MCLIPX \ A = pixels to go in x, signed -> what is left of them, flags set
  stx MSX
  sta MD
  ldx MBI
  lda MYL              \ our lowest row - the block's highest < height + 15: side by side
  clc
  adc MKB,x
  sta MT2
  lda MKH,x
  sta MC0
  ldy MNB
  lda MD
  bmi left
  lda MXL
  clc
  adc MKR,x
  eor #$FF
  sta MT
loopr: lda MT2
  sec
  sbc MNBY-1,y
  cmp MC0
  bcs nextr
  lda MNBX-1,y         \ block - our edge = free pixels
  sec
  adc MT
  bmi touchr
  cmp MD
  bcs nextr
  sta MD
  bcc nextr
touchr: cmp #$F1
  bcs none
nextr: dey
  bne loopr
  ldx MSX
  lda MD
  rts
none: ldx MSX
  lda #0
  rts
left: eor #$FF
  clc
  adc #1
  sta MD
  lda MXL
  clc
  adc MKL,x
  sta MT
loopl: lda MT2
  sec
  sbc MNBY-1,y
  cmp MC0
  bcs nextl
  lda MT
  sec
  sbc MNBX-1,y
  bmi touchl
  cmp MD
  bcs nextl
  sta MD
  bcc nextl
touchl: cmp #$F1
  bcs none
nextl: dey
  bne loopl
  ldx MSX
  sec
  lda #0
  sbc MD
  rts
END-CODE
CODE MCLIPY \ the same in y
  stx MSX
  sta MD
  ldx MBI
  lda MXL
  clc
  adc MKC,x
  sta MT2
  lda MKW,x
  sta MC0
  ldy MNB
  lda MD
  bmi up
  lda MYL
  clc
  adc MKD,x
  eor #$FF
  sta MT
loopd: lda MT2
  sec
  sbc MNBX-1,y
  cmp MC0
  bcs nextd
  lda MNBY-1,y
  sec
  adc MT
  bmi touchd
  cmp MD
  bcs nextd
  sta MD
  bcc nextd
touchd: cmp #$F1
  bcs none
nextd: dey
  bne loopd
  ldx MSX
  lda MD
  rts
none: ldx MSX
  lda #0
  rts
up: eor #$FF
  clc
  adc #1
  sta MD
  lda MYL
  clc
  adc MKU,x
  sta MT
loopu: lda MT2
  sec
  sbc MNBX-1,y
  cmp MC0
  bcs nextu
  lda MT
  sec
  sbc MNBY-1,y
  bmi touchu
  cmp MD
  bcs nextu
  sta MD
  bcc nextu
touchu: cmp #$F1
  bcs none
nextu: dey
  bne loopu
  ldx MSX
  sec
  lda #0
  sbc MD
  rts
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
CODE MSLIDE \ horizontal motion only, including the strips crossed and blocks met
  lda #0
  sta MREST
  ldy MFY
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
clipx: jsr MCLIPX
  bne gox2
  beq xdone
partx: lda OVXH,x
  jsr MPIXELS
  beq xdone
gox: ldy MNB
  bne clipx
gox2: ldy MFX
  cmp #0
  bmi left
  cmp #MMOST+1
  bcs cutx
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
  bcc xdone
  jsr MLOOKR
  jmp crossed
cutx: jsr MCUT
  jmp gox2
morex: jsr MMORE
  jmp gox
left: cmp #MLEAST
  bcc cutx
  eor #$FF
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
  jsr MLOOKL
crossed: jsr MBESIDE
xdone: lda MREST
  bne morex
  rts
END-CODE
CODE MMOVE \ first x, then y. A long way in pieces, MMOST to the right, MLEAST to the left and up, 10 down: farther it does not see walls and blocks
  jsr MSLIDE
  ldy MFX
  lda MW0
  and MCM,y
  sta MV0
  lda MW1
  and MCM,y
  sta MV1
  lda OVYH,x
  bpl under
  jmp up
near: jmp ydone
under: ora OVYL,x
  beq near
under2: ldy MFY              \ on the floor already: nothing to work out
  lda MV0
  and MRD0,y
  bne near
  lda MV1
  and MRD1,y
  bne near
  lda MREST
  bne morey
  ldy OVYL,x
  beq wholed
  lda OVYH,x
  jsr MPIXELS
  beq near
  bne god
wholed: lda OVYH,x
god: ldy MNB
  beq god2
  jsr MCLIPY
  beq near
god2: cmp #11
  bcs cutd
  sta MD
  ldy MFY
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
  bcc moved
  jsr MLOOKD
  jmp crossy
cutd: sbc #10            \ carry is set
  sta MREST
  lda #10
  bne god2
cutu: jsr MCUT
  jmp gou2
morey: jsr MMORE
  bmi gou
  jmp god
up: ldy MFY
  lda MV0
  and MRU0,y
  bne ydone
  lda MV1
  and MRU1,y
  bne ydone
  lda MREST
  bne morey
  ldy OVYL,x
  beq wholeu
  lda OVYH,x
  jsr MPIXELS
  beq ydone
  bne gou
wholeu: lda OVYH,x
gou: ldy MNB
  beq gou2
  jsr MCLIPY
  beq ydone
gou2: cmp #MLEAST
  bcc cutu
  eor #$FF
  clc
  adc #1
  sta MD
  ldy MFY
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
  jsr MLOOKU
crossy:  ldy MFX
  lda MW0
  and MCM,y
  sta MV0
  lda MW1
  and MCM,y
  sta MV1
moved: jsr MBESIDE
  lda MREST
  beq ydone
  lda OVYH,x
  bmi up
  jmp under2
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
  lda MNB
  bne lean
  rts
lean: jmp MLEAN
END-CODE
CODE MSTEPS \ MMOVE, twice for one that was left out in the step before
  lda MTWICE
  beq once
  jsr MMOVE
once: jmp MMOVE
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
CODE MCRUSHED \ carry set: something solid at (x+8, y+8)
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
  beq off
low: lda MW1
  and #$F0
  and MT
  bne dead
off: lda MNB
  bne blocks
  clc
  rts
dead: sec
  rts
blocks: lda #8
  ldy #8
  jmp MPOINT
END-CODE
CODE MCENTRE \ the same, or something deadly at (x+8, y+16) and faster than 2 pixels
  jsr MCRUSHED
  bcc speed
  rts
speed: lda OVYH,x
  bmi alive
  cmp #2
  bcc alive
  bne deadly
  lda OVYL,x
  beq alive
deadly: jsr MCORNER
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
spiked: sec
  rts
alive: clc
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
  txa                  \ FX_STOMPED of game-particles.fth: blood
  ora #$80
  sta MSPIKES
  lda MT
  asl a
  adc MT
  sta MT
plain: lda #0
  sta H_FALL
  sta H_FALL+1
  rts
END-CODE
CODE MHURT \ the hero loses one life and is thrown 6 to the side; MDXH bit 7: he is left of the origin. Carry set: hurt
  clc
  lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne out
  lda H_HP
  sec
  sbc #1
  sta H_HP
  bcs hp
  dec H_HP+1
hp: lda #0             \ his vertical speed stays, oEnemy.gml 4_271
  sta H_VX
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
  bne hurts
dead: lda #1
  sta H_DEAD
hurts: sec
out: rts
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

\ === bank 15 only ===
\ --- snake ---
CODE MSNAKE
  lda #0
  jsr MLOAD
  jsr MSTEPS
  lda MCB              \ the usual: stands, and goes on standing
  beq falls
  lda OVYL,x
  ora OVYH,x
  bne falls
  jsr MCRUSHED
  bcs dies
  lda MNB
  bne feet
  jmp fly
falls: lda #154        \ 0.6
  jsr MFALL
  jsr MCENTRE
  bcc alive
dies: inc MFATE
  rts
alive: lda MNB
  beq quick
feet: jsr MFEET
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
touch: jmp MMEET
END-CODE

\ --- bat ---
CODE MCEILING \ not 0: solid at (x+8, y-1)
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
  bne out
  lda MNB
  bne blocks
out: rts
blocks: lda #8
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
flying: jsr MSTEPS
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
  ldy #$44             \ inside something at (x+8, y+4)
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
  lda MNB
  beq free
  lda #8
  ldy #4
  jsr MPOINT
  bcs dies
free: lda MW0              \ the cell above
  and #$40
  bne hero
  lda MNB
  beq drops
  lda #0
  ldy #$F0
  jsr MPOINT
  bcc drops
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
  bcs dies
  lda OHP,x            \ oSpider.gml:65, including damage from a tomb lord's fly
  beq dies
  bpl alive
dies: inc MFATE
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
  cmp #MT_BONES
  beq known
  cmp #MT_CAVEMAN
  beq caveman
  cmp #MT_GIANTHANG
  beq known
  cmp #MT_DAMSEL
  beq known
  cmp #MT_SHOPKEEPER
  beq known
  rts
caveman: lda OEXTRA,x
  and #$40
  beq snake
  lda #2
  sta MSTAT,x
snake: lda #$80
  sta OVXL,x
  lda #2
  sta OVXH,x
known: ldy OEXTRA,x
  lda #0
  sta OEXTRA,x
  sta MP+1
  lda OTYPE,x
  cmp #MT_DAMSEL
  bne nodamsel
  cpy #1               \ in a shop she is for sale
  bne free
  lda MKANGRY
  bne s5
  sty MFORSALE
s5: lda #5
  sta MSTAT,x
free: lda #200
  sta MTIME,x
  ldy #0
  lda #4
  bne lives
nodamsel: cmp #MT_SHOPKEEPER
  bne n0
  tya
  and #$3F
  sta OEXTRA,x
  tya
  and #$40             \ this one walks about
  beq n8
  lda #4
  sta MSTAT,x
n8: tya
  lsr a
  lsr a
  lsr a
  and #7
  tay
  lda kbit,y
  ora MKMADE
  sta MKMADE
  lda #0
  sta MKTURN,y
  sta MKFIRE,y
  lda kbit,y
  and MKANGRY
  beq n9
  lda #2
  sta MSTAT,x
n9: ldy #0
  lda #20
  bne lives
n0: ldy #1
  cmp #MT_GIANTHANG
  bne n1
  lda #10
  bne lives
n1: cmp #MT_CAVEMAN
  bne weak
  lda #3
  bne lives
weak: tya
lives: sta OHP,x
  tya
  sta OFACE,x
  stx MSX
  lda OSOURCE,x        \ made: note it in THINGS + 4 * number + 3
  sta MT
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
  ora #$80
  sta (MP),y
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
kbit: .byte 1 2 4 8 16 32 64 128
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
CODE MAROUND \ A = high, Y = low byte of a block's x or y: MC0 .. MC1 = cells -2 .. +1 around it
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
  lda MC0
  sec
  sbc #2
  bcs ok
  lda #0
ok: sta MC0
  rts
END-CODE
CODE M_BODY_LOOKS \ The level 16-only scan runs from the phase bank.
  lda #$D9
  sta $5115
  jsr $BE00
  lda #$81
  sta $5115
  rts
END-CODE
6899 CONSTANT M_TRAP_BYTES  \ size of temple block list, FF means no saved grid
68A2 CONSTANT M_TRAP_STATE  \ 0 no trial, 1 new grid, 2 grid matches the last rebuild
CODE MCHANGED \ the map is not what it was: note where blocks are, and everyone looks again
  ldy MDIRTY
  sty TDIRTY
  lda #0
  sta MDIRTY
  cpy #$40
  bne boulder
  ldy MUNAL
  cpy #16
  bcc all
  lda $7FDC
  asl a
  asl a
  cmp MOFF-16,y
  bne all
  tax
  lda H_BLOCKS,x
  ora H_BLOCKS+2,x
  and #15
  beq all
  jmp M_BODY_LOOKS
boulder: cpy #$80             \ only the boulder has moved: the marks stay if all its four blocks are off the grid, as before. They are in the list
  bne all
  ldy MUNAL
  cpy #4
  bcc all
  lda H_BLOCKCOUNT
  sec
  sbc #4
  asl a
  asl a
  cmp MOFF-4,y
  bne all
  tax
  lda H_BLOCKS+2,x
  and #15
  bne off
  lda H_BLOCKS,x       \ two of them are 12 further left
  and #15
  beq all
  cmp #12
  beq all
off: sec                 \ who is within 64 of it across looks again: a dead body at rest may have lain on it
  lda H_BLOCKS,x
  sbc #64
  sta MC0
  lda H_BLOCKS+1,x
  sbc #0
  sta MC1
  ldy MCOUNT
  beq none
near: ldx MORDER-1,y
  sec
  lda OXL,x
  sbc MC0
  sta MT
  lda OXH,x
  sbc MC1
  bne away
  lda MT
  bmi away
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
away: dey
  bne near
none: rts
all: lda AREA_NUMBER
  cmp #3
  bne ordinary
  lda M_TRAP_STATE
  ldy #0
  sty M_TRAP_STATE
  cmp #2
  beq looks
  cmp #1
  beq ordinary
  dey
  sty M_TRAP_BYTES
ordinary: lda H_BLOCKCOUNT
  beq rebuild
  cmp MUNAL
  bne rebuild
  cmp OFFGRID_COUNT
  bne rebuild
  \ Removing a block can leave the same count of off-grid records.
  tay
  dey
  tya
  asl a
  asl a
  cmp MOFF,y            \ the last offset proves that all records were off-grid
  bne rebuild
  \ Every record was and still is in MOFF, in original order. Only the
  \ creatures' cached look needs invalidating as the body moves.
  jmp looks
rebuild: lda #0
  sta MUNAL
  ldy #4               \ 99 bytes plus padding, in five passes
clear:
  .rep 20
  sta MBLKCOL+I*5,y
  .end
  dey
  bpl clear
  sta MI
block: lda MI
  cmp H_BLOCKCOUNT
  bcs looks
  cmp $7FDC                \ Olmec starts after the loose blocks.
  bne one
  lda $05E5
  beq one
  lda #$D9
  sta $5115
  jsr $BD80
  lda #$81
  sta $5115
  bcs looks
one: lda MI
  and #7
  tay
  lda MBIT,y
  sta MJ
  lda MI
  lsr a
  lsr a
  lsr a
  tay
  lda MI
  asl a
  asl a
  tax
  lda MCROOKED,y
  and MJ
  beq on
  ldy MUNAL            \ off the grid: into the list
  cpy #38
  bcs even
  txa
  sta MOFF,y
  inc MUNAL
  bne even
on: ldy H_BLOCKS,x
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
  sta MUNAL
  sta MSPIKES
  sta MGONE
  ldy AREA_NUMBER
  cpy #3
  bne cleared
  ldy #$FF
  sty M_TRAP_BYTES
  sta M_TRAP_STATE
cleared: ldy #22              \ MSQUIRT .. MKSHOP
z: sta MSQUIRT,y
  dey
  bpl z
  ldy #9
z2: sta MHITG,y
  sta MKFIRE-2,y       \ the two before it are set by SHOP_INIT, later
  dey
  bpl z2
  sta MCOST
  sta MVOID
  sta MGEMWAY+1
  lda #1
  sta MDIRTY
  ldy CREATURE_EPOCH
  dey
  sty MEPOCH
  lda #$FF             \ until the game says where the exit is and what he brought along
  sta MEXITX
  sta MEXITX+1
  sta MHOLDS
  sta MHOLDS+1
  lda #<THINGS         \ the giant spider wakes 32 from the view, farther than the engine makes things: it is made now and sleeps
  sta MP
  lda #>THINGS
  sta MP+1
  ldy #0
  sty MC0
find: ldy #0
  lda (MP),y
  beq none
  cmp #MT_GIANTHANG
  beq giant
  cmp #MT_SHOPKEEPER
  bne f0
  lda MKALL            \ the next number; more than eight would share the last one
  ldy #0
nth: lsr a
  bcc number
  iny
  cpy #7
  bcc nth
number: lda kbit,y
  ora MKALL
  sta MKALL
  sta MKGUN
  sty MSAVE
  tya
  asl a
  asl a
  asl a
  sta MT
  ldy #3
  lda (MP),y
  and #15
  bne given
  lda #1
given: cmp #8
  bcc style
  eor #9               \ 8: the guard, $40; 9: the ankh, 0
  lsr a
  ror a
  lsr a
style: ora MT
  sta (MP),y
  txa
  pha
  ldx MSAVE
  ldy #1
  lda (MP),y
  sta MKTURN,x
  iny
  lda (MP),y
  ora #$80
  sta MKFIRE,x
  pla
  tax
f0: clc
  lda MP
  adc #4
  sta MP
  bcc f
  inc MP+1
f: inc MC0
  lda MC0
  cmp #160
  bcc find
none: rts
giant: jsr sleeper
  jmp f0
kbit: .byte 1 2 4 8 16 32 64 128
sleeper: stx MSAVE
  ldx #63
slot: ldy OTYPE,x
  beq free
  dex
  bpl slot
  bmi full
free: lda #0
  .rep 24
  sta OTYPE+I*64,x
  .end
  lda #MT_GIANTHANG
  sta OTYPE,x
  lda #2
  sta OFL,x
  sta OSTATUS,x
  ldy #1
  lda (MP),y           \ column and row, times 16
  jsr times
  sta OXL,x
  lda MC1
  sta OXH,x
  ldy #2
  lda (MP),y
  jsr times
  sta OYL,x
  lda MC1
  sta OYH,x
  ldy MC0
  tya
  sta OSOURCE,x
  lda #1
  sta CREATED,y
  jsr MADOPT           \ the first in the order; those with lower numbers come before it
full: ldx MSAVE
  rts
times: ldy #0
  sty MC1
  .rep 4
  asl a
  rol MC1
  .end
  rts
END-CODE
CODE MBIG \ carry set: the giant spider is awake: view - 32 < x < view + 320, view - 32 < y < view + 240
  sec
  lda OXL,x
  sbc LOGICX
  tay
  lda OXH,x
  sbc LOGICX+1
  sta MT
  tya
  clc
  adc #31
  tay
  lda MT
  adc #0
  beq y1
  cmp #1
  bne no
  cpy #95              \ 351 - 256
  bcs no
y1: sec
  lda OYL,x
  sbc LOGICY
  tay
  lda OYH,x
  sbc LOGICY+1
  sta MT
  tya
  clc
  adc #31
  tay
  lda MT
  adc #0
  beq yes
  cmp #1
  bne no
  cpy #15              \ 271 - 256
  bcs no
yes: sec
  rts
no: clc
  rts
END-CODE
CODE MRATE \ after a late step, those far from the hero take turns: carry set = not in this step
  lda #0
  sta MTWICE
  cpx MHOLDS
  beq usual
  lda MUNAL            \ only what moves in whole pixels, does not fall and meets no moving block
  bne usual
  lda OVXL,x
  ora OVYL,x
  bne usual
  lda OTYPE,x
  cmp #MT_SNAKE
  beq floor
  cmp #MT_SKELETON
  beq floor
  cmp #MT_BAT
  beq ask
  cmp #MT_HANG
  beq ask
  cmp #MT_SPIDER       \ these only while they wait
  beq still
  cmp #MT_BONES
  beq lies
  cmp #MT_CAVEMAN
  bne usual
lies: lda MSTAT,x
  bne usual
still: lda OVXH,x
  bne usual
floor: lda OVYH,x
  bne usual
ask: jsr engine        \ 0 not now, 1 as usual, 2 for two steps
  cmp #1
  bcc skip
  beq usual
  sta MTWICE
  lda MTIME,x          \ its waiting too
  bmi usual
  cmp #2
  bcc usual
  dec MTIME,x
usual: clc
  rts
skip: sec
  rts
engine: jmp (MRATEAT)
END-CODE
CODE MOBS_NEW \ the new ones of WAKE-OBJECTS into the order now, before things fly. MOBS_STEP does it else
  lda CREATURE_EPOCH
  cmp MEPOCH
  beq none
  sta MEPOCH
  stx MSAVE
  jsr MNEW
  ldx MSAVE
none: rts
END-CODE
CODE MOBS_STEP \ A = 0 at the end. Else a bank: its code has to step the creature in slot X, then call MOBS_STEP+3
  jmp begin
  jmp done
begin: stx MSAVE
  lda #0
  sta MFLY
  sta MWEBS
  sta MTWICE
  ldx #9
hits: lda MHITG,x
  beq h
  dec MHITG,x
h: dex
  bpl hits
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
  lda CREATURE_EPOCH
  cmp MEPOCH
  beq old
  sta MEPOCH
  jsr MNEW
old: lda MDIRTY
  beq same
  jsr MCHANGED
same: lda MCOUNT
  sta MN0
  lda #0
  sta MRI
  sta MWI
  sta MNB
  sta MFATE
next: ldy MRI
  cpy MN0
  bcs over
  inc MRI
  ldx MORDER,y
  lda OTYPE,x
  cmp #$FF             \ shot by one before it
  beq keep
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
  bcc a2
  dec OFL,x
a2: cpx MHOLDS         \ what he carries comes along
  beq far
  lda OTYPE,x          \ a caveman's look flies on, out of the view too, and so does the ghost
  bmi special
  cmp #MT_GIANTHANG
  beq large
keep: lda MSTAT,x
  cmp #98
  beq flies
  cmp #2
  bne k
  lda OTYPE,x
  cmp #MT_DAMSEL
  bne k
flies: sta MFLY
k: txa
  ldy MWI
  sta MORDER,y
  inc MWI
  jmp next
special: cmp #MT_SIGHT
  beq far
  cmp #MT_GHOST
  beq far
  cmp #MT_BULLET       \ it stops, but grows older, up to 128
  bne s1
  lda MTIME,x
  bmi keep
  inc MTIME,x
  bne keep
s1: cmp #MT_GIANT
  bne keep
large: jsr MBIG        \ the giant spider wakes from farther away
  bcc keep
  inc OFL,x
far: lda OYL,x         \ the way here may have left it out
  sta MYL
  lda OYH,x
  sta MYH
  jmp t4
over: jmp end
awake: lda OFL,x
  lsr a
  bcs on
  inc OFL,x
on: lda MSLOWED
  beq on2
  jsr MRATE
  bcs keep2
on2: lda OTYPE,x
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
t3: cmp #MT_SPIDER
  bne t4
  jsr MSPIDER
done: lda MFATE
  bne fate
keep2:
  jmp keep
t4: lda OTYPE,x
  cmp #MT_CAVEMAN
  beq human
  cmp #MT_SKELETON
  beq b16
  cmp #MT_SIGHT
  beq b16
  cmp #MT_BONES
  beq b16
  cmp #MT_GIANT
  beq giant
  cmp #MT_GIANTHANG
  bne b17
giant: jsr MBIG
  bcs b
  dec OFL,x            \ and sleeps sooner at the other sides
  jmp keep
human: cpx MHOLDS
  beq b
b16: lda #$90
  rts
b17: cpx MHOLDS
  beq b
  cmp #MT_SHOPKEEPER
  beq b23
  cmp #MT_BULLET
  beq b23
b: lda #$91
  rts
b23: lda #$97
  rts
fate: ldy #0
  sty MFATE
  cmp #2
  beq last
  tya                  \ gone; $FF keeps the slot until the end of the step, see MREMOVE: what is made in a step gets lower slots one after the other
  sta OFL,x
  sta MSTAT,x
  lda #$FF
  sta OTYPE,x
  sta MGONE
  jmp k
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
  lda #0
  rts
END-CODE
DECIMAL
