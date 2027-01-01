\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-cells.fth: bank 45. What stands in cells of levels 5-16 and is not at rest: spear traps, water and plants that nothing holds,
\ the blocks under the idol. traps, settle, blocksFall in reference/area-jungle.js. Doors: see compiler/area-mobs.js.
\ AREA_BEFORE before the creatures' turn, AREA_AFTER behind it, AREA_STRUCK for one creature, AREA_CELLS for a new level.
HEX
7210 CONSTANT AP0
7F73 CONSTANT ASEEN    \ our place in the engine's ring of changed cells
7F74 CONSTANT AQHEAD
7F75 CONSTANT ACHANGED \ cells that this file has changed in this step: hero's and items' code must hear of it
7F76 CONSTANT AQCOUNT
7FDC CONSTANT LOOSE     \ push blocks alone, the first of H_BLOCKS
7F77 CONSTANT ADEADLY  \ not 0: a spear is out far enough to hurt
\ behind the map's last cell, 42 x 42; rooms of 55 rows have none of this
66E8 CONSTANT TCOL     \ 24 spear traps: column, row, state: bits 0-5 steps until it may again, bit 7 its spear is on the left.
6700 CONSTANT TROW     \ From 50 to 20 the spear is there, 50 steps - that old. Column 0: no trap any more
6718 CONSTANT TSTATE
6730 CONSTANT QCOL     \ a ring of 48 cells that have changed; those around them are looked at
6760 CONSTANT QROW
6790 CONSTANT FCOL     \ 8 blocks under the idol that will fall, and in how many steps
6798 CONSTANT FROW
67A0 CONSTANT FTIME    \ 255: he has not taken the idol, or was too far away
67A8 CONSTANT TCOUNT
67A9 CONSTANT FCOUNT
67AA CONSTANT SCANC    \ where the look through the whole map is; row 0: none goes on
67AB CONSTANT SCANR
67AC CONSTANT AIDOLX   \ word: x of the idol in the level's list, FFFF none
7ED5 CONSTANT ADSP     \ the game's data stack while this file works
67AE CONSTANT AIDOL    \ whoever takes the idol sets this to 1
67B7 CONSTANT WINSEEN  \ the view for which they were made: 4 bytes
67BB CONSTANT ASPEARS  \ not 0: a spear is there
67BC CONSTANT ALIST    \ slots with something that traps look for, near their rows: made once in a step, when the first trap aims
7FDC CONSTANT ABLOCKS   \ push blocks and how the game draws them: LOOSE, BSTAT, BUNDER, BCOL, BROW of game-base.fth
7D10 CONSTANT ABSTAT
7D70 CONSTANT ABUNDER
7D90 CONSTANT ABCOL
7DB0 CONSTANT ABROW
7ED6 CONSTANT AUSP     \ AREA_UNDER: the data stack
7ED7 CONSTANT COVER    \ ACOVERED: the push block
7F16 CONSTANT AHIDDEN  \ first hidden record or the list end; Olmec alone uses BG_RECORD_ATTRS here. Not 7ED8-7EDF: MKTURN of eight shopkeepers
67FC CONSTANT ALISTN   \ how many; 255: not made in this step
67AF CONSTANT WIN      \ columns and rows with traps that work: first, behind the last; then those with traps that can fall
\ zero page of this file
1A CONSTANT CC         \ the cell
1B CONSTANT CR
00 CONSTANT CKIND
01 CONSTANT NC         \ a cell next to it
02 CONSTANT NR
17 CONSTANT TI         \ number of the trap, or the slot. AREA_STRUCK must leave 00-07 and 22-2B as they are
20 CONSTANT LEASTL     \ 3 each: enemy, thing, block
23 CONSTANT LEASTH
26 CONSTANT LINE       \ 0 not in line, 1 to the left, 2 to the right
30 CONSTANT PX
32 CONSTANT PY
34 CONSTANT HIGH
35 CONSTANT BLOCKSLEFT      \ steps left, count
36 CONSTANT TX
38 CONSTANT TY
10 CONSTANT LISTP
3A CONSTANT SIDES
3B CONSTANT COUNT
CODE OFFSET
  .byte 1 42 44 43 85
END-CODE
CODE BESIDEC
  .byte 0 255 1 0 0
END-CODE
CODE BESIDER
  .byte 255 0 0 0 1
END-CODE
CODE REACH             \ of a spear, by its age
  .byte 0 0 2 3 2 2 2 2 2 2 2 2 2 2 2 2 2 2 4 8 9 9 9 9 9 9 9 9 4 3 2 0
END-CODE

\ --- cells ---
CODE APLACED \ MP = the cell above and to the left of CC, CR; A, CKIND = its kind
  ldy CR
  clc
  lda MROWLO,y
  adc CC
  sta MP
  lda MROWHI,y
  adc #0
  sta MP+1
  ldy #43
  lda (MP),y
  sta CKIND
  rts
END-CODE
CODE TIMES16 \ A -> A, Y = low, high byte of 16 * A
  sta MT
  lda #0
  sta MT2
  lda MT
  asl a
  rol MT2
  asl a
  rol MT2
  asl a
  rol MT2
  asl a
  rol MT2
  ldy MT2
  rts
END-CODE
CODE ASTANDS \ X = number of a cell next to it, see OFFSET: carry set if it is solid, or a push block covers its first pixel. X stays
  ldy OFFSET,x
  lda (MP),y
  tay
  lda ACLASS,y
  asl a
  bcs yes
  lda H_BLOCKCOUNT
  bne some
  clc
yes: rts
some: sta BLOCKSLEFT
  clc
  lda CC
  adc BESIDEC,x
  jsr TIMES16
  sta PX
  sta TX
  sty PX+1
  sty TX+1
  clc
  lda CR
  adc BESIDER,x
  jsr TIMES16
  sta PY
  sty PY+1
  lda #<H_BLOCKS
  sta LISTP
  lda #>H_BLOCKS
  sta LISTP+1
block: ldy #0
  jsr axis
  bcs on
  lda PY
  sta PX
  lda PY+1
  sta PX+1
  jsr axis
  bcs restore
  sec
  rts
axis: lda PX           \ PX - (LISTP) from 0 to 15: carry clear
  sec
  sbc (LISTP),y
  sta MT
  iny
  lda PX+1
  sbc (LISTP),y
  iny
  cmp #1
  bcs far
  lda MT
  cmp #16
