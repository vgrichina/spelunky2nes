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
7D30 CONSTANT BFALL        \ fall counter. Bit 6 marks a platform, bit 7 marks released ice.
DECIMAL
10 CONSTANT K_STANDS
12 CONSTANT K_DUCKS
13 CONSTANT K_LOOKS
\ --- Olmec's body: the last 16 of H_BLOCKS, row by row ---
CODE HL_BODY \ part Y, X = 4 * Y; H_BEST = its y less his: carry set, he cannot come to it before the list is made again. X, Y stay
  lda H_BLOCKCOUNT
  sec
  sbc LOOSE
  cmp #16
  bne near             \ the boulder
  tya
  sec
  sbc LOOSE
  cmp #5               \ 5, 6, 9 and 10 lie behind others: only the parachute's look 32 below him comes so deep
  beq inner
  cmp #6
  beq inner
  cmp #9
  beq inner
  cmp #10
  bne outer
inner: lda H_BEST
  sec
  sbc #17
  cmp #16
  bcs far
outer: lda H_BEST           \ -64 to 56: he falls 15 in a step, and looks 32 below him
  clc
  adc #64
  cmp #121
  bcs far
  lda H_BLOCKS,x
  sec
  sbc H_X
  clc
  adc #52              \ -52 to 36
  cmp #89
  rts
near: clc
far: rts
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
  lda H_WEBCOUNT       \ from the last, which he has stood on lately
  sec
  sbc #3
  bcc whole
  tax
  lda H_C
loop: cmp H_WEBREC,x
  beq column
next: dex
  dex
  dex
  bpl loop
  bmi whole
column: lda H_WEBREC+1,x
  cmp H_R
  beq found
  lda H_C
  bcc next
  bcs next
found:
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
  pha
  lda BOX+1
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  sta H_C1
  lda BOXSIZE+2
  sec
  sbc #1
  clc
  adc BOX+2
  pha
  lda BOX+3
  adc #0
  tay
  pla
  jsr PIXEL_CELL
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
  bit HL_F
  bvs shape
  lda H_TEST_MASK
  cmp #8
  bne there
  lda BOX+2
  and #15
  cmp #1
  rts
shape: lda HL_F
  lsr a
  bcs low
  and #2
  bne vine
  lda H_TEST_MASK
  and #4
  bne no
  bit HL_F
  bpl there
  lda BOX+2
  and #15
  cmp #11
  rts
low: jsr HL_HEIGHT
  sta HL_T
  lda BOX+2
  and #15
  cmp HL_T
  rts
vine: lda BOX
  and #15
  beq no
  cmp #14
  rts
there: clc
  rts
no: sec
  rts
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
  lda H_C
  ldy H_R
  jsr H_FLAG_AT
  sta HL_F
  and #72
  beq whole
  bit HL_F
  bvs shape
  lda HL_T
  beq whole
notop: lda HL_F
  and #247
  rts
shape: lda HL_F
  lsr a
  bcs low
  and #4
  beq whole
  bit HL_F
  bpl whole
  lda HL_T
  cmp #11
  bcs notop
whole: lda HL_F
  rts
low: jsr HL_HEIGHT
  cmp HL_T
  beq gone
  bcs whole
gone: lda #0
  rts
END-CODE
CODE HL_COLUMN \ of his body, beside it or in it: H_C, H_R0 to H_R1
  lda H_BODYY
  and #15
  sta HL_T
  lda H_R0
  sta H_R
  jsr HL_CELL
  sta H_BEST
  lda H_R1
  cmp H_R
  beq one
  sta H_R
  lda #0
  sta HL_T
  jsr HL_CELL
  ora H_BEST
  rts
one: lda H_BEST
  rts
END-CODE
CODE HL_ROW \ H_R, H_C0 to H_C1, HL_T
  lda H_C0
  sta H_C
  jsr HL_CELL
  sta H_BEST
  lda H_C1
  cmp H_C
  beq one
  sta H_C
  jsr HL_CELL
  ora H_BEST
  rts
one: lda H_BEST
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
  lda H_C0
  sta H_C
  lda H_BODYX
  and #15
  bne left
  dec H_C
