\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ What the hero of levels 5-16 has besides hero.fth: water, lava, ice, vines, branches, leaves and low cells, as in
\ reference/gml-hero.js. Flags of a cell are those of compiler/hero-later.js: 1 solid, 2 ice (with 16: lava), 4 ladder, 8 top,
\ 16 water or lava, 32 web, 64 of another shape, 128 tree or branch.
HEX
7F39 CONSTANT ASWIM        \ not 0: he swims. The creatures read it
7F78 CONSTANT HL_COL       \ 16: water right above him, 2: he stands on ice
7F79 CONSTANT HL_LAVA      \ 1: he fell out; 2: he entered lava. Bit 7 marks a trap hit later in the step
7F7A CONSTANT HL_OPEN      \ 1: no floor below the last row; set with the level
7F7B CONSTANT HL_F         \ scratch: flags of the cell looked at last
7F7C CONSTANT HL_T
7F7D CONSTANT HL_X
7F7E CONSTANT HL_PX       \ pixels of this step
7F7F CONSTANT HL_PY
D200 CONSTANT HL_ROOTS     \ 13 times the root of 0-125, compiler/hero-later.js
7FDC CONSTANT LOOSE        \ the push blocks; behind them the parts of the boulder, 4, or of Olmec, 16
7DFC CONSTANT OLDNOISE     \ the sound of this step, of game-base.fth
7D30 CONSTANT BFALL        \ fall counter. Bit 6 marks a platform, bit 7 marks released ice.
DECIMAL
10 CONSTANT K_STANDS
12 CONSTANT K_DUCKS
13 CONSTANT K_LOOKS
\ --- Olmec's body: the last 16 of H_BLOCKS, row by row ---
CODE HL_BODY \ part Y, X = 4 * Y; H_BEST = its y less his: carry set, he cannot come to it before the list is made again. X, Y stay
  .fast OLMEC-NEAR-PART whole-later-body.fth rts
END-CODE
\ --- shapes ---
CODE HL_NEAR \ not 0: a cell of another shape may be near him
  lda H_WIN_SAFE
  beq yes
  lda H_WIN_OR
  and #64
  rts
yes: lda #1
  rts
END-CODE
CODE HL_HEIGHT \ of the low cell H_C, H_R -> A. H_WEBREC has what is left of thin ice he has stood on, 0-60
  stx HL_X
  jsr HL_THIN_RECORD
  bcc whole
  lda H_WEBREC+2,x
  and #127             \ 128: he touches it in this step, HL_TOUCH
  cmp #31
  bcs whole
  cmp #21
  bcs seven
  cmp #11
  lda #5
  adc #0               \ 11-20: 6, below: 5
  bne done
seven: lda #7
  bne done
whole: lda #9
done: ldx HL_X
  rts
END-CODE
CODE HL_CELLS \ the cells that BOX, BOXSIZE meets, as H_QUERY
  lda #255
  sta H_BID
  lda BOX
  ldy BOX+1
  jsr PIXEL_CELL
  sta H_C0
  lda BOX+2
  ldy BOX+3
  jsr PIXEL_CELL
  sta H_R0
  sta H_R
  lda BOXSIZE
  sec
  sbc #1
  clc
  adc BOX
  ldy BOX+1
  bcc lastcol
  iny
lastcol: jsr PIXEL_CELL
  sta H_C1
  lda BOXSIZE+2
  sec
  sbc #1
  clc
  adc BOX+2
  ldy BOX+3
  bcc lastrow
  iny
lastrow: jsr PIXEL_CELL
  sta H_R1
row: lda H_C0
  sta H_C
cell: lda H_C
  ldy H_R
  jsr H_FLAG_AT
  sta HL_F
  and H_TEST_MASK
  beq next
  bit HL_F
  bvs shape
  lda HL_F
  and H_TEST_MASK
  and #1
  bne full
  lda H_TEST_MASK
  and #12
  cmp #8
  bne full
  lda #1               \ a platform
  bne high
shape: lda HL_F
  and #1
  bne low
  lda HL_F
  and #4
  bne vine
  lda H_TEST_MASK
  and #4
  bne next             \ no ladder
  bit HL_F
  bpl full             \ leaves
  lda #11
  bne high
low: jsr HL_HEIGHT
high: sta H_BH         \ only the box's first row can miss it
  lda H_R
  cmp H_R0
  bne take
  lda BOX+2
  and #15
  cmp H_BH
  bcc take
next: lda H_C
  cmp H_C1
  beq rowdone
  inc H_C
  jmp cell
rowdone: lda H_R
  cmp H_R1
  beq done
  inc H_R
  jmp row
vine: lda H_C          \ 13 wide, and asked for with 3 pixels to both sides, not 2: isCollisionLadder.gml
  cmp H_C0
  bne full
  lda BOX
  and #15
  cmp #15
  beq next
full: lda #16
  sta H_BH
take: jsr H_CELLXY
  jsr H_CANDIDATE
  lda H_MODE
  bne next
done: rts
END-CODE
CODE HL_BESIDE \ the point BOX in the cell H_C, H_R with flags HL_F: carry set if what is asked for is not there
  .fast WITHIN-SHAPE whole-later-beside.fth rts