far: rts
restore: lda TX
  sta PX
  lda TX+1
  sta PX+1
on: clc
  lda LISTP
  adc #4
  sta LISTP
  bcc same
  inc LISTP+1
same: dec BLOCKSLEFT
  bne block
  clc
  rts
END-CODE
CODE AREA_KIND \ A = kind of what is left when the cell CC, CR goes: a second kind from the level's list, taken from it, or water, or 0
  lda AREA_NUMBER
  cmp #1              \ thawing in the ice can repurpose an earlier record
  bne all
  lda AHIDDEN
  sta LISTP
  lda AHIDDEN+1
  bne start          \ a pointer into THINGS always has a high byte
all: lda #<THINGS
  sta LISTP
  lda #>THINGS
start: sta LISTP+1
loop: ldy #0
  lda (LISTP),y
  beq none
  cmp #HIDDEN
  bne next
  iny
  lda (LISTP),y
  cmp CC
  bne next
  iny
  lda (LISTP),y
  cmp CR
  bne next
  iny
  lda (LISTP),y
  beq next
  tax
  lda #0
  sta (LISTP),y
  txa
  rts
next: clc
  lda LISTP
  adc #4
  sta LISTP
  bcc loop
  inc LISTP+1
  bne loop
none: ldy CKIND
  lda ADRY,y
  beq dry
  lda #K_WATER
dry: rts
END-CODE
CODE ARULE \ after APLACED: carry set, the cell does not stay: A = its new kind
  ldy CKIND
  lda ACLASS,y
  and #$10
  beq plant
  lda CR
  cmp #32
  bcs full
  ldx #1
leak: ldy OFFSET,x     \ to the left, to the right, below: water or something solid, or it runs out
  lda (MP),y
  tay
  lda ACLASS,y
  and #$10
  bne holds
  jsr ASTANDS
  bcc runs
holds: inx
  cpx #3
  bne n3
  inx
n3: cpx #5
  bne leak
full: lda CKIND
  cmp #K_WATER
  bne plant
  ldy #42              \ waves
  lda (MP),y
  cmp #K_WATERTOP
  beq waves
  ldy #44
  lda (MP),y
  cmp #K_WATERTOP
  beq waves
  ldy #1
  lda (MP),y
  tay
  lda ACLASS,y
  and #$10
  bne stays
  ldx #0
  jsr ASTANDS
  bcs stays
waves: lda #K_WATERTOP
  sec
  rts
runs: ldy CKIND
  lda ADRY,y
  sec
  rts
plant: ldy CKIND
  lda ACLASS,y
  and #15
  beq stays
  cmp #2
  beq branch
  bcs leaves
  ldx #4               \ tree or grave: something below
  jsr ASTANDS
  bcs stays
goes: jsr AREA_KIND
  sec
  rts
branch: ldy #42
  lda (MP),y
  cmp #K_TREE
  beq stays
  ldy #44
  lda (MP),y
  cmp #K_TREE
  bne goes
stays: clc
  rts
leaves: sta MD         \ 3 held on the right, 4 on the left, 5 on both sides
  cmp #4
  beq left
  ldy #44
  jsr leafy
  beq goes
left: lda MD
  cmp #3
  beq stays
  ldy #42
  jsr leafy
  beq goes
  clc
  rts
leafy: lda (MP),y
  tay
  lda ACLASS,y
  and #$20
  rts
END-CODE
CODE AREA_LEFT \ 7210, 7211 = column, row of a cell that is about to go: A = the kind that is left, Y = its picture. X stays
  txa
  pha
  lda AP0
  sta CC
  lda AP0+1
  sta CR
  jsr APLACED
  jsr AREA_KIND
  sta MT2
  pla
  tax
  lda MT2
  tay
  lda ALOOKS,y
  tay
  lda MT2
  rts
END-CODE
CODE WAXIS
  .byte 0 0 2 2 0 0 2 2
END-CODE
CODE WLOW \ x -40, +344, y -24, +248, x -8, +328, y -8, +248: first cell inside, first one behind
  .byte 232 103 248 7 8 87 8 7
END-CODE
CODE WHIGH
  .byte 255 1 255 1 0 1 0 1
END-CODE
CODE AGAME \ in the game compiler/area-beasts.js puts a call of ALTAR_BREAK, bank 29, here: the cell 7210, 7211 breaks as under a bomb, with its rubble. A = 1 then
  lda #0
  rts
  .byte 0 0 0 0 0 0 0 0 0 0
END-CODE
CODE ABREAKS \ the cell CC, CR is to be empty: Z clear, the game has done it. X stays
  txa
  pha
  lda CC
  sta AP0
  lda CR
  sta AP0+1
  ldx #7
save: ldy kept,x
  lda 0,y
  pha
  dex
  bpl save
  ldx ADSP
  stx $7DFF            \ BL_SP of item-altar.fth: where ALTAR_BREAK finds the data stack
  jsr AGAME
  tay
  ldx #0
back: pla
  sty MT2
  ldy kept,x
  sta 0,y
  ldy MT2
  inx
  cpx #8
  bne back
  pla
  tax
  tya
  beq no
  inc ACHANGED
  jsr APLACED          \ is it empty now? What no bomb breaks is still there
  beq gone
  lda #0
no: rts
gone: lda #1
  rts
kept: .byte CC CR CKIND NC NR TI COUNT BLOCKSLEFT
END-CODE
CODE ACOVERED \ after APLACED: MT = look of CC, CR without the push block that lies there, COVER = this, or 255; LISTP + 43 = its look. X stays
  clc
  lda MP               \ LOOK - KIND further
  adc #$10
  sta LISTP
  lda MP+1
  adc #9
  sta LISTP+1
  ldy ABLOCKS
l: dey
  bmi bare
  lda ABSTAT,y
  lsr a
  bcs l
  lda ABCOL,y
  cmp CC
  bne l
  lda ABROW,y
  cmp CR
  bne l
  lda ABUNDER,y
  sty COVER
  sta MT
  rts
bare: sty COVER
  ldy #43
  lda (LISTP),y
  sta MT
  rts
END-CODE
CODE ALOOK \ X = kind of the cell at MP from now on, MT = its look until now: A = its look. X stays
  txa
  bne some
  lda CR               \ CAVE_LOOK of game-hero.fth
  and #3
  asl a
  asl a
  sta MT2
  lda CC
  and #3
  ora MT2
  tay
  lda ACAVEJ,y
  rts