left: jsr HL_COLUMN
  and #1
  sta H_COL
  lda H_C1
  sta H_C
  lda H_BODYX
  clc
  adc H_BODYW
  and #15
  bne right
  inc H_C
right: jsr HL_COLUMN
  and #1
  asl a
  ora H_COL
  sta H_COL
  lda H_R0
  sta H_R
  lda H_BODYY
  sec
  sbc #1
  and #15
  sta HL_T
  cmp #15
  bne top
  dec H_R
top: jsr HL_ROW
  and #1
  asl a
  asl a
  ora H_COL
  sta H_COL
  lda H_R1
  sta H_R
  lda H_Y
  clc
  adc #8
  and #15
  sta HL_T
  bne bottom
  inc H_R
bottom: jsr HL_ROW
  tay
  and #1
  asl a
  asl a
  asl a
  ora H_COL
  sta H_COL
  tya
  and #8
  asl a
  asl a
  ora H_COL
  sta H_COL
  lda H_WIN_SAFE
  beq platform
  lda H_WIN_OR
  and #8
  beq ladder
platform: jsr HL_IN_TOP
  asl a
  ora H_COL
  sta H_COL
ladder: lda H_INPUT
  and #8
  beq done
  lda H_WIN_SAFE
  beq look
  lda H_WIN_OR
  and #4
  beq done
look: lda H_X
  sec
  sbc #2
  sta BOX
  lda H_X+1
  sbc #0
  sta BOX+1
  lda H_Y
  sec
  sbc #1
  sta BOX+2
  lda H_Y+1
  sbc #0
  sta BOX+3
  lda #5
  sta BOXSIZE
  lda #2
  sta BOXSIZE+2
  lda #4
  sta H_TEST_MASK
  lda #0
  sta H_MODE
  sta H_HIT
  jsr HL_CELLS
  lda H_HIT
  beq done
  lda H_COL
  ora #64
  sta H_COL
done: rts
END-CODE
\ --- points: flags of the cell at his x and y + A, -128 to 127 ---
CODE HL_AT
  ldy #0
  cmp #0
  bpl down
  dey
down: clc
  adc H_Y
  pha
  tya
  adc H_Y+1
  tay
  pla
  jsr PIXEL_CELL
  sta H_R
  lda H_X
  ldy H_X+1
  jsr PIXEL_CELL
  ldy H_R
  jmp H_FLAG_AT
END-CODE
CODE HL_BLOCK_BY_HIM \ HL_T: 1, a block near him is off the grid, still to be tested, or in his body
  stx HL_X
  ldy H_NEARCOUNT
loop: ldx H_NEAR-1,y
  txa                  \ a smash trap on its way can be in him from the side too
  lsr a
  lsr a
  cmp LOOSE
  bcs found
  lda H_BLOCKS+2,x
  ora H_BLOCKS,x
  and #15
  bne found
  lda H_BLOCKS+2,x
  eor #8               \ both aligned: a block in his row can still overlap his body
  cmp H_Y
  bne next
  lda H_X              \ nearby coordinates differ by less than a page
  sec
  sbc H_BLOCKS,x
  clc
  adc H_HALF
  beq next
  sta HL_T
  lda H_HALF
  asl a
  adc #15
  cmp HL_T
  bcs found
next: dey
  bne loop
  lda #0
  beq store
found: lda #1
store: sta HL_T
  ldx HL_X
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
  bne loop
  beq loop
done: tya
  rts
