\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ What the hero of levels 5-16 has besides hero.fth: water, lava, ice, vines, branches, leaves and low cells, as in
\ reference/gml-hero.js. Flags of a cell are those of compiler/hero-later.js: 1 solid, 2 ice (with 16: lava), 4 ladder, 8 top,
\ 16 water or lava, 32 web, 64 of another shape, 128 tree or branch.
HEX
7F39 CONSTANT ASWIM        \ not 0: he swims. The creatures read it
7F78 CONSTANT HL_COL       \ 16: water right above him, 2: he stands on ice
7F79 CONSTANT HL_LAVA      \ 1: he burns in this step
7F7A CONSTANT HL_OPEN      \ 1: no floor below the last row; set with the level
7F7B CONSTANT HL_F         \ scratch: flags of the cell looked at last
7F7C CONSTANT HL_T
7F7D CONSTANT HL_X
7F7E CONSTANT HL_PX       \ pixels of this step
7F7F CONSTANT HL_PY
C5C0 CONSTANT HL_ROOTS     \ 8 times the root of 0-61, compiler/hero-later.js
DECIMAL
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
CODE HL_LIFTS \ not 0: he walks where the original's lift for slopes shows, by a low cell or a block that is not on the grid
  lda H_VX
  ora H_VX+1
  beq no
  lda H_STUN
  ora H_DEAD
  bne no
  lda H_STATE
  sec
  sbc #10
  cmp #4
  bcs no
  lda H_COL
  and #4
  bne no
  jsr HL_NEAR
  bne yes
  lda H_NEARCOUNT
  beq no
  cmp #255
  beq yes
  lda H_Y
  and #15
  cmp #8
  bne yes
  stx HL_X
  ldy H_NEARCOUNT
loop: ldx H_NEAR-1,y
  lda H_BLOCKS+2,x
  and #15
  bne found
  dey
  bne loop
  ldx HL_X
no: lda #0
  rts
found: ldx HL_X
yes: lda #1
  rts
END-CODE
CODE HL_QUOTIENT \ A = m, |pixels| in HL_F, root in HL_T: m * pixels / root * 0.9, rounded -> A
  sta $5205
  lda HL_F
  sta $5206
  lda $5205            \ at most 36
  sta $5205
  lda #72
  sta $5206
  lda $5205
  sta H_MULL
  lda $5206
  sta H_MULH
  lda HL_T
  asl a
  asl a
  sta H_MULQ
  lda #0
  rol a
  sta H_MULQ+1
  lda H_MULQ
  clc
  adc HL_T
  sta H_MULQ           \ 5 roots, at most 315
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
  cmp #7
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
CODE HL_FLUIDS \ before his step: swimming, burning, the fall
  lda #0
  sta HL_LAVA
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
  bne done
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