END-CODE
CODE HL_SOLID \ A = flags of a column, H_C, H_R0, H_R1: the same without low cells that BOX does not meet
  sta HL_F
  and #65
  cmp #65
  beq low
  lda HL_F
  rts
low: lda #0
  sta H_MODE
  sta H_HIT
  lda #1
  sta H_TEST_MASK
  jsr HL_CELLS
  lda H_HIT
  rts
END-CODE
CODE HL_CELL \ A = flags of the cell H_C, H_R without what does not reach HL_T lines below its upper edge
  .fast CELL-AT-DEPTH whole-later-cell.fth rts
END-CODE
CODE HL_COLUMN \ of his body, beside it or in it: H_C, H_R0 to H_R1
  .fast COLUMN-AT-DEPTH whole-later-span.fth lda H_BEST
  rts
END-CODE
CODE HL_ROW \ H_R, H_C0 to H_C1, HL_T
  .fast ROW-AT-DEPTH whole-later-span.fth lda H_BEST
  rts
END-CODE
CODE HL_IN_TOP \ not 0: his body meets a platform, a branch or leaves
  lda H_C0
  sta H_C
  jsr HL_COLUMN
  and #8
  bne done
  lda H_C1
  cmp H_C0
  beq no
  sta H_C
  jsr HL_COLUMN
  and #8
done: rts
no: lda #0
  rts
END-CODE
CODE HL_LINES \ H_COL with cells of other shapes, as H_COLS_FAST
  .fast LATER-CONTACTS whole-later-lines.fth rts
END-CODE
\ --- points: flags of the cell at his x and y + A, -128 to 127 ---
CODE HL_AT
  ldy H_Y+1
  cmp #0
  bpl down
  dey
down: clc
  adc H_Y
  bcc row
  iny
row: jsr PIXEL_CELL
  sta H_R
  lda H_X
  ldy H_X+1
  jsr PIXEL_CELL
  ldy H_R
  jmp H_FLAG_AT
END-CODE
CODE HL_BLOCK_BY_HIM \ HL_T: 1, a block near him is off the grid, still to be tested, or in his body
  stx HL_X
  .fast BLOCK-IN-WAY whole-later-near.fth ldx HL_X
  rts
END-CODE
CODE HL_LIFTS \ not 0: he walks where the lift for slopes shows; the rule: forth/stitch/lifts.fth
  .fast LIFTS lifts.fth lda HL_T
  rts
END-CODE
CODE HL_QUOTIENT \ A = m, |pixels| in HL_F, root in HL_T: m * pixels / root * 0.9, rounded -> A
  sta $5205
  lda HL_F
  sta $5206
  lda $5205            \ at most 100
  sta $5205
  lda #117             \ 13 * 9
  sta $5206
  lda $5205
  sta H_MULL
  lda $5206
  sta H_MULH
  lda #0
  sta H_MULQ+1
  lda HL_T
  asl a
  rol H_MULQ+1
  asl a
  rol H_MULQ+1
  sta H_MULQ
  lda H_MULQ
  clc
  adc HL_T
  sta H_MULQ           \ 5 roots, at most 725
  bcc small
  inc H_MULQ+1
small: ldy #0
loop: lda H_MULL
  sec
  sbc H_MULQ
  sta H_MULL
  lda H_MULH
  sbc H_MULQ+1
  bcc done
  sta H_MULH
  iny
  cpy #1
  bne loop
  asl H_MULQ
  rol H_MULQ+1
  jmp loop
done: tya
  rts
END-CODE
CODE HL_LIFTED \ characterStepEvent.gml 942-977: 5 up, to the side, down again. If a step of up to 5 took him farther than his speed, once more
  lda H_VX
  pha
  lda H_VX+1
  pha
  lda H_VY
  pha
  lda H_VY+1
  pha
  .fast SLOPE-STEP whole-later-lift.fth pla
  sta H_VY+1
  pla
  sta H_VY
  pla
  sta H_VX+1
  pla
  sta H_VX
  rts
slope_test: lda H_PREVY          \ up by 1 to 5
  sec
  sbc H_Y
  beq no_retry
  bmi no_retry
  sta $5205
  sta $5206
  lda $5205
  sta HL_T
  lda H_X
  sec
  sbc H_PREVX
  jsr abs
  sta $5205
  sta $5206
  lda $5205
  clc
  adc HL_T
  sta HL_T
  lda HL_PX
  jsr abs
  sta HL_F
  cmp #11
  bcs no_retry
  sta $5205
  sta $5206
  lda $5205
  cmp HL_T
  bcs no_retry
  ldy HL_T
  lda HL_ROOTS,y
  sta HL_T
  rts
no_retry: sec
  rts
tryagain: lda #5
  jsr HL_QUOTIENT
  clc
  adc #5
  pha
  lda HL_F
  jsr HL_QUOTIENT
  bit HL_PX
  bpl right
  eor #255
  clc
  adc #1
right: sta HL_F
  pla
  tay
  lda HL_F
  jmp travel
abs: bpl plus
  eor #255
  clc
  adc #1