some: cpx #K_BRANCH
  beq branch
  lda ALOOKS,x
  rts
branch: ldy #42
  lda (MP),y
  cmp #K_TREE
  beq right
  lda #L_BRANCHLEFT
  .byte $2C
right: lda #L_BRANCHRIGHT
  ldy MT               \ dead leaves have dead branches
  cpy #L_DEAD
  bcs dead
  pha
  lda $7EE0            \ a graveyard
  and #2
  cmp #2
  pla
  bcc out
dead: adc #1
out: rts
END-CODE
CODE AQUEUE_CELL \ enqueue CC (A, bit 7 for a new kind) and CR
  ldy QTAIL
  sta QUEUE,y
  iny
  lda CR
  sta QUEUE,y
  iny
  tya
  and #63
  sta QTAIL
  inc QCOUNT
  rts
END-CODE
CODE AEDIT \ A = new kind of the cell, after APLACED: map, picture, the engine's ring
  cmp #0
  bne keeps
  jsr ABREAKS
  bne broken
  lda #0
keeps: sta MT2
  tax
  jsr ACOVERED
  lda ACLASS,x         \ a wall that loses the water behind it looks as before
  bmi drawn
  jsr ALOOK
  ldy COVER
  bmi bare
  sta ABUNDER,y        \ a push block lies there: what it hides
  bpl drawn
bare: ldy #43
  sta (LISTP),y
drawn: ldy #43
  txa
  sta (MP),y
  lda CKIND
  cmp #K_BRANCH
  bcc queued
  cmp #K_LEAVES_TOP+1
  bcc looseLeaf
  cmp #K_WATER
  beq wasWet
  cmp #K_WATERTOP
  bne queued
wasWet: cpx #K_WATER
  beq queued
  cpx #K_WATERTOP
  beq queued
  lda #33
  bne effects
looseLeaf: cpx CKIND
  beq queued
  lda #32
effects: pha
  lda CC
  jsr TIMES16
  ora #8
  sta FX_ORIGIN
  sty FX_ORIGIN+1
  lda CR
  jsr TIMES16
  ora #8
  sta FX_ORIGIN+2
  sty FX_ORIGIN+3
  pla
  jsr AFX_BRIDGE
queued: lda CC
  ora #$80
  jsr AQUEUE_CELL
  inc ACHANGED
broken: lda #1         \ the creatures look at the ground anew in this same step
  sta MDIRTY
  inc GRID_EPOCH
  bne done
  inc GRID_EPOCH+1
done: rts
END-CODE
CODE AREA_UNDER \ X = the game's data stack: kind 6,X and look 4,X of the cell GX, GY that is to be empty. In levels 5-8 what lay behind it comes instead. X and the zero page stay
  lda AREA_NUMBER
  cmp #1
  bne out
  stx AUSP
  ldx #14
save: ldy place,x
  lda 0,y
  pha
  dex
  bpl save
  lda $E6              \ GX, GY of game-base.fth
  sta CC
  lda $E8
  sta CR
  jsr APLACED
  jsr AREA_KIND
  cmp #0
  beq back
  ldx AUSP
  sta 6,x
  tax
  jsr ACOVERED
  jsr ALOOK
  ldx AUSP
  sta 4,x
back: ldx #0
b: pla
  ldy place,x
  sta 0,y
  inx
  cpx #15
  bne b
  ldx AUSP
out: rts
place: .byte 0 1 2 $10 $11 $12 $13 $14 $15 $16 $17 $18 $19 $1A $1B
END-CODE
CODE ASCAN \ the list is full: the whole map from its first row on
  lda #0
  sta SCANC
  lda #1
  sta SCANR
  rts
END-CODE
CODE APUSH \ CC, CR into our list
  lda AQCOUNT
  cmp #48
  bcs ASCAN
  adc AQHEAD
  cmp #48
  bcc in
  sbc #48
in: tay
  lda CC
  sta QCOL,y
  lda CR
  sta QROW,y
  inc AQCOUNT
  rts
END-CODE
CODE ACHECK \ CC, CR: does it stay? If not, it and later those around it
  jsr APLACED
  jsr ARULE
  bcc stays
  jsr AEDIT
  jmp APUSH
stays: rts
END-CODE
CODE AFALLEN \ the ice caves have no floor below the last row: who is there is gone, and it is nobody's kill
  txa
  pha
  lda ROWS
  jsr TIMES16
  sta PX
  sty PX+1
  ldy #0
  sty COUNT
loop: cpy MCOUNT
  bcs end
  ldx MORDER,y
  iny
  sty TI
  lda OYH,x
  bmi keep
  lda OYL,x
  cmp PX
  lda OYH,x
  sbc PX+1
  bcc keep
  lda #0
  sta OTYPE,x
  sta OFL,x
  cpx MHOLDS
  bne next
  lda #$FF
  sta MHOLDS
  sta MHOLDS+1
  bne next
keep: txa
  ldy COUNT
  sta MORDER,y
  inc COUNT
next: ldy TI
  jmp loop
end: lda COUNT
  sta MCOUNT
  pla
  tax
  rts
END-CODE
CODE AREA_AFTER \ after all creatures: what has lost its hold
  stx ADSP
  lda ROWS
  cmp #43              \ level 16: see AREA_CELLS
  bcc low
  rts
low: lda AREA_NUMBER
  cmp #2
  bne inside
  jsr AFALLEN
inside: txa
  pha
  lda QCOUNT           \ as IG_LOOK: so many that the ring may have gone round
  cmp #26
  bcc ring
  jsr ASCAN
  jmp ours
ring: ldy ASEEN
  cpy QTAIL
  beq ours
  lda QUEUE,y
  bpl skip             \ only its picture
  and #127
  sta CC
  lda QUEUE+1,y
  sta CR
  jsr APLACED
  beq opened
  cmp #K_WATER
  bne skip
opened: jsr APUSH
skip: lda ASEEN
  clc
  adc #2
  and #63
  sta ASEEN
  jmp ring
ours: lda #3
  sta COUNT
one: lda AQCOUNT
  beq whole
  lda QCOUNT
  cmp #24
  bcs whole
  ldy AQHEAD
  lda QCOL,y
  sta NC
  lda QROW,y
  sta NR
  iny
  cpy #48
  bcc head
  ldy #0