END-CODE
CODE HL_LIFTED \ characterStepEvent.gml 942-977: 5 up, to the side, down again. If a step of up to 5 took him farther than his speed, once more
  lda H_X
  sta H_PREVX
  lda H_X+1
  sta H_PREVX+1
  lda H_Y
  sta H_PREVY
  lda H_Y+1
  sta H_PREVY+1
  lda H_VX
  pha
  lda H_VX+1
  pha
  lda H_VY
  pha
  lda H_VY+1
  pha
  lda H_VX
  ldy H_VX+1
  jsr H_PIXEL_REG
  sta HL_PX
  lda H_VY
  ldy H_VY+1
  jsr H_PIXEL_REG
  sta HL_PY
  clc
  adc #5
  tay
  lda HL_PX
  jsr go
  lda HL_PY
  ora HL_PX
  beq done
  lda HL_PY
  bne done
  lda H_PREVY          \ up by 1 to 5
  sec
  sbc H_Y
  beq done
  bmi done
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
  bcs done
  sta $5205
  sta $5206
  lda $5205
  cmp HL_T
  bcs done
  ldy HL_T
  lda HL_ROOTS,y
  sta HL_T
  lda H_PREVX
  sta H_X
  lda H_PREVX+1
  sta H_X+1
  lda H_PREVY
  sta H_Y
  lda H_PREVY+1
  sta H_Y+1
  lda #5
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
  jsr go
done: pla
  sta H_VY+1
  pla
  sta H_VY
  pla
  sta H_VX+1
  pla
  sta H_VX
  rts
abs: bpl plus
  eor #255
  clc
  adc #1
plus: rts
go: sta H_VX+1         \ A pixels to the side, Y down, from 5 higher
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
  lda #0
  sta HL_COL
  lda H_WIN_SAFE
  beq look
  lda H_WIN_OR
  and #18
  beq done
look: lda #8
  jsr HL_AT
  and #19
  cmp #3
  bne above
  lda #2
  sta HL_COL
above: lda H_JP        \ only a stroke asks for it
  beq done
  jsr H_BODY
  jsr H_COARSE_BODY
  lda H_R0
  sta H_R
  lda H_BODYY
  and #15
  bne row
  dec H_R
row: jsr H_ROW_FLAGS
  and #16
  ora HL_COL
  sta HL_COL
done: rts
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
  lda #0
  sta HL_LAVA
  jsr HL_BELOW
  bcs out
  lda H_WIN_SAFE
  beq look
  lda H_WIN_OR
  and #16
  ora ASWIM
  bne look
  jmp H_FALL_DAMAGE_NATIVE
look: lda #6
  jsr HL_AT
  and #18
  cmp #18
  bne swim
  lda #0
  sta H_HP
  sta H_HP+1
  sta H_VX
  sta H_VX+1
  sta H_VY+1
  lda #26
  sta H_VY
  lda #1
  sta H_BOUNCED
  asl a
  sta HL_LAVA
  bne swim
out: lda #0            \ oPlayer1.gml 491-501
  sta H_HP
  sta H_HP+1
  sta H_VX
  sta H_VX+1
  sta H_VY
  sta H_VY+1
  lda #1
  sta H_BOUNCED
  sta HL_LAVA
swim: lda #0
  jsr HL_AT
  and #18
  sta HL_T
  cmp #16
  bne fall
  sta ASWIM
fall: lda HL_T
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
  lda HL_LAVA
  beq done
  lda #1
  sta H_DEAD
  lda #0
  sta H_LYING
done: rts
END-CODE
CODE HL_FLUID \ A = flags of the cell he is in; water sets H_YF
  lda H_WIN_SAFE
  beq look
  lda H_WIN_OR
  and #48
  beq air
look: lda #0
  jsr HL_AT
  sta HL_F
  and #32
  bne done
  lda HL_F
  and #16
  beq air
  lda H_FLIGHT
  and #254
  sta H_FLIGHT
  lda H_STATE
  cmp #16
  bne up
  lda H_VY+1
  bmi up
  ora H_VY
  beq up
  lda #2               \ 0.5
  bne friction
up: lda #247
  jsr HL_AT
  and #16
  beq top
  lda #8               \ 0.9, see HL_MULY
  bne friction
top: lda #6
friction: sta H_YF
  lda #0
  rts
air: lda #0
  sta ASWIM
done: rts
END-CODE
CODE HL_SLIP
  lda HL_COL
  and #2
  beq done
  lda H_STATE
  cmp #12
  beq done
  lda H_GEAR_LO
  and #HG_SPIKES
  bne done
  lda #5
  sta H_XF
  lda #6
  sta H_YF