plus: rts
travel: sta H_VX+1         \ A pixels to the side, Y down, from 5 higher
  sty H_VY+1
  lda #0
  sta H_VX
  sta H_VY
  lda H_Y
  sec
  sbc #5
  sta H_Y
  bcs high
  dec H_Y+1
high: jsr H_FAST_X
  jmp H_FAST_Y
END-CODE
CODE HL_AROUND \ with the contacts of H_COLS: what is right above and below him
  .fast HERO-ICE-CONTACT hero-ice-contact.fth rts
END-CODE
CODE HL_BELOW \ carry set: alive, and more than 16 below the last row
  lda HL_OPEN
  beq no
  lda H_DEAD
  bne no
  lda H_Y
  sec
  sbc #17
  sta HL_T
  lda H_Y+1
  sbc #0
  asl HL_T
  rol a
  asl HL_T
  rol a
  asl HL_T
  rol a
  asl HL_T
  rol a
  bcs no
  cmp ROWS
  rts
no: clc
  rts
END-CODE
CODE HL_FLUIDS \ before his step: swimming, burning, the fall
  .fast HERO-FLUID-STEP hero-fluid-step.fth lda HL_T
  pha
  jsr H_FALL_DAMAGE_NATIVE
  pla
  cmp #18
  beq done
  lda ASWIM
  beq done
  lda #0
  sta H_FALL
  sta H_FALL+1
done: rts
END-CODE
CODE HL_BURN \ at the end of his step
  .fast HERO-BURNS hero-burn.fth rts
END-CODE
CODE HL_FLUID \ A = flags of the cell he is in, as far as lava goes; water sets H_YF
  lda H_WIN_SAFE
  beq look
  lda H_WIN_OR
  and #48
  bne look
  sta ASWIM            \ nothing wet near him
  rts
look:
  .fast IN-FLUID fluid.fth lda HL_F   \ the rule: forth/stitch/fluid.fth
  rts
END-CODE
CODE HL_SLIP
  .fast HERO-SLIPPING hero-slipping.fth rts
END-CODE
CODE HL_MULY \ A,Y * H_MULCOEF; 8 is 0.9: less (n + 4) / 10
  sta HL_F
  lda H_MULCOEF
  cmp #8
  beq nine
  lda HL_F
  jmp H_MUL_REG
nine: lda HL_F
  sty H_MULSIGN
  cpy #128
  bcc plus
  lda #0
  sec
  sbc HL_F
  sta HL_F
  lda #0
  sbc H_MULSIGN
  tay
  lda HL_F
plus: sta H_MULL
  sty H_MULH
  clc
  adc #4
  sta HL_F
  sta $5205
  bcc carry
  iny
carry: sty HL_T
  lda #$9A             \ (n + 4) * $199A / 65536
  sta $5206
  ldy $5206
  lda #$19
  sta $5206
  tya
  clc
  adc $5205
  sta H_MULQ
  lda $5206
  adc #0
  sta H_MULQ+1
  lda HL_T
  sta $5205
  lda #$9A
  sta $5206
  lda $5205
  clc
  adc H_MULQ
  lda $5206
  adc H_MULQ+1
  sta H_MULQ
  lda #$19
  sta $5206
  lda $5205
  clc
  adc H_MULQ
  sta H_MULQ
  lda $5206
  adc #0
  sta H_MULQ+1
  lda H_MULL
  sec
  sbc H_MULQ
  sta H_MULL
  lda H_MULH
  sbc H_MULQ+1
  tay
  lda H_MULL
  bit H_MULSIGN
  bpl done
  sty H_MULH
  lda #0
  sec
  sbc H_MULL
  sta H_MULL
  lda #0
  sbc H_MULH
  tay
  lda H_MULL
done: rts
END-CODE
CODE HL_TREE \ carry set: the ledge at H_DIR, 5 or 6 above his middle, is a tree
  ldy H_X+1
  lda H_DIR
  bpl right
  dey
right: clc
  adc H_X
  bcc column
  iny
column: jsr PIXEL_CELL
  sta H_C
  lda #250
  jsr one
  bcs done
  lda #251
one: ldy H_Y+1
  clc
  adc H_Y
  bcs row
  dey
row: jsr PIXEL_CELL
  tay
  lda H_C
  jsr H_FLAG_AT
  and #193
  cmp #129
  beq yes
  clc
  rts
yes: sec
done: rts
END-CODE
CODE HL_SPRUNG \ carry set: a long fall ends beside a spring
  .fast SPRING-LANDING whole-later-spring.fth rts
spring_row: lda H_C0
  jsr cell
  bcs done
  lda H_C1
cell: ldy H_R
  jsr H_TILEXY
  lda H_TILE
  cmp #K_SPRING
  beq yes
  clc
  rts
yes: sec
done: rts
END-CODE
CODE HL_TOPS \ A = flags of the row H_R under him, H_C0 to H_C1: branches and leaves are no ground for the stunned
  sta HL_F
  bit HL_F
  bvc done
  .fast STUNNED-GROUND whole-later-ground.fth rts