head: sty AQHEAD
  dec AQCOUNT
  ldx #0
near: stx TI
  lda NC
  clc
  adc BESIDEC,x
  sta CC
  lda NR
  clc
  adc BESIDER,x
  sta CR
  jsr ACHECK
  ldx TI
  inx
  cpx #5
  bne near
  dec COUNT
  bne one
whole: lda SCANR
  beq done
  lda #21
  sta TI
cell: lda QCOUNT
  cmp #24
  bcs done
  lda AQCOUNT
  cmp #40
  bcs done
  lda SCANC
  sta CC
  lda SCANR
  sta CR
  jsr further          \ first, a full list starts it again
  jsr ACHECK
  lda SCANR
  beq done
  dec TI
  bne cell
done: lda QTAIL
  sta ASEEN
  pla
  tax
  rts
further: ldx SCANC
  inx
  cpx #42
  bcc same
  inc SCANR
  lda SCANR
  clc
  adc #1
  cmp ROWS
  bcc begins
  lda #0
  sta SCANR
begins: ldx #0
same: stx SCANC
  rts
END-CODE

\ --- spears ---
CODE AMEETSIT \ X = trap, A = age of its spear; PX, PY = a box, MT = its width, 13; HIGH = its height: carry set if they meet. X stays
  tay
  lda REACH,y
  beq no
  sta MD
  lda TCOL,x
  ldy TSTATE,x
  bmi left
  clc
  adc #1
left: jsr TIMES16
  sta TX
  sty TX+1
  lda TSTATE,x         \ x of the point: that of the trap less the reach, or that behind the trap
  bpl right
  sec
  lda TX
  sbc MD
  sta TX
  bcs right
  dec TX+1
right: clc             \ its x - ours, + reach - 1: from 0 to reach + 11
  lda TX
  adc MD
  tay
  lda TX+1
  adc #0
  sta TX+1
  clc
  tya
  sbc PX
  sta TX
  lda TX+1
  sbc PX+1
  bne no
  lda MD
  clc
  adc #11
  cmp TX
  bcc no
  lda TROW,x
  jsr TIMES16
  clc
  adc #14
  bcc h1
  iny
h1: sty TX+1
  sec
  sbc PY
  sta TX
  lda TX+1
  sbc PY+1
  bne no
  lda TX               \ from 0 to height + 13
  sec
  sbc HIGH
  bcc is
  cmp #14
  bcs no
is: sec
  rts
no: clc
  rts
END-CODE
CODE AONHIM \ the first spear that touches the hero, if it is out: 4 lives
  lda H_DEAD
  bne out
  sec
  lda H_X
  sbc #6
  sta PX
  lda H_X+1
  sbc #0
  sta PX+1
  sec
  lda H_Y
  sbc #6
  sta PY
  lda H_Y+1
  sbc #0
  sta PY+1
  lda #14
  sta HIGH
  ldx #0
loop: cpx TCOUNT
  bcs out
  lda TSTATE,x
  and #63
  cmp #20
  bcc next
  sta MT
  lda #51
  sbc MT
  sta CKIND
  jsr AMEETSIT
  bcs touched
next: inx
  bne loop
out: rts
touched: lda CKIND
  sbc #20
  cmp #4
  bcs out
  lda $7F79             \ set the trap-hit bit after the hero has moved
  ora #$80
  sta $7F79
  sec
  lda H_HP
  sbc #4
  sta H_HP
  lda H_HP+1
  sbc #0
  sta H_HP+1
  bmi dead
  ora H_HP
  bne lives
dead: lda #1
  sta H_DEAD
lives: ldy #3
r1: lda MRANDOM,y
  sta MRX,y
  dey
  bpl r1
  lda #3
  jsr MROLLN
  pha
  ldy #3
r2: lda MRX,y
  sta MRANDOM,y
  dey
  bpl r2
  pla
  clc
  adc #4
  ldy TSTATE,x
  bpl v
  eor #$FF
  clc
  adc #1
v: sta H_VX+1
  lda #0
  sta H_VX
  sta H_VY
  lda #$FA
  sta H_VY+1
  sta $7DFE             \ MOBVY: baseline for the creatures that go after the spear
  lda H_HP
  sta $7DFD             \ MOBHP
  lda H_Y
  bne y1
  dec H_Y+1
y1: dec H_Y
  rts
END-CODE
CODE AFX_DROPS \ A = $80 + drops of blood out of the creature in slot X, which stays. Patched by compiler/area-beasts.js to call FX_SPILL
  rts
  .rep 8
  .byte 0
  .end
END-CODE
CODE AREA_STRUCK \ X = slot of one of ours before its step, if ADEADLY is set: 2 lives if it touches a spear that is out. X stays
  cpx MHOLDS
  beq out
  lda OTYPE,x
  tay
  lda ATARGET,y
  and #8
  beq out
  clc
  lda OXL,x
  adc #2
  sta PX
  lda OXH,x
  adc #0
  sta PX+1
  clc
  lda OYL,x
  adc #2
  sta PY
  lda OYH,x
  adc #0
  sta PY+1
  lda #13
  sta HIGH
  stx TI
  lda ADEADLY
  sta BLOCKSLEFT
  ldx #0
loop: cpx TCOUNT
  bcs none
  lda TSTATE,x
  and #63
  cmp #27
  bcc next
  cmp #31
  bcs next
  sta MT
  lda #50
  sec
  sbc MT
  jsr AMEETSIT
  bcs hit
  dec BLOCKSLEFT       \ there are no more such spears
  beq none
next: inx
  bne loop
none: ldx TI
out: rts
hit: lda TCOL,x        \ the spear's x: beside the trap
  ldy TSTATE,x
  clc
  bmi left
  adc #2
left: sbc #0
  jsr TIMES16
  sta TX
  sty TX+1
  ldx TI
  ldy OTYPE,x
  lda ATARGET,y
  and #4
  beq small
  lda OHP,x
  beq out
  bmi out
  lda #98
  sta MSTAT,x
  sta MFLY
  lda #200
  cpy #MT_SHOPKEEPER
  bne time
  lda #5
time: sta MTIME,x
  cpy #85
  bcc throws
  lda APIC,x
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda $7F5B,y          \ AR2: clear the fast pose bit
  and #$FB
  sta $7F5B,y