done: rts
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
  lda H_DIR
  ldy #0
  cmp #0
  bpl right
  dey
right: clc
  adc H_X
  pha
  tya
  adc H_X+1
  tay
  pla
  jsr PIXEL_CELL
  sta H_C
  lda #250
  jsr one
  bcs done
  lda #251
one: clc
  adc H_Y
  pha
  lda H_Y+1
  adc #255
  tay
  pla
  jsr PIXEL_CELL
  tay
  lda H_C
  jsr H_FLAG_AT
  and #193
  eor #129
  cmp #1               \ carry clear if it is one
  bcc yes
  clc
  rts
yes: sec
done: rts
END-CODE
CODE HL_SPRUNG \ carry set: a long fall ends beside a spring
  lda H_FALL+1
  bne look
  lda H_FALL
  cmp #17
  bcs look
  rts
look: lda H_X
  sec
  sbc #8
  sta BOX
  lda H_X+1
  sbc #0
  sta BOX+1
  lda H_Y
  sec
  sbc #8
  sta BOX+2
  lda H_Y+1
  sbc #0
  sta BOX+3
  lda #17
  sta BOXSIZE
  lda #16
  sta BOXSIZE+2
  lda #0
  sta H_TEST_MASK
  jsr HL_CELLS         \ for its corners only
  lda H_R0
  jsr row
  bcs done
  lda H_R1
row: sta H_R
  lda H_C0
  jsr cell
  bcs done
  lda H_C1
cell: ldy H_R
  jsr H_TILEXY
  lda H_TILE
  eor #K_SPRING
  cmp #1
  bcc yes
  clc
  rts
yes: sec
done: rts
END-CODE
CODE HL_TOPS \ A = flags of the row H_R under him, H_C0 to H_C1: branches and leaves are no ground for the stunned
  sta HL_F
  bit HL_F
  bvc done
  lda H_C0
  jsr one
  cmp #8
  beq done
  lda H_C1
one: ldy H_R
  jsr H_FLAG_AT
  and #72
  cmp #8
  beq done
  lda #0
done: rts
END-CODE
CODE HL_ROUGH \ A = friction of what he bounces on: 0.8 on ice, else 0.3
  lda #16
  jsr HL_AT
  and #19
  cmp #3
  beq ice
  lda #1
  rts
ice: lda #4
  rts
END-CODE
\ --- thin ice melts: oThinIce.gml, reference/area-ice.js wear and melt ---
CODE HL_MARK \ cell H_C, H_R: if it is thin ice he touches it in this step
  lda H_C
  cmp COLS
  bcs done
  ldy H_R
  cpy ROWS
  bcs done
  jsr H_TILEXY
  ldy H_C
  lda (KINDPTR),y
  cmp #K_THIN
  bne done
  ldx H_WEBCOUNT
loop: dex
  dex
  dex
  bmi new
  lda H_WEBREC,x
  cmp H_C
  bne loop
  lda H_WEBREC+1,x
  cmp H_R
  bne loop
  lda H_WEBREC+2,x
  ora #128
  sta H_WEBREC+2,x
done: rts
new: ldx H_WEBCOUNT
  cpx #96
  bcc room
  ldx #0               \ the oldest is forgotten
  beq put
room: txa
  adc #3
  sta H_WEBCOUNT
put: lda H_C
  sta H_WEBREC,x
  lda H_R
  sta H_WEBREC+1,x
  lda #188             \ 60 and 128
  sta H_WEBREC+2,x
  rts
END-CODE
CODE HL_TOUCH \ before his step: his picture against 17 x 3 from 1 above each cell
  stx HL_PX
  lda #7
  ldy H_STUN
  bne low
  ldy H_STATE
  cpy #K_DUCKS
  bne upright
  ldy H_VX+1           \ at a speed of 3 or more he is drawn as one who runs
  bmi left
  cpy #3
  bcs wide
  bcc low
left: cpy #$FD
  bcc wide
  bne low
  ldy H_VX
  bne low
  beq wide
upright: cpy #K_STANDS
  beq slim
  cpy #K_LOOKS
  bne wide