done: rts
END-CODE
CODE HL_ROUGH \ A = friction of what he bounces on: 0.8 on ice, else 0.3
  .fast BOUNCE-FRICTION whole-later-ground.fth lda #1
  rts
END-CODE
\ --- thin ice melts: oThinIce.gml, reference/area-ice.js wear and melt ---
CODE HL_THIN_RECORD \ carry set and X = record for H_C, H_R
  ldx H_WEBCOUNT
loop: dex
  dex
  dex
  bmi absent
  lda H_WEBREC,x
  cmp H_C
  bne loop
  lda H_WEBREC+1,x
  cmp H_R
  bne loop
  rts
absent: clc
  rts
END-CODE
CODE HL_ADD_ICE_RECORD \ A = time for H_C, H_R; at capacity, reuse the oldest
  pha
  ldx H_WEBCOUNT
  cpx #96
  bcc room
  ldx #0
  beq put
room: txa
  adc #3
  sta H_WEBCOUNT
put: lda H_C
  sta H_WEBREC,x
  lda H_R
  sta H_WEBREC+1,x
  pla
  sta H_WEBREC+2,x
  rts
END-CODE
CODE HL_MARK \ cell H_C, H_R: if it is thin ice he touches it in this step
  .fast MARK-THIN-ICE whole-later-mark.fth rts
END-CODE
CODE HL_X_CELL \ A = signed offset from H_X, returns its column
  ldy H_X+1
  cmp #0
  bpl positive
  dey
positive: clc
  adc H_X
  bcc cell
  iny
cell: jmp PIXEL_CELL
END-CODE
CODE HL_Y_CELL \ A = signed offset from H_Y, returns its row
  ldy H_Y+1
  cmp #0
  bpl positive
  dey
positive: clc
  adc H_Y
  bcc cell
  iny
cell: jmp PIXEL_CELL
END-CODE
CODE HL_TOUCH \ before his step: his picture against 17 x 3 from 1 above each cell
  stx HL_PX
  .fast ICE-CONTACT-BOX whole-later-touch.fth sta H_R
  .fast HERO-TOUCH-ICE hero-ice-touch.fth ldx HL_PX
  rts
END-CODE
CODE HL_PUT \ A = kind, Y = look for cell H_C, H_R; carry set: done, else the queue of cells is full
  dex
  dex
  dex
  dex
  dex
  dex
  dex
  dex
  sta 6,x
  sty HL_T
  lda HL_T
  sta 4,x
  lda H_C
  sta 2,x
  lda H_R
  sta 0,x
  lda #0
  sta 1,x
  sta 3,x
  sta 5,x
  sta 7,x
  jsr CHANGE_CELL
  lda 0,x
  inx
  inx
  cmp #1
  rts
END-CODE
CODE HL_ICE \ record HL_PX: cell H_C, H_R, and HL_PY, what is left
  .fast READ-ICE-RECORD whole-later-records.fth rts
END-CODE
CODE HL_ICE_TIME \ HL_PY is left of record HL_PX
  .fast WRITE-ICE-TIME whole-later-records.fth rts
END-CODE
CODE HL_ICE_LOOKS \ HL_PY, what is left, becomes the number of its picture; not 0: the cell shows another
  lda HL_PY
  ldy #L_THIN+6        \ 1-10: the last of the six pictures
  clc
tens: dey
  sbc #9               \ carry clear: 10
  bcc shown
  clc
  bne tens
shown: sty HL_PY
  lda H_C
  ldy H_R
  jsr H_TILEXY         \ the pictures lie 910 after the kinds
  lda KINDPTR
  clc
  adc #16
  sta PTR
  lda KINDPTR+1
  adc #9
  sta PTR+1
  ldy H_C
  lda (PTR),y
  cmp HL_PY
  beq same
  lda #1
  rts
same: lda #0
  rts
END-CODE
CODE HL_ICE_THIN \ the cell shows picture HL_PY
  lda #1
  sta H_COL_DIRTY      \ it may be lower now
  lda #K_THIN
  ldy HL_PY
  jmp HL_PUT
END-CODE
CODE HL_ICE_GONE \ an empty cell of the cave; carry set: done
  jsr HL_CAVE
  lda #0
  jmp HL_PUT
END-CODE
CODE HL_ICE_LAST \ record HL_PX goes, the last takes its place
  ldy HL_PX
  lda H_WEBCOUNT       \ the last takes its place
  sec
  sbc #3
  sta H_WEBCOUNT
  stx HL_PY
  tax
  lda H_WEBREC,x
  sta H_WEBREC,y
  lda H_WEBREC+1,x
  sta H_WEBREC+1,y
  lda H_WEBREC+2,x
  sta H_WEBREC+2,y
  ldx HL_PY
  rts
END-CODE
CODE HL_MELT \ after his step; the rule: forth/stitch/melt.fth
  .fast MELT melt.fth rts