throws:
  lda #0
  sta OVXL,x
  sta OVYL,x
  lda #$FA
  sta OVYH,x
  lda TX
  cmp OXL,x
  lda TX+1
  sbc OXH,x
  lda #4
  bcc away
  lda #$FC
away: sta OVXH,x
  lda #$82
  bne bleeds
small: lda #$81
bleeds: ldy OTYPE,x
  cpy #AT_VAMPIRE      \ `bloodless`
  beq dry
  cpy #AT_TOMBLORD
  beq dry
  jsr AFX_DROPS
dry: lda #8             \ sndHit, oEnemy.gml 155 and 163
  sta OLDNOISE
  lda OSTATUS,x        \ remember the spear after the victim recovers (oEnemy.gml 148, 162)
  ora #$42             \ clear the motion cache, too
  sta OSTATUS,x
  lda #2
  jmp ALESS
END-CODE
CODE AREA_LADY_SPEAR  \ After motion, before the damsel's state event. Carry if struck.
  lda AREA_NUMBER
  lsr a
  bcc none0
  lda ASPEARS
  beq none0
  lda OTYPE,x
  cmp #MT_DAMSEL
  bne none0
  lda MSTAT,x
  cmp #4
  beq none0
  cmp #2
  bne scans
  cpx MHOLDS
  bne floor
  jsr heldfloor
  bcs scans
  bcc none0
floor: lda MCB
  bne scans
none0: clc
  rts
heldfloor: sec           \ endpoints of isCollisionBottom(1), x-4 to x+3 at y+8
  lda OXL,x
  sbc #4
  sta MXL
  lda OXH,x
  sbc #0
  sta MXH
  lda OYL,x
  sta MYL
  lda OYH,x
  sta MYH
  lda #0
  ldy #8
  jsr solid
  bcs yes
  lda #7
  ldy #8
  jsr solid
  bcs yes
  lda MUNAL
  beq nofloor
  jsr MNEAR
  lda #0
  ldy #8
  jsr MPOINT
  bcs yes
  lda #7
  ldy #8
  jmp MPOINT
solid: jsr AKIND
  tay
  lda MSOLID,y
  and #2
  bne yes
nofloor: clc
  rts
yes: sec
  rts
scans: stx TI
  lda #0
  sta BLOCKSLEFT         \ any spear overlapping the small collision box
  lda #4
  sta TY+1              \ nearest squared distance, initially 1024
  lda #0
  sta TY
  ldx #0
loop: cpx TCOUNT
  bcs ready
  lda TSTATE,x
  and #63
  cmp #20
  bcc next
  sta COUNT
  lda TCOL,x
  beq next
  ldy TSTATE,x
  bmi left
  clc
  adc #1
  bne axes
left: sec
  sbc #1
axes:
  jsr TIMES16
  sty TX+1
  ldy TI
  sec
  sbc OXL,y
  sta PX
  lda TX+1
  sbc OXH,y
  sta TX+1
  lda PX
  clc
  adc #32
  cmp #64
  bcs next
  lda PX
  clc
  adc #32
  lda TX+1
  adc #0
  bne next
  lda TROW,x
  jsr TIMES16
  sty TX+1
  ldy TI
  sec
  sbc OYL,y
  sta PX+1
  lda TX+1
  sbc OYH,y
  sta TX+1
  lda PX+1
  clc
  adc #32
  cmp #64
  bcs next
  lda PX+1
  clc
  adc #32
  lda TX+1
  adc #0
  bne next
  lda PX+1              \ spear y - damsel y: [-17,3] puts the sprite in her box
  clc
  adc #17
  cmp #21
  bcs distance
  lda #50
  sec
  sbc COUNT
  tay
  lda REACH,y
  beq distance
  sta TX
  lda PX
  ldy TSTATE,x
  bpl narrow
  clc
  adc #16
  sec
  sbc TX
narrow: clc
  adc #3
  cmp #7
  bcc overlap
  bpl distance
  clc
  adc TX
  beq distance
  bmi distance
overlap: inc BLOCKSLEFT
distance: lda PX
  jsr square
  lda $5205
  sta PY
  lda $5206
  sta PY+1
  lda PX+1
  jsr square
  clc
  lda $5205
  adc PY
  sta PY
  lda $5206
  adc PY+1
  sta PY+1
  cmp TY+1
  bcc closer
  bne next
  lda PY
  cmp TY
  bcc closer
  bne next
  lda COUNT
  cmp HIGH             \ the older spear was made first
  bcs next
closer: lda COUNT
  sta HIGH
  lda PY
  sta TY
  lda PY+1
  sta TY+1
  lda #4
  bit PX
  bmi side
  lda #$FC
side: sta SIDES
next: inx
  bne loop

ready: ldx TI
  lda BLOCKSLEFT
  beq miss
  lda HIGH
  cmp #23              \ age 19 through 27 inclusive, oDamsel.gml 172-193
  bcc miss
  cmp #32
  bcs miss
  cpx MHOLDS
  bne free
  lda #$FF
  sta MHOLDS
  sta MHOLDS+1
free: lda #0
  sta OVXL,x
  sta OVYL,x
  lda SIDES
  sta OVXH,x
  lda #$FA
  sta OVYH,x
  lda #120
  sta MTIME,x
  lda #2
  sta MSTAT,x
  sta MFLY
  jsr ALESS
  lda #$81
  jsr AFX_DROPS
  lda #8
  sta OLDNOISE
  sec
  rts
miss: clc
  rts
square: bpl multiply
  eor #$FF
  clc
  adc #1
multiply:
  sta $5205
  sta $5206
  rts
END-CODE

CODE AREA_SPEARED \ after the spear test, return the bank that takes this creature's turn
  jsr AREA_STRUCK
  lda OTYPE,x
  cmp #MT_CAVEMAN
  beq caveman
  cmp #MT_SHOPKEEPER
  beq keeper
  lda #$A8
  rts
caveman: lda #$90
  rts
keeper: lda #$97
  rts
END-CODE
CODE AINLINE \ X = 0 enemy, 1 thing, 2 block; PX, PY = its distance from the trap + 72, 0 to 144: is it the nearest of its kind so far, and in line?
  sec
  lda PY
  sbc #72
  sta PY
  sec
  lda PX
  sbc #72
  sta PX
  bpl p1
  eor #$FF
  clc
  adc #1