slim: ldy #5           \ A = to the left, Y = to the right, less 1; HL_T = below him to the first row
  lda #6
  bne sides
wide: ldy #6
sides: sty HL_F
  ldy #6
  bne rows
low: ldy #7
  sty HL_F
  ldy #13
rows: sty HL_T
  sec                  \ the column of x - A - 1
  eor #255
  clc
  adc H_X
  pha
  lda H_X+1
  adc #255
  tay
  pla
  jsr PIXEL_CELL
  sta H_C0
  lda H_X
  clc
  adc HL_F
  pha
  lda H_X+1
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  sta H_C1
  lda H_Y
  clc
  adc #8
  pha
  lda H_Y+1
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  sta H_R1
  lda H_Y
  clc
  adc HL_T
  pha
  lda H_Y+1
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  sta H_R
row: lda H_R1
  cmp H_R
  bcc done
  lda H_C0
  sta H_C
column: jsr HL_MARK
  lda H_C
  cmp H_C1
  beq next
  inc H_C
  jmp column
next: inc H_R
  jmp row
done: ldx HL_PX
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
  ldy HL_PX
  lda H_WEBREC,y
  sta H_C
  lda H_WEBREC+1,y
  sta H_R
  lda H_WEBREC+2,y
  sta HL_PY
  rts
END-CODE
CODE HL_ICE_TIME \ HL_PY is left of record HL_PX
  ldy HL_PX
  lda HL_PY
  sta H_WEBREC+2,y
  rts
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
  lda #0
  jsr HL_PUT
  rts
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
CODE HL_FREE \ carry set: nothing solid in the row right below his feet; block HF_B counts 5 lower
  lda H_Y
  clc
  adc #8
  pha
  and #15
  sta HL_T
  beq look
  lda HF_SEEN
  beq look
  pla
  jmp blocks
look: lda H_Y+1
  adc #0               \ carry still from the sum, and, sta, lda and beq leave it
  tay
  pla
  jsr PIXEL_CELL
  sta H_R
  lda H_X
  sec
  sbc H_HALF
  pha
  lda H_X+1
  sbc #0
  tay
  pla
  jsr PIXEL_CELL
  jsr cell
  bcc no
  lda H_X
  clc
  adc H_HALF
  pha
  lda H_X+1
  adc #0
  tay
  pla
  sec
  sbc #1
  bcs same
  dey
same: jsr PIXEL_CELL
  jsr cell
  bcs seen
no: rts
seen: lda #1
  sta HF_SEEN
blocks: ldy H_BLOCKCOUNT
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
cell: sta H_C          \ carry clear if it is solid there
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
CODE HL_FALL \ block HF_I by HF_N, one pixel after the other: it takes him along, or pushes his head down
  lda HF_I
  asl a
  asl a
  sta HF_B
  tax
  lda HF_N
  beq done
  jsr HL_OVER
  bcc with
  lda H_BLOCKS+2,x
  clc
  adc HF_N
  sta H_BLOCKS+2,x
  bcc done
  inc H_BLOCKS+3,x
done: rts
with: lda #0
  sta HF_SEEN
loop: ldx HF_B
  lda H_Y
  sec
  sbc H_BLOCKS+2,x
  sta HF_LO
  lda H_Y+1
  sbc H_BLOCKS+3,x
  sta HF_HI
  lda HF_LO
  clc
  adc #9
  tay
  lda HF_HI
  adc #0
  bne head
  cpy #9
  bcs head
  jsr HL_FREE
  bcs along
  bcc down
head: lda HF_LO
  clc                  \ one more
  sbc H_TOP
  tay
  lda HF_HI
  sbc #0
  bne down
  cpy #9
  bcs down
  jsr HL_FREE
  bcc done
along: inc H_Y
  bne down
  inc H_Y+1
down: ldx HF_B
  inc H_BLOCKS+2,x
  bne next
  inc H_BLOCKS+3,x
next: dec HF_N
  bne loop
  rts
END-CODE
CODE HL_SINK \ before his step
  lda H_TIME
  ora H_TIME+1
  bne known
  sta HF_COUNT         \ a new level
  sta HF_GONE