END-CODE
\ --- Falling platform geometry and motion ---
\ One that falls is a block of H_BLOCKS behind the LOOSE ones, 16 x 9, its speed in BFALL. Before that it is a cell, with a record here while he
\ stands on it or did so lately: column, row, steps left (128: he stands on it in this step). In the ice caves the rows from 42 on are free.
HEX
6860 CONSTANT HF_LIST      \ 16 records
6890 CONSTANT HF_COUNT     \ 3 * records
6891 CONSTANT HF_GONE      \ 1: a block has gone since BLOCKS-REBUILD
6892 CONSTANT HF_I
6893 CONSTANT HF_B         \ 4 * the block that falls now
6894 CONSTANT HF_N
6895 CONSTANT HF_SEEN      \ platform floor probe, or first block to check after released ice moves
6896 CONSTANT HF_LO
6897 CONSTANT HF_HI
6898 CONSTANT HF_XS
7D10 CONSTANT BSTAT        \ of game-base.fth, 32 bytes each
7D50 CONSTANT BOLDX
7D70 CONSTANT BUNDER
7D90 CONSTANT BCOL
7DB0 CONSTANT BROW
7DF4 CONSTANT GRIDMOVED
7B2B CONSTANT HL_WELL      \ 1: his middle is in no wall, though CRUSHED? of game-rules.fth, which knows only whole cells, may think so. 0 with a new level, H_CLEAR
7FFF CONSTANT BL_ON        \ four reserved tail slots when the boulder is in the block list
DECIMAL
CODE HL_UNREST \ something solid has moved or gone: all blocks look again whether they lie on something. Keeps X, Y; A = 1
  .rep 32
  lda BSTAT+I
  and #5
  sta BSTAT+I
  .end
  lda #1
  sta GRIDMOVED
  rts
END-CODE
CODE HL_OUT \ block Y goes, the others move up. X stays
  stx HL_X
  cpy LOOSE
  bcs l
  dec LOOSE
l: iny
  cpy H_BLOCKCOUNT
  bcs end
  lda BSTAT,y
  sta BSTAT-1,y
  lda BFALL,y
  sta BFALL-1,y
  lda BOLDX,y
  sta BOLDX-1,y
  lda BUNDER,y
  sta BUNDER-1,y
  lda BCOL,y
  sta BCOL-1,y
  lda BROW,y
  sta BROW-1,y
  tya
  asl a
  asl a
  tax
  .rep 4
  lda H_BLOCKS+I,x
  sta H_BLOCKS-4+I,x
  .end
  bcc l
end: dec H_BLOCKCOUNT
  ldy H_BLOCKCOUNT
  lda #0
  sta BSTAT,y
  sta BFALL,y
  ldx HL_X
  jsr HL_UNREST
  sta HF_GONE
  sta H_NEAR_DIRTY
  sta H_COL_DIRTY
  rts
END-CODE
CODE HL_OVER \ X = 4 * block: carry clear if he is above, below or in its columns. X, Y stay
  lda H_X
  sec
  sbc H_HALF
  sta HF_LO
  lda H_X+1
  sbc #0
  sta HF_HI
  lda HF_LO
  sec
  sbc H_BLOCKS,x
  sta HF_LO
  lda HF_HI
  sbc H_BLOCKS+1,x
  sta HF_HI
  lda H_HALF
  asl a
  sec
  sbc #1
  clc
  adc HF_LO
  sta HF_LO
  lda HF_HI
  adc #0
  bne no
  lda H_HALF
  asl a
  adc #15
  sta HF_HI
  lda HF_LO
  cmp HF_HI
  rts
no: sec
  rts
END-CODE
CODE HL_FLOOR_AT \ carry clear if column A is solid at HL_T in row H_R
  sta H_C
  ldy H_R
  jsr H_FLAG_AT
  sta HL_F
  lsr a
  bcc air
  bit HL_F
  bvc wall
  jsr HL_HEIGHT
  clc
  adc #255
  cmp HL_T             \ height - 1 >= the line: solid
  bcc air
wall: clc
  rts
air: sec
  rts
END-CODE
CODE HL_FREE_BLOCKS \ carry set if no block is under his feet
  ldy H_BLOCKCOUNT
loop: dey
  bmi free
  tya
  asl a
  asl a
  tax
  lda H_Y              \ HF_LO, HF_HI = the row less its upper edge
  clc
  adc #8
  sta HF_LO
  lda H_Y+1
  adc #0
  sta HF_HI
  lda HF_LO
  sec
  sbc H_BLOCKS+2,x
  sta HF_LO
  lda HF_HI
  sbc H_BLOCKS+3,x
  bne loop
  lda HF_LO
  cpx HF_B
  bne place
  sec
  sbc #5
  bcc loop
place: pha
  lda BFALL,y
  and #64
  bne short
  pla
  cmp #16
  bcs loop
  bcc wide
short: pla
  cmp #9
  bcs loop
wide: jsr HL_OVER
  bcs loop
  rts
free: sec
  rts
END-CODE
CODE HL_FREE \ carry set: nothing solid in the row right below his feet; block HF_B counts 5 lower
  .fast FEET-CLEAR whole-later-free.fth rts
END-CODE
CODE HL_FALL_CLEAR \ advance a block when he is outside its column
  lda H_BLOCKS+2,x
  clc
  adc HF_N
  sta H_BLOCKS+2,x
  bcc done
  inc H_BLOCKS+3,x