p1: sta MAX
  lda PY
  bpl p2
  eor #$FF
  clc
  adc #1
p2: sta MAY
  jsr MSQUARE
  sta MT2
  cmp LEASTH,x
  bcc nearer
  bne no
  lda MT
  cmp LEASTL,x
  bcs no
nearer: lda MT2
  sta LEASTH,x
  lda MT
  sta LEASTL,x
  lda #0
  sta LINE,x
  cpx #1               \ the place of a thing is its middle
  bne middle
  lda PX
  sec
  sbc #8
  sta PX
  lda PY
  sec
  sbc #8
  sta PY
middle: lda PY
  clc
  adc #3
  cmp #7
  bcs no
  lda PX
  clc
  adc #63
  bmi no
  cmp #127
  beq no
  cmp #63
  beq no
  lda #1
  bcc side
  lda #2
side: sta LINE,x
no: rts
END-CODE
CODE ALISTS \ those that a trap near the view can have before it, in the order of the slots
  lda WIN+2
  jsr TIMES16
  sec
  sbc #72
  sta PY
  tya
  sbc #0
  sta PY+1
  ldx #0
  stx ALISTN
loop: ldy OTYPE,x
  beq next
  lda ATARGET,y
  and #3
  beq next
  lda OYL,x            \ 17 rows and 72 on both sides: less than 512
  cmp PY
  lda OYH,x
  sbc PY+1
  cmp #2
  bcs next
  ldy ALISTN
  txa
  sta ALIST,y
  inc ALISTN
next: inx
  cpx #64
  bne loop
  rts
END-CODE
CODE AAIMS \ TI = trap: A = 0 nobody before it, 1 on the left, 2 on the right
  ldx TI
  lda TCOL,x
  jsr TIMES16
  sta TX
  sty TX+1
  lda TROW,x
  jsr TIMES16
  sta TY
  sty TY+1
  ldx #2
clear: lda #255
  sta LEASTH,x
  lda #0
  sta LINE,x
  dex
  bpl clear
  sta SIDES
  sec                  \ the hero
  lda H_Y
  sbc TY
  tay
  lda H_Y+1
  sbc TY+1
  bne others
  tya
  sec
  sbc #5
  cmp #7
  bcs others
  clc
  lda H_X
  adc #55
  tay
  lda H_X+1
  adc #0
  sta MT
  tya
  sec
  sbc TX
  tay
  lda MT
  sbc TX+1
  bne others
  tya
  bmi others           \ from -55 to 71
  cpy #127
  beq others
  cpy #55
  lda #1
  bcc him
  cpy #64
  bcc others
  asl a
him: sta SIDES
others: sec            \ from here on 72 less each
  lda TX
  sbc #72
  sta TX
  bcs x1
  dec TX+1
x1: sec
  lda TY
  sbc #72
  sta TY
  bcs y1
  dec TY+1
y1: ldy ALISTN
  bpl made
  jsr ALISTS
  ldy ALISTN
made: beq blocks
slot: ldx ALIST-1,y
  sec
  lda OXL,x
  sbc TX
  cmp #145
  bcs next
  sta PX
  lda OXL,x
  cmp TX
  lda OXH,x
  sbc TX+1
  bne next
  sec
  lda OYL,x
  sbc TY
  cmp #145
  bcs next
  sta PY
  lda OYL,x
  cmp TY
  lda OYH,x
  sbc TY+1
  bne next
  sty HIGH
  ldy OTYPE,x
  lda ATARGET,y
  and #3
  tax
  dex
  jsr AINLINE
  ldy HIGH
next: dey
  bne slot
blocks: lda LOOSE       \ not a smash trap on its way, oMoveableSolid is not its parent
  beq all
  asl a
  asl a
  sta BLOCKSLEFT       \ 4 for each
  ldx #0
block: sec
  lda H_BLOCKS+2,x
  sbc TY
  cmp #145
  bcs b5
  sta PY
  lda H_BLOCKS+2,x
  cmp TY
  lda H_BLOCKS+3,x
  sbc TY+1
  bne b5
  sec
  lda H_BLOCKS,x
  sbc TX
  cmp #145
  bcs b5
  sta PX
  lda H_BLOCKS,x
  cmp TX
  lda H_BLOCKS+1,x
  sbc TX+1
  bne b5
  stx HIGH
  ldx #2
  jsr AINLINE
  ldx HIGH
b5: inx
  inx
  inx
  inx
  cpx BLOCKSLEFT
  bne block
all: lda LINE
  ora LINE+1
  ora LINE+2
  ora SIDES
  lsr a
  bcs left
  asl a
  rts
left: lda #1
  rts
END-CODE
CODE AWINDOW \ A = pixels to add, X = 0 or 2 for the view's x or y: A = that cell, 0 if it is before the map
  clc
  adc LOGICX,x
  sta MT
  lda LOGICX+1,x
  adc MT2
  bmi before
  lsr a
  ror MT
  lsr a
  ror MT
  lsr a
  ror MT
  lsr a
  lda MT
  ror a
  rts
before: lda #0
  rts
END-CODE
CODE AWINDOWS
  ldx #3
same: lda LOGICX,x
  cmp WINSEEN,x
  bne makes
  dex
  bpl same
  rts
makes: lda LOGICX,x
  sta WINSEEN,x
  dex
  bpl makes
  ldy #7
loop: ldx WAXIS,y
  lda WHIGH,y
  sta MT2
  lda WLOW,y
  jsr AWINDOW
  sta WIN,y
  dey
  bpl loop
  rts
END-CODE
CODE ATRAPS
  lda #0
  sta ADEADLY
  lda #255
  sta ALISTN
  lda TCOUNT
  beq none
  jsr AWINDOWS
  lda #0
  sta ASPEARS
  tax
loop: lda TSTATE,x
  and #63
  beq idle
  cmp #20
  bcs out
  jsr near             \ its spear is gone, it rests
  bcs next
  dec TSTATE,x
  jsr turn
  bne next
  jsr there
  bcs next
  lda TSTATE,x
  and #63
  beq aims
  jmp watched
none: rts
out: sec
  sbc #28              \ 27 to 30 in this step: 20 to 23 steps old
  cmp #4
  bcs young
  inc ADEADLY