known: lda HF_GONE
  beq none
  lda #0
  sta HF_GONE
  lda #1
  sta GRIDMOVED        \ so that the blocks are listed again
none: lda LOOSE
  cmp H_BLOCKCOUNT
  bcs done
  sta HF_I
  stx HF_XS
  jsr HL_UNREST
  sta H_NEAR_DIRTY
  sta H_COL_DIRTY
each: ldy HF_I
  cpy H_BLOCKCOUNT
  bcs end
  lda BFALL,y
  and #64
  beq next
  lda BFALL,y
  and #15
  sta HF_N
  jsr HL_FALL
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
  bcs out
next: inc HF_I
  bne each
out: ldy HF_I
  jsr HL_OUT
  jmp each
end: ldx HF_XS
done: jmp HL_ICESTEPS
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
  lda H_Y
  clc
  adc #8
  pha
  lda H_Y+1
  adc #0
  tay
  pla
  pha
  jsr PIXEL_CELL
  sta H_R
  pla
  and #15
  cmp #9
  bcs no
  sec
  rts
no: clc
  rts
END-CODE
CODE HL_LEFT_CELL \ H_C = column of his left side
  lda H_X
  sec
  sbc H_HALF
  pha
  lda H_X+1
  sbc #0
  tay
  pla
  jsr PIXEL_CELL
  sta H_C
  rts
END-CODE
CODE HL_RIGHT_CELL \ H_C = column of his right side; not 0: another than the left
  lda H_X
  clc
  adc H_HALF
  pha
  lda H_X+1
  adc #0
  tay
  pla
  sec
  sbc #1
  bcs same
  dey
same: jsr PIXEL_CELL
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
  ldy HF_COUNT
  lda H_C
  sta HF_LIST,y
  lda H_R
  sta HF_LIST+1,y
  lda HL_T
  sta HF_LIST+2,y
  tya
  clc
  adc #3
  sta HF_COUNT
  rts
END-CODE
CODE HL_RECORD \ record HF_I: cell H_C, H_R, time HL_T
  ldy HF_I
  lda HF_LIST,y
  sta H_C
  lda HF_LIST+1,y
  sta H_R
  lda HF_LIST+2,y
  sta HL_T
  rts
END-CODE
CODE HL_TIME \ HL_T is the time of record HF_I now
  ldy HF_I
  lda HL_T
  sta HF_LIST+2,y
  rts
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
CODE HL_LOOSEN \ platforms whose time is over are cells no longer
  lda BL_ON
  bne done
  ldy #0
each: cpy HF_COUNT
  bcs done
  lda HF_LIST+2,y
  bne next
  lda H_BLOCKCOUNT
  cmp #32
  bcs done
  sty HF_I
  lda HF_LIST,y
  sta H_C
  lda HF_LIST+1,y
  sta H_R
  jsr HL_KIND
  cmp #K_FALL
  bne blown            \ in this step something else has broken it
  jsr HL_CAVE
  lda #0
  jsr HL_PUT
  bcc done             \ the queue is full: in the next step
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
  jsr HL_EMPTIED
blown: ldy HF_I
  jsr HL_DROP
  ldy HF_I
  jmp each
next: iny
  iny
  iny
  bne each
done: rts
END-CODE
CODE HL_MEETS \ block HF_I: carry set if it meets a solid cell or another block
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
  jsr PIXEL_CELL
  jsr cell
  bcs yes
  ldx HF_B
  lda H_BLOCKS+2,x
  and #15
  cmp #8
  bcc blocks
  ldy H_R
  iny
  tya
  jsr cell
  bcs yes
blocks: ldy H_BLOCKCOUNT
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
cell: sta H_R          \ carry set if row A is solid there
  tay
  lda H_C
  jsr H_FLAG_AT
  lsr a
  rts