done: rts
END-CODE
CODE HL_HEIGHT_FROM_BLOCK \ HF_LO, HF_HI = his y above the block
  ldx HF_B
  lda H_Y
  sec
  sbc H_BLOCKS+2,x
  sta HF_LO
  lda H_Y+1
  sbc H_BLOCKS+3,x
  sta HF_HI
  rts
END-CODE
CODE HL_FALL \ block HF_I by HF_N, one pixel after the other: it takes him along, or pushes his head down
  .fast FALL-PLATFORM whole-later-fall.fth rts
END-CODE
CODE HL_PAST_LAST_ROW \ carry set once a platform is below the last row
  ldx HF_B
  lda H_BLOCKS+2,x     \ more than the last row's lower edge: gone
  sec
  sbc #1
  pha
  lda H_BLOCKS+3,x
  sbc #0
  tay
  pla
  jsr PIXEL_CELL
  cmp ROWS
  rts
END-CODE
CODE HL_SINK \ before his step
  .fast ICE-PRESTEP whole-later-sink.fth rts
END-CODE
CODE HL_KIND \ A = kind of the cell H_C, H_R, 0 outside
  lda H_C
  cmp COLS
  bcs out
  ldy H_R
  cpy ROWS
  bcs out
  jsr H_TILEXY
  ldy H_C
  lda (KINDPTR),y
  rts
out: lda #0
  rts
END-CODE
CODE HL_DROP \ record Y goes, the others move up
drop: lda HF_LIST+3,y
  sta HF_LIST,y
  iny
  cpy HF_COUNT
  bcc drop
  lda HF_COUNT
  sec
  sbc #3
  sta HF_COUNT
  rts
END-CODE
CODE HL_FEET_ROW \ H_R = row 8 below his middle; carry set: his feet are at the top of that cell
  lda #8
  jsr HL_Y_CELL
  sta H_R
  lda H_Y
  clc
  adc #8
  and #15
  cmp #9
  bcs no
  sec
  rts
no: clc
  rts
END-CODE
CODE HL_LEFT_CELL \ H_C = column of his left side
  lda H_HALF
  eor #255
  clc
  adc #1
  jsr HL_X_CELL
  sta H_C
  rts
END-CODE
CODE HL_RIGHT_CELL \ H_C = column of his right side; not 0: another than the left
  lda H_HALF
  sec
  sbc #1
  jsr HL_X_CELL
  cmp H_C
  beq one
  sta H_C
  lda #1
  rts
one: lda #0
  rts
END-CODE
CODE HL_LISTED \ carry set: the cell H_C, H_R has a record, HF_I, with time HL_T
  ldy #0
find: cpy HF_COUNT
  bcs none
  lda HF_LIST,y
  cmp H_C
  bne other
  lda HF_LIST+1,y
  cmp H_R
  bne other
  sty HF_I
  lda HF_LIST+2,y
  sta HL_T
  sec
  rts
other: iny
  iny
  iny
  bne find
none: clc
  rts
END-CODE
CODE HL_APPEND \ a record for the cell H_C, H_R with time HL_T
  .fast APPEND-PLATFORM whole-later-records.fth rts
END-CODE
CODE HL_RECORD \ record HF_I: cell H_C, H_R, time HL_T
  .fast READ-PLATFORM whole-later-records.fth rts
END-CODE
CODE HL_TIME \ HL_T is the time of record HF_I now
  .fast WRITE-PLATFORM-TIME whole-later-records.fth rts
END-CODE
CODE HL_FORGET \ record HF_I
  ldy HF_I
  jmp HL_DROP
END-CODE
CODE HL_LEAN \ after his step; the rule: forth/stitch/lean.fth
  .fast LEAN lean.fth rts
END-CODE
CODE HL_CAVE \ Y = look of the empty cave at H_C, H_R
  lda H_C
  and #3
  sta HL_T
  lda H_R
  and #3
  asl a
  asl a
  ora HL_T
  tay
  lda L_CAVE,y
  tay
  rts
END-CODE
CODE HL_PLACE \ X = 4 * block: its place is that of the cell H_C, H_R
  lda H_C
  jsr times
  sta H_BLOCKS+1,x
  lda HL_T
  sta H_BLOCKS,x
  lda H_R
  jsr times
  sta H_BLOCKS+3,x
  lda HL_T
  sta H_BLOCKS+2,x
  rts
times: sta HL_T
  lsr a
  lsr a
  lsr a
  lsr a
  asl HL_T
  asl HL_T
  asl HL_T
  asl HL_T
  rts
END-CODE
CODE HL_EMPTIED \ a cell has gone: he and the creatures look at the map again
  jsr HL_UNREST
  sta H_DIRTY
  sta H_NEAR_DIRTY
  sta H_COL_DIRTY
  sta $70D9
  rts
END-CODE
CODE HL_ADD_PLATFORM \ add a falling platform at H_C, H_R
  stx HL_X
  ldy H_BLOCKCOUNT
  lda #64
  sta BFALL,y
  lda #1
  sta BSTAT,y
  tya
  asl a
  asl a
  tax
  jsr HL_PLACE
  ldx HL_X
  inc H_BLOCKCOUNT
  jmp HL_EMPTIED