young: inc ASPEARS
  dec TSTATE,x
  jsr there
  bcs next
  jsr turn
  bne next
  jsr near
  bcs next
  jmp watched
idle: jsr turn
  bne next
  jsr near
  bcs next
  jsr there
  bcs next
aims: stx TI
  jsr AAIMS
  ldx TI
  tay
  beq watched
  inc ASPEARS
  lda #50
  dey
  bne right
  lda #$80+50
right: sta TSTATE,x
watched: lda TCOL,x
  cmp WIN+4
  bcc next
  cmp WIN+5
  bcs next
  lda TROW,x
  cmp WIN+6
  bcc next
  stx TI
  ldx #4               \ nothing below it
  jsr ASTANDS
  ldx TI
  bcs next
  lda QCOUNT
  cmp #32
  bcs next
  jsr AREA_KIND
  jsr AEDIT
  ldx TI
  lda TSTATE,x         \ the unsupported trap has just been removed. Its spear had its turn before: it goes in the next step
  and #63
  cmp #20
  bcs next
  jsr gone
next: inx
  cpx TCOUNT
  bcc loop
  rts
turn: clc              \ each looks in every fourth step: Z set
  lda TCOL,x
  adc TROW,x
  adc H_TIME
  and #3
  rts
near: lda TCOL,x       \ carry clear: near the view
  beq far              \ no trap any more
  cmp WIN
  bcc far
  cmp WIN+1
  bcs far
  lda TROW,x
  cmp WIN+2
  bcc far
  cmp WIN+3
  rts
far: sec
  rts
there: lda TCOL,x      \ carry clear: the trap is there; CC, CR and MP are its cell
  beq far
  sta CC
  lda TROW,x
  sta CR
  jsr APLACED
  tay
  lda ACLASS,y
  and #$40
  beq gone
  clc
  rts
gone: lda #0
  sta TCOL,x
  sta TSTATE,x
  sec
  rts
END-CODE

\ --- the idol ---
CODE AFALL \ the blocks whose time has come
  ldx #0
loop: cpx FCOUNT
  bcs none
  lda FCOL,x
  beq next             \ it has fallen
  sta CC
  lda FTIME,x
  bmi next             \ the idol is where it was
  beq now
  dec FTIME,x
  jmp next
now: lda QCOUNT
  cmp #32
  bcs next
  lda FROW,x
  sta CR
  lda #0
  sta FCOL,x
  stx TI
  jsr APLACED
  cmp #K_TRAPBLOCK
  bne kept
  jsr AREA_KIND
  jsr AEDIT
  lda #33              \ oTrapBlock.gml:17-20, the timed collapse
  sta OLDNOISE
  lda SHAKE_COUNT
  cmp #10
  bcs kept
  lda #10
  sta SHAKE_COUNT
kept: ldx TI
next: inx
  bne loop
none: rts
END-CODE
CODE AGAP \ PX = place of a cell 16 wide, TX = his last pixel, MD = how wide he is: A = pixels between them, carry set: 90 or more
  sec
  lda PX
  sbc TX
  tay
  lda PX+1
  sbc TX+1
  beq behind
  cmp #$FF
  bne far
  tya                  \ he reaches beyond its first pixel
  beq far
  eor #$FF
  clc
  adc #1
  sec
  sbc MD
  bcc zero
  sbc #14
  bcc zero
  cmp #90
  rts
zero: lda #0
  clc
  rts
behind: tya
  cmp #90
  rts
far: sec
  rts
END-CODE
CODE ADISTANCE \ carry clear: he is less than 90 from the cell CC, CR. After AHEROBOX
  ldy AHERO
  lda AHW,y
  sta MD
  clc
  lda H_X
  adc AHR,y
  sta TX
  lda H_X+1
  adc #0
  sta TX+1
  lda CC
  jsr TIMES16
  sta PX
  sty PX+1
  jsr AGAP
  bcs far
  sta MAX
  ldy AHERO
  lda AHH,y
  sta MD
  clc
  lda H_Y
  adc #7
  sta TX
  lda H_Y+1
  adc #0
  sta TX+1
  lda CR
  jsr TIMES16
  sta PX
  sty PX+1
  jsr AGAP
  bcs far
  sta MAY
  jsr MSQUARE
  cmp #$1F             \ 90 * 90 = $1FA4
  bne far
  lda MT
  cmp #$A4
far: rts
END-CODE
CODE AFALLS \ the idol is taken: those at most 90 from him will fall, from the middle to the sides
  lda #0
  sta AIDOL
  jsr AHEROBOX
  ldx #0
row: cpx FCOUNT
  bcs all
  lda FTIME,x
  bpl next             \ already
  lda FCOL,x
  beq next
  sta CC
  lda FROW,x
  sta CR
  stx TI
  jsr ADISTANCE
  bcs keeps
  lda AREA_NUMBER      \ in the temple all at once
  cmp #3
  beq once
  lda CC               \ 40 - | its x - that of the idol + 8 |
  jsr TIMES16
  sta PX
  sty PX+1
  lda AIDOLX+1
  bmi his
  tay
  ldx AIDOLX
  jmp from
his: ldy H_X+1
  ldx H_X
from: stx MT
  sty MT2
  clc
  lda PX
  adc #48
  sta PX
  bcc p1
  inc PX+1
p1: sec                \ from 0 to 80: else it falls at once
  lda PX
  sbc MT
  tay
  lda PX+1
  sbc MT2
  bne once
  cpy #81
  bcs once
  tya
  cmp #41
  bcc put
  eor #$FF
  adc #80
put: .byte $2C
once: lda #0
  ldx TI
  sta FTIME,x
keeps: ldx TI
next: inx
  bne row
all: rts
END-CODE
CODE AROUNDED \ A = 256ths, Y, PX+1 = place: Y, A = the next whole one, at a half the even one
  cmp #128
  bne m
  tya
  lsr a
m: tya
  adc #0
  tay
  lda PX+1
  adc #0
  rts
END-CODE
CODE ASTRIKES \ the first ray that touches him: 3 lives, and he is thrown. Then the first wave: 1 life
  lda #AT_LASER
  jsr first
  lda H_STUN
  ora H_DEAD
  bne done
  lda #AT_PSYCHICWAVE
  jmp first
done: rts
first: sta TX
  ldy #0