END-CODE
CODE HL_INSIDE \ HL_WELL = 1 if the point in his middle is in nothing solid
  lda H_Y
  ldy H_Y+1
  jsr PIXEL_CELL
  sta H_R
  lda H_X
  ldy H_X+1
  jsr PIXEL_CELL
  sta H_C
  ldy H_R
  jsr H_FLAG_AT
  sta HL_F
  lsr a
  bcc blocks
  bit HL_F
  bvc in
  jsr HL_HEIGHT
  sta HL_T
  lda H_Y
  and #15
  cmp HL_T
  bcc in
blocks: stx HL_X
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
in: lda #0
  sta HL_WELL
  rts
well: ldx HL_X
  lda #1
  sta HL_WELL
  rts
END-CODE
HEX
7F4F CONSTANT HY_YELL      \ AYELL of area-king.fth: he yells, all thin ice near the view loses 2
7F51 CONSTANT HY_LISTED    \ 1: all thin ice of the level is in the list. 0 with a new level, AREA_INIT
DECIMAL
CODE HL_YELL \ before HL_MELT, which takes 2 from all that is marked. In the yeti's lairs there are far less than 32 cells of thin ice
  lda HY_YELL
  bne yells
  rts
yells: lda #0
  sta HY_YELL
  stx HL_PX
  lda HY_LISTED
  bne listed
  inc HY_LISTED
  sta H_R
row: lda H_R           \ the first time: those that he has not touched yet have 60 left
  cmp ROWS
  bcs listed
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
  ldx H_WEBCOUNT
find: txa
  beq new
  dex
  dex
  dex
  lda H_WEBREC,x
  cmp H_C
  bne find
  lda H_WEBREC+1,x
  cmp H_R
  bne find
  beq more
new: ldx H_WEBCOUNT
  cpx #96
  bcs more
  tya
  sta H_WEBREC,x
  lda H_R
  sta H_WEBREC+1,x
  lda #60
  sta H_WEBREC+2,x
  inx
  inx
  inx
  stx H_WEBCOUNT
  bne more
listed: ldx #0
each: cpx H_WEBCOUNT
  bcs done
  lda H_WEBREC,x
  sta H_C
  ldy #0
  jsr near
  bcs next
  lda H_WEBREC+1,x
  sta H_R
  ldy #2
  jsr near
  bcs next
  lda #0
  ldy H_R
  jsr H_TILEXY
  ldy H_C
  lda (KINDPTR),y
  cmp #K_THIN          \ a bomb or something else may have taken it
  bne next
  lda H_WEBREC+2,x
  bpl mark
  and #127             \ he touches it too
  sec
  sbc #2
  beq least
  bpl mark
least: lda #1
mark: ora #128
  sta H_WEBREC+2,x
next: inx
  inx
  inx
  bne each
done: ldx HL_PX
  rts
near: sta HL_PY        \ A = column, Y = 0, or row, Y = 2: carry clear if 16 * A - the view is from -111 to 415, or from -104 to 335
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
CODE HL_LAST \ levels 9-12, when all else has moved
  jsr HL_YELL
  jsr HL_MELT
  jsr HL_LOOSEN
  stx HF_XS
  lda LOOSE
  sta HF_I
each: ldy HF_I
  cpy H_BLOCKCOUNT
  bcs end
  lda BFALL,y
  and #64
  beq fast
  jsr HL_MEETS
  ldy HF_I
  bcs breaks
  lda BFALL,y
  cmp #75
  bcs fast
  adc #1
  sta BFALL,y
fast: inc HF_I
  bne each
breaks: jsr HL_OUT       \ the wall it fell on breaks it: sndBreak, unless a creature has a sound in this step
  lda $7DFC            \ OLDNOISE of game-base.fth
  bne each
  lda #12
  sta $7DFC
  bne each
end: ldx HF_XS
  jmp HL_INSIDE
END-CODE
CODE HL_ICEBLOCK \ H_C, H_R: release an ice cell as a pushable block. X stays. Carry set on success.
  lda HL_OPEN
  beq no
  lda BL_ON
  bne no
  lda H_BLOCKCOUNT
  cmp #32
  bcs no
  jsr HL_KIND
  cmp #K_ICE
  bne no
  jsr HL_CAVE
  lda #0
  jsr HL_PUT
  bcc no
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
  jsr HL_EMPTIED
  sec
  rts