END-CODE
CODE HL_LOOSEN \ platforms whose time is over are cells no longer
  .fast RELEASE-PLATFORMS whole-later-loosen.fth rts
END-CODE
CODE HL_PLATFORM_CELL \ column in H_C, row in A, block offset in HF_B
  lda HF_I
  asl a
  asl a
  sta HF_B
  tax
  lda H_BLOCKS,x
  ldy H_BLOCKS+1,x
  jsr PIXEL_CELL
  sta H_C
  lda H_BLOCKS+2,x
  ldy H_BLOCKS+3,x
  jmp PIXEL_CELL
END-CODE
CODE HL_SOLID_ROW \ carry set if row A is solid at column H_C
  sta H_R
  tay
  lda H_C
  jsr H_FLAG_AT
  lsr a
  rts
END-CODE
CODE HL_MEETS_BLOCKS \ carry set if the platform overlaps another block
  ldy H_BLOCKCOUNT
loop: dey
  bmi no
  cpy HF_I
  beq loop
  tya
  asl a
  asl a
  tax
  sty HL_X
  ldy HF_B
  lda H_BLOCKS,y       \ to the side: -15 to 15
  sec
  sbc H_BLOCKS,x
  sta HF_LO
  lda H_BLOCKS+1,y
  sbc H_BLOCKS+1,x
  sta HF_HI
  lda HF_LO
  clc
  adc #15
  sta HF_LO
  lda HF_HI
  adc #0
  bne apart
  lda HF_LO
  cmp #31
  bcs apart
  lda H_BLOCKS+2,y     \ down: -8 to its height - 1
  sec
  sbc H_BLOCKS+2,x
  sta HF_LO
  lda H_BLOCKS+3,y
  sbc H_BLOCKS+3,x
  sta HF_HI
  lda HF_LO
  clc
  adc #8
  sta HF_LO
  lda HF_HI
  adc #0
  bne apart
  ldy HL_X
  lda BFALL,y
  and #64
  bne low
  lda HF_LO
  cmp #24
  bcs loop
yes: sec
  rts
low: lda HF_LO
  cmp #17
  bcs loop
  bcc yes
apart: ldy HL_X
  jmp loop
no: clc
  rts
END-CODE
CODE HL_MEETS \ block HF_I: carry set if it meets a solid cell or another block
  .fast PLATFORM-MEETS whole-later-meets.fth rts
END-CODE
CODE HL_INSIDE_BLOCKS \ HL_WELL = 1 unless a block covers his middle
  stx HL_X
  ldy H_BLOCKCOUNT
loop: dey
  bmi well
  tya
  asl a
  asl a
  tax
  lda H_X
  sec
  sbc H_BLOCKS,x
  sta HF_LO
  lda H_X+1
  sbc H_BLOCKS+1,x
  bne loop
  lda HF_LO
  cmp #16
  bcs loop
  lda H_Y
  sec
  sbc H_BLOCKS+2,x
  sta HF_LO
  lda H_Y+1
  sbc H_BLOCKS+3,x
  bne loop
  lda BFALL,y
  and #64
  bne low
  lda HF_LO
  cmp #16
  bcs loop
  bcc not
low: lda HF_LO
  cmp #9
  bcs loop
not: ldx HL_X
  lda #0
  sta HL_WELL
  rts
well: ldx HL_X
  lda #1
  sta HL_WELL
  rts
END-CODE
CODE HL_INSIDE \ HL_WELL = 1 if the point in his middle is in nothing solid
  .fast HERO-CENTRE whole-later-inside.fth rts
END-CODE
HEX
7F4F CONSTANT HY_YELL      \ AYELL of area-king.fth: he yells, all thin ice near the view loses 2
7F51 CONSTANT HY_LISTED    \ 1: all thin ice of the level is in the list. 0 with a new level, AREA_INIT
DECIMAL
CODE HL_FIND_THIN \ the first yell finds untouched thin ice
  inc HY_LISTED
  lda #0
  sta H_R
row: lda H_R           \ the first time: those that he has not touched yet have 60 left
  cmp ROWS
  bcs done
  lda #0
  ldy H_R
  jsr H_TILEXY
  ldy #41
cell: lda (KINDPTR),y
  cmp #K_THIN
  beq thin
more: dey
  bpl cell
  inc H_R
  bne row
thin: sty H_C
  jsr HL_THIN_RECORD
  bcs more
  lda H_WEBCOUNT
  cmp #96
  bcs more
  lda #60
  jsr HL_ADD_ICE_RECORD
  jmp more
done: rts
END-CODE
CODE HL_YELL_NEAR \ A = cell, Y = axis (0 or 2); carry clear near the view
  sta HL_PY        \ A = column, Y = 0, or row, Y = 2: carry clear if 16 * A - the view is from -111 to 415, or from -104 to 335
  asl a
  asl a
  asl a
  asl a
  sec
  sbc LOGICX,y
  sta HL_T
  lda HL_PY
  php                  \ the shifts take the carry
  lsr a
  lsr a
  lsr a
  lsr a
  plp
  sbc LOGICX+1,y
  sta HL_PY
  lda HL_T
  clc
  adc less,y
  sta HL_T
  lda HL_PY
  adc #0
  sta HL_PY
  lda HL_T
  cmp size,y
  lda HL_PY
  sbc size+1,y
  rts