loop: cpy MCOUNT
  bcs done
  ldx MORDER,y
  iny
  lda OTYPE,x
  cmp TX
  bne loop
  sty TI
  ldy #4               \ half its size
  cmp #AT_LASER
  beq size
  lda MTIME,x
  lsr a
  lsr a
  tay
  lda sizes,y
  tay
size: sty TX+1
  lda OXH,x
  sta PX+1
  ldy OXL,x            \ a ray has no 256ths of x
  lda TX
  cmp #AT_LASER
  beq x0
  lda MSTAT,x          \ the 256ths of a wave: x in MSTAT, y in OHP, AWAVE of area-ufo.fth
  jsr AROUNDED
  sta PX+1
x0: tya
  sec
  sbc H_X
  tay
  lda PX+1
  sbc H_X+1
  jsr close
  bcs next
  lda OYH,x
  sta PX+1
  ldy OYL,x
  lda TX
  cmp #AT_LASER
  beq y0
  lda OHP,x
  jmp y1
y0: lda $67BC,x          \ a ray has them in AYB
y1: jsr AROUNDED
  sta PX+1
  tya
  sec
  sbc H_Y
  tay
  lda PX+1
  sbc H_Y+1
  jsr close
  bcc struck
next: ldy TI
  bne loop
close: sta PY          \ A, Y = its place - his, high, low byte: carry clear if they touch. He is 17: from -7 - half to 8 + half
  tya
  clc
  adc TX+1
  tay
  lda PY
  adc #0
  sta PY
  tya
  clc
  adc #7
  tay
  lda PY
  adc #0
  bne far
  lda TX+1
  asl a
  adc #15              \ carry is clear
  sta PY
  cpy PY
  beq in
  rts
in: clc
  rts
far: sec
  rts
struck: ldy #3
  lda #20
  sta H_STIMER
  lda TX
  cmp #AT_LASER
  beq s1
  ldy #1
  lda #40
  sta H_STIMER
s1: sty PY
  ldy H_DEAD           \ a dead man loses nothing more, but he too is thrown
  lda H_HP+1
  bmi thrown
  ora H_HP
  beq thrown
  sec
  lda H_HP
  sbc PY
  sta H_HP
  lda H_HP+1
  sbc #0
  sta H_HP+1
  ldy #0
  lda H_HP+1
  bmi dead
  ora H_HP
  bne lives
dead: iny
lives: sty H_DEAD
thrown: ldy #2         \ away from it
  lda OXL,x
  cmp H_X
  lda OXH,x
  sbc H_X+1
  bcc right
  ldy #$FE
right: sty H_VX+1
  lda #$FC
  sta H_VY+1
  lda #0
  sta H_VX
  sta H_VY
  sta H_STIMER+1
  lda #1
  sta H_STUN
  lda TX               \ the wave stays
  cmp #AT_LASER
  bne stays
  lda #$FF
  sta OTYPE,x
  lda #0
  sta OFL,x
  lda #1
  sta MGONE
stays: rts
sizes: .byte 1 2 3 5 5 6 6 6 6 6 6 6 6 6 6 6 7
END-CODE
CODE AREA_BEFORE \ before all creatures
  stx ADSP
  txa
  pha
  lda #0
  sta ACHANGED
  lda ROWS
  cmp #43              \ level 16: see AREA_CELLS
  bcs tall
  lda ASPEARS
  beq idol
  jsr AONHIM
idol: lda AREA_NUMBER
  cmp #2
  bne norays
  jsr ASTRIKES
norays: lda AIDOL
  beq falls
  jsr AFALLS
falls: jsr AFALL
  jsr ATRAPS
tall: pla
  tax
  rts
END-CODE
CODE AREA_CELLS \ a new level, after AREA_INIT
  ldy #4
  lda #0
own: sta ASEEN,y
  dey
  bpl own
  lda ROWS             \ level 16: its map of 55 rows lies where our lists would be, and it has nothing for them
  cmp #43
  bcc low
  rts
low: txa
  pha
  ldy #$7F
  lda #0
clear: sta $66E8,y
  sta $6730,y
  dey
  bpl clear
  lda QTAIL
  sta ASEEN
  lda #$FF
  sta AIDOLX+1
  sta WINSEEN+1        \ no view is there
  lda #0
  sta ASPEARS
  sta AHIDDEN+1
  jsr parts
  lda #<THINGS         \ where the idol lies
  sta LISTP
  lda #>THINGS
  sta LISTP+1
thing: ldy #0
  lda (LISTP),y
  beq done
  cmp #HIDDEN
  bne idol
  lda AHIDDEN+1
  bne nextthing
  lda LISTP           \ no ordinary record earlier can hide a kind
  sta AHIDDEN
  lda LISTP+1
  sta AHIDDEN+1
  bne nextthing
idol: cmp #MT_IDOL
  bne nextthing
  ldy AIDOLX+1
  bpl nextthing        \ keep the first idol
  ldy #1
  lda (LISTP),y
  jsr TIMES16
  sta AIDOLX
  sty AIDOLX+1
nextthing: clc
  lda LISTP
  adc #4
  sta LISTP
  bcc thing
  inc LISTP+1
  bne thing
done: lda AHIDDEN+1
  bne ready
  lda LISTP           \ an empty hidden list starts at the existing zero record
  sta AHIDDEN
  lda LISTP+1
  sta AHIDDEN+1
ready: pla
  tax
  rts
parts: ldx #1          \ all that this file must know of, from the map's first row to its last
  stx CR
row: ldy #0
  sty CC
  jsr APLACED
  lda MP               \ the row itself from here on
  clc
  adc #43
  sta MP
  bcc cell
  inc MP+1
cell: ldy CC
  lda (MP),y
  beq next
  cmp #K_TRAPBLOCK
  beq block
  tay
  lda ACLASS,y
  and #$40
  beq next
  ldx TCOUNT
  cpx #24
  bcs next
  lda CC
  sta TCOL,x
  lda CR
  sta TROW,x
  inc TCOUNT
next: inc CC
  lda CC
  cmp #42
  bcc cell
  inc CR
  lda CR
  cmp ROWS
  bcc row
  rts
block: ldx FCOUNT
  cpx #8
  bcs next
  lda CC
  sta FCOL,x
  lda CR
  sta FROW,x
  lda #$FF
  sta FTIME,x
  inc FCOUNT
  bne next
END-CODE
DECIMAL