no: clc
  rts
END-CODE
CODE HL_ICEVIEW \ X = block offset. Carry set inside the live rectangle.
  lda H_BLOCKS,x
  sec
  sbc LOGICX
  tay
  lda H_BLOCKS+1,x
  sbc LOGICX+1
  sta HF_HI
  tya
  clc
  adc #15
  tay
  lda HF_HI
  adc #0
  beq vertical
  cmp #1
  bne outside
  cpy #79
  bcs outside
vertical: lda H_BLOCKS+2,x
  sec
  sbc LOGICY
  tay
  lda H_BLOCKS+3,x
  sbc LOGICY+1
  sta HF_HI
  tya
  clc
  adc #15
  tay
  lda HF_HI
  adc #0
  bne outside
  cpy #255
  bcs outside
  sec
  rts
outside: clc
  rts
END-CODE
CODE HL_ICEGAP \ X = block offset, HF_N pixels down. H_GAP = travel before contact.
  stx H_IGNORE
  lda H_BLOCKS,x
  sta BOX
  lda H_BLOCKS+1,x
  sta BOX+1
  lda H_BLOCKS+2,x
  clc
  adc #16
  sta BOX+2
  sta H_EDGE
  lda H_BLOCKS+3,x
  adc #0
  sta BOX+3
  sta H_EDGE+1
  lda #16
  sta BOXSIZE
  lda #0
  sta BOXSIZE+1
  sta BOXSIZE+3
  lda HF_N
  sta BOXSIZE+2
  sta H_GAP
  lda #3
  sta H_MODE
  lda #1
  sta H_TEST_MASK
  lda H_GAP
  sta H_SECOND
  lda #0
  sta H_HIT
  lda #255
  sta H_HITBLOCK
  jsr HL_CELLS          \ the same terrain sweep, including short cells
  lda H_GAP
  beq done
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
done: lda #255
  sta H_IGNORE
  rts
END-CODE
CODE HL_ICESTEPS \ Released ice falls before the hero, after the platforms move.
  stx HF_XS
  lda #255
  sta HF_SEEN
  lda #0
  sta HF_I
each: ldy HF_I
  cpy LOOSE
  bcs done
  lda BFALL,y
  bpl next
  lda BSTAT,y            \ it lies still
  and #2
  bne next
  tya
  asl a
  asl a
  tax
  stx HF_B
  lda H_BLOCKS,x         \ so that MOVE-BLOCKS sees a push in this step, once
  sta BOLDX,y
  jsr HL_ICEVIEW
  bcc next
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
  jsr HL_ICEGAP
  ldx HF_B
  lda H_GAP
  cmp HF_N
  bcs advance
  ldy HF_I
  lda #128
  sta BFALL,y
advance: lda H_GAP
  beq lies
  clc
  adc H_BLOCKS+2,x
  sta H_BLOCKS+2,x
  lda H_BLOCKS+3,x
  adc #0
  sta H_BLOCKS+3,x
  cmp #2
  bcc moved
  bne out
  lda H_BLOCKS+2,x
  cmp #65
  bcs out
moved: ldy HF_SEEN
  bmi first
  cpy HF_I
  bcs dirty
unrest: lda BSTAT,y     \ only these blocks could have settled since the last clear
  and #5
  sta BSTAT,y
  iny
  cpy HF_I
  bcc unrest
dirty: lda #1
  sta GRIDMOVED
  bne cached
first: jsr HL_UNREST
cached: sta H_NEAR_DIRTY
  sta H_COL_DIRTY
  lda HF_I
  clc
  adc #1
  sta HF_SEEN
next: inc HF_I
  bne each
lies: ldy HF_I
  lda BSTAT,y
  ora #2
  sta BSTAT,y
  bne next
out: ldy HF_I
  jsr HL_OUT
  lda HF_I
  sta HF_SEEN
  jmp each
done: ldx HF_XS
  rts
pixels: .byte 1 2 2 3 4 4 5 5 6 7 7 8 8 8   \ ceil(min(154 * step, 2048) / 256), steps 1 to 14
END-CODE