less: .byte 111 0 104
size: .byte $0F $02 $B8 $01
END-CODE
CODE HL_YELL \ before HL_MELT, which takes 2 from marked records
  lda HY_YELL
  beq done
  stx HL_PX
  .fast MARK-YELLED-ICE whole-later-yell.fth ldx HL_PX
done: rts
END-CODE
CODE HL_LAST \ levels 9-12, when all else has moved
  jsr HL_YELL
  jsr HL_MELT
  jsr HL_LOOSEN
  stx HF_XS
  .fast SETTLE-PLATFORMS whole-later-last.fth ldx HF_XS
  jmp HL_INSIDE
END-CODE
CODE HL_INSERT_ICE \ make room in the pushable blocks for the cell H_C, H_R
  stx HF_XS
  ldy H_BLOCKCOUNT       \ make room at the end of the pushable blocks
slide: cpy LOOSE
  beq here
  lda BFALL-1,y
  sta BFALL,y
  lda BSTAT-1,y
  sta BSTAT,y
  tya
  asl a
  asl a
  tax
  .rep 4
  lda H_BLOCKS-4+I,x
  sta H_BLOCKS+I,x
  .end
  dey
  bpl slide
here: tya
  asl a
  asl a
  tax
  jsr HL_PLACE
  lda H_BLOCKS,x
  sta BOLDX,y
  lda #128               \ bit 7 reserves falling motion for this bank
  sta BFALL,y
  lda #1                 \ the map cell has already been cleared
  sta BSTAT,y
  inc LOOSE
  inc H_BLOCKCOUNT
  ldx HF_XS
  lda #1
  sta HF_GONE
  jmp HL_EMPTIED
END-CODE
CODE HL_ICEBLOCK \ H_C, H_R: release an ice cell as a pushable block. X stays. Carry set on success.
  .fast RELEASE-ICE whole-later-release.fth rts
END-CODE
CODE HL_ICEVIEW \ X = block offset. Carry set inside the live rectangle.
  .fast RELEASED-ICE-VISIBLE whole-later-view.fth rts
END-CODE
CODE HL_ICEGAP_BLOCKS \ shorten H_GAP at the next block
  lda BOX
  sec
  sbc #15
  sta HF_LO
  lda BOX+1
  sbc #0
  sta HF_HI
  lda H_BLOCKCOUNT
  asl a
  asl a
  sta H_I
  ldx #0
block:
  \ A width-16 sweep can overlap only origins at x - 15 through x + 15.
  lda H_BLOCKS,x
  sec
  sbc HF_LO
  tay
  and #$E0             \ keep the borrow for the upper-byte subtraction
  bne next
  lda H_BLOCKS+1,x
  sbc HF_HI
  bne next
  cpy #31
  bcs next
  lda H_BLOCKS+2,x
  sec
  sbc H_EDGE
  tay
  lda H_BLOCKS+3,x
  sbc H_EDGE+1
  beq below
  cmp #255
  bne next
  cpy #241
  bcc next
  cpy #248
  bcs stops
  \ The top of a platform is the same, but its body ends after nine pixels.
  txa
  lsr a
  lsr a
  tay
  lda BFALL,y
  and #64
  bne next
stops: lda #0
  beq least
below: tya
  beq stops
  cmp H_GAP
  bcs next
  sta H_GAP
  bcc next
least: sta H_GAP
  beq done
next: txa
  clc
  adc #4
  tax
  cpx H_I
  bne block
done: rts
END-CODE
CODE HL_ICEGAP \ X = block offset, HF_N pixels down. H_GAP = travel before contact.
  .fast ICE-FALL-GAP whole-later-gap.fth rts
END-CODE
CODE HL_ICESPEED \ advance the speed counter and set HF_N
  ldy HF_I
  lda BFALL,y
  cmp #142
  bcs speed
  adc #1
  sta BFALL,y
speed: and #127
  tay
  lda pixels-1,y
  sta HF_N
  rts
pixels: .byte 1 2 2 3 4 4 5 5 6 7 7 8 8 8
END-CODE
CODE HL_ICEADVANCE \ advance the block at X by H_GAP; carry set below the level
  lda H_GAP
  clc
  adc H_BLOCKS+2,x
  sta H_BLOCKS+2,x
  lda H_BLOCKS+3,x
  adc #0
  sta H_BLOCKS+3,x
  cmp #2
  bne done
  lda H_BLOCKS+2,x
  cmp #65
done: rts
END-CODE
CODE HL_WAKE_RANGE \ clear the settled bit from HF_SEEN up to HF_I
  ldy HF_SEEN
loop: lda BSTAT,y
  and #5
  sta BSTAT,y
  iny
  cpy HF_I
  bcc loop
  rts
END-CODE
CODE HL_ICESTEPS \ released ice falls before the hero, after the platforms move
  stx HF_XS
  .fast FALLING-ICE whole-later-ice-motion.fth ldx HF_XS
  rts
END-CODE
