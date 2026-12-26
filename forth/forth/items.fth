\ Configurable 8.8 item motion, using the shared solid-cell collision grid.
\ The caller specifies the physical box, coefficients and simulation clock.
HEX
VARIABLE ITEM_TIME
VARIABLE ITEM_GRAVITY
VARIABLE ITEM_MAX_FALL
VARIABLE ITEM_STOP_SPEED
VARIABLE ITEM_BOUNCE_MIN
2 BUFFER ITEM_OFFSET
2 BUFFER ITEM_SIDE_RATIO
2 BUFFER ITEM_TOP_RATIO
2 BUFFER ITEM_BOUNCE_RATIO
2 BUFFER ITEM_FRICTION_RATIO
\ Phase-local aliases of the drawing/dirty preparation scratch.
EA CONSTANT ITEM_SLOT
EB CONSTANT ITEM_CONTACT
E1 CONSTANT ITEM_VALUE
E3 CONSTANT ITEM_SIGN
E4 CONSTANT ITEM_DIVISOR
DB CONSTANT ITEM_PRODUCT
EC CONSTANT ITEM_VX
EE CONSTANT ITEM_VY
D5 CONSTANT ITEM_DX
D6 CONSTANT ITEM_DY
D7 CONSTANT ITEM_HIT_X
D8 CONSTANT ITEM_HIT_Y
D9 CONSTANT ITEM_CLEAR_BITS
\ Short sweeps keep the moving rectangle in tile-relative coordinates.
DA CONSTANT ITEM_POS
DC CONSTANT ITEM_CELL
DE CONSTANT ITEM_SIZE
E0 CONSTANT ITEM_END
VARIABLE ITEM_CACHE_EPOCH


\ Exact fractional clock: period = round(256/f). Split the period into
\ a power of two (mask) and an odd divisor d. For unsigned t, t is divisible
\ by d iff (t * inverse(d) mod 65536) <= floor(65535/d).
\ These small tables are indexed by the distinct periods, not velocities.
CODE ITEM_PERIOD
  .byte 0 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16
  .byte 15 14 13 12 12 11 11 10 10 9 9 8 8 8 8 7
  .byte 7 7 7 6 6 6 6 6 5 5 5 5 5 5 5 4
  .byte 4 4 4 4 4 4 4 4 4 3 3 3 3 3 3 3
  .byte 3 3 3 3 3 3 3 3 3 3 2 2 2 2 2 2
  .byte 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2
  .byte 2 2 2 2 2 2 2 1 1 1 1 1 1 1 1 1
  .byte 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1
  .byte 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1
  .byte 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1
  .byte 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0
  .byte 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0
  .byte 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0
  .byte 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0
  .byte 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0
  .byte 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0
END-CODE
CODE ITEM_PERIOD_MASK
  .byte 0 1 0 3 0 1 0 7 0 1 0 3 0 1 0 15
  .byte 0 1 3 0 0 1 3 31 0 0 0 63 0 127 255
END-CODE
CODE ITEM_PERIOD_INV_LO
  .byte 1 1 171 1 205 171 183 1 57 205 163 171 197 183 239 1
  .byte 241 57 205 61 167 197 183 1 173 131 251 1 253 1 1
END-CODE
CODE ITEM_PERIOD_INV_HI
  .byte 0 0 170 0 204 170 109 0 142 204 139 170 78 109 238 0
  .byte 240 142 204 207 55 78 109 0 27 190 250 0 252 0 0
END-CODE
CODE ITEM_PERIOD_LIMIT_LO
  .byte 255 255 85 255 51 85 146 255 113 51 69 85 177 146 17 255
  .byte 15 113 51 48 33 177 146 255 235 244 5 255 3 255 255
END-CODE
CODE ITEM_PERIOD_LIMIT_HI
  .byte 255 255 85 255 51 85 36 255 28 51 23 85 19 36 17 255
  .byte 15 28 51 12 11 19 36 255 6 5 5 255 3 255 255
END-CODE
CODE ITEM_PIXELS \ A,Y signed 8.8 -> A signed pixels
  cmp #0
  bne fractional
  tya
  rts
fractional: sty ITEM_SIGN
  cpy #0
  bpl quantize
  iny
  eor #$FF
  clc
  adc #1
quantize: sty ITEM_VALUE
  cmp #171
  bcs extra
  cmp #103
  bcc general_period
  lda ITEM_TIME
  and #1
  beq extra
  bne whole
general_period: tay
  lda ITEM_PERIOD,y
  tay
  lda ITEM_PERIOD_MASK,y
  and ITEM_TIME
  bne whole
  lda ITEM_PERIOD_LIMIT_HI,y
  cmp #$FF
  beq extra
  cmp #85
  beq mod_byte
  cmp #51
  beq mod_byte
  cmp #15
  beq mod_byte
  lda ITEM_TIME
  sta $5205
  lda ITEM_PERIOD_INV_LO,y
  sta $5206
  lda $5205
  sta ITEM_PRODUCT
  lda $5206
  sta ITEM_PRODUCT+1
  lda ITEM_TIME+1
  sta $5205
  lda $5205
  clc
  adc ITEM_PRODUCT+1
  sta ITEM_PRODUCT+1
  lda ITEM_TIME
  sta $5205
  lda ITEM_PERIOD_INV_HI,y
  sta $5206
  lda $5205
  clc
  adc ITEM_PRODUCT+1
  sta ITEM_PRODUCT+1
  lda ITEM_PERIOD_LIMIT_LO,y
  cmp ITEM_PRODUCT
  lda ITEM_PERIOD_LIMIT_HI,y
  sbc ITEM_PRODUCT+1
  bcc whole
  bcs extra
mod_byte: lda ITEM_TIME
  clc
  adc ITEM_TIME+1
  adc #0
  sta $5205
  lda ITEM_PERIOD_INV_LO,y
  sta $5206
  lda ITEM_PERIOD_LIMIT_LO,y
  cmp $5205
  bcc whole
extra: lda ITEM_VALUE
  ldy ITEM_SIGN
  bmi negative
  clc
  adc #1
  rts
negative: sec
  sbc #1
  rts
whole: lda ITEM_VALUE
  rts
END-CODE

\ Signed rational scaling. Round nearest, ties toward positive infinity.
\ Numerator <= denominator <= 255, denominator nonzero.
CODE ITEM_DIV_SMALL \ 16-bit product /3 or /5, result in ITEM_PRODUCT
  \ 256 = divisor*k + 1. Divide byte sum with an exact 8-bit
  \ reciprocal (171 >>9 for /3, 205 >>10 for /5).
  cmp #3
  bne five
  lda #85
  sta ITEM_VALUE
  lda #171
  bne setup
five: lda #51
  sta ITEM_VALUE
  lda #205
setup: sta $5206
  lda ITEM_PRODUCT
  clc
  adc ITEM_PRODUCT+1
  ldy #0
  bcc sum
  adc #0
  ldy ITEM_VALUE
sum: sta $5205
  sty ITEM_VALUE+1
  lda $5206
  lsr a
  ldy ITEM_DIVISOR
  cpy #3
  beq small
  lsr a
small: sta ITEM_PRODUCT
  lda ITEM_VALUE+1
  clc
  adc ITEM_PRODUCT
  sta ITEM_PRODUCT
  lda ITEM_PRODUCT+1
  sta $5205
  lda ITEM_VALUE
  sta $5206
  lda $5205
  clc
  adc ITEM_PRODUCT
  sta ITEM_PRODUCT
  lda $5206
  adc #0
  sta ITEM_PRODUCT+1
  rts
END-CODE
CODE ITEM_FQ0
  .byte 0 0 0 0 1 1 1 2 2 2 3 3 3 3 4 4
END-CODE
CODE ITEM_FR0
  .byte 0 3 6 9 2 5 8 1 4 7 0 3 6 9 2 5
END-CODE
CODE ITEM_FQ1
  .byte 0 4 9 14 19 24 28 33 38 43 48 52 57 62 67 72
END-CODE
CODE ITEM_FR1
  .byte 0 8 6 4 2 0 8 6 4 2 0 8 6 4 2 0
END-CODE
CODE ITEM_FQ2L
  .byte 0 76 153 230 51 128 204 25 102 179 0 76 153 230 51 128
  .byte 204 25 102 179 0 76 153 230 51 128 204 25 102 179 0 76
  .byte 153
END-CODE
CODE ITEM_FQ2H
  .byte 0 0 0 0 1 1 1 2 2 2 3 3 3 3 4 4
  .byte 4 5 5 5 6 6 6 6 7 7 7 8 8 8 9 9
  .byte 9
END-CODE
CODE ITEM_FR2
  .byte 0 8 6 4 2 0 8 6 4 2 0 8 6 4 2 0
  .byte 8 6 4 2 0 8 6 4 2 0 8 6 4 2 0 8
  .byte 6
END-CODE
CODE ITEM_FADJUST
  .byte 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1
  .byte 1 1 1 1 2 2 2 2 2 2 2 2 2 2 3 3
  .byte 3 3
END-CODE
CODE ITEM_FRICTION_MAG \ ITEM_VALUE magnitude, ITEM_SIGN original sign.
lda ITEM_VALUE
  and #15
  tay
  lda ITEM_FQ0,y
  sta ITEM_PRODUCT
  lda ITEM_FR0,y
  sta ITEM_PRODUCT+2
  lda ITEM_VALUE
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda ITEM_FQ1,y
  clc
  adc ITEM_PRODUCT
  sta ITEM_PRODUCT
  lda ITEM_FR1,y
  clc
  adc ITEM_PRODUCT+2
  sta ITEM_PRODUCT+2
  ldy ITEM_VALUE+1
  lda ITEM_FQ2L,y
  clc
  adc ITEM_PRODUCT
  sta ITEM_PRODUCT
  lda ITEM_FQ2H,y
  adc #0
  sta ITEM_PRODUCT+1
  lda ITEM_FR2,y
  clc
  adc ITEM_PRODUCT+2
  ldy ITEM_SIGN
  bpl positive
  adc #4
  bcc adjustment
positive: adc #5
adjustment: tay
  lda ITEM_FADJUST,y
  clc
  adc ITEM_PRODUCT
  sta ITEM_PRODUCT
  bcc sign
  inc ITEM_PRODUCT+1
sign: lda ITEM_SIGN
  bpl result
  sec
  lda #0
  sbc ITEM_PRODUCT
  sta ITEM_PRODUCT
  lda #0
  sbc ITEM_PRODUCT+1
  sta ITEM_PRODUCT+1
result: lda ITEM_PRODUCT
  ldy ITEM_PRODUCT+1
  rts
END-CODE
CODE ITEM_FRICTION_3_10 \ Signed 3/10, |v| <= 8447. Split into two nibbles and a byte.
  lda ITEM_VALUE+1
  sta ITEM_SIGN
  bpl positive
  sec
  lda #0
  sbc ITEM_VALUE
  sta ITEM_VALUE
  lda #0
  sbc ITEM_VALUE+1
  sta ITEM_VALUE+1
positive: jmp ITEM_FRICTION_MAG
END-CODE
CODE ITEM_SCALE \ ITEM_VALUE signed, A = numerator, Y = denominator
  cpy #10
  bne half
  cmp #3
  bne multiply
  lda ITEM_VALUE+1
  cmp #33
  bcc friction
  cmp #$E0
  bcs friction
  lda #3
  bne multiply
friction: jmp ITEM_FRICTION_3_10
half: cpy #2
  bne multiply
  cmp #1
  bne multiply
  lda ITEM_VALUE+1
  cmp #$80
  ror a
  tay
  lda ITEM_VALUE
  ror a
  adc #0
  bcc half_done
  iny
half_done: rts
multiply: sty ITEM_DIVISOR
  sta $5206
  lda ITEM_VALUE+1
  sta ITEM_SIGN
  bpl positive
  sec
  lda #0
  sbc ITEM_VALUE
  sta ITEM_VALUE
  lda #0
  sbc ITEM_VALUE+1
  sta ITEM_VALUE+1
positive: lda ITEM_VALUE
  sta $5205
  lda $5205
  sta ITEM_PRODUCT
  lda $5206
  sta ITEM_PRODUCT+1
  lda ITEM_VALUE+1
  sta $5205
  lda $5205
  clc
  adc ITEM_PRODUCT+1
  sta ITEM_PRODUCT+1
  lda $5206
  adc #0
  sta ITEM_PRODUCT+2
  lda ITEM_DIVISOR
  ldy ITEM_SIGN
  bpl bias
  sec
  sbc #1
bias: lsr a
  clc
  adc ITEM_PRODUCT
  sta ITEM_PRODUCT
  bcc divide
  inc ITEM_PRODUCT+1
  bne divide
  inc ITEM_PRODUCT+2
divide: lda ITEM_DIVISOR
  sec
  sbc #1
  and ITEM_DIVISOR
  bne general_div
  lda ITEM_DIVISOR
shift: cmp #1
  beq signed_result
  lsr a
  lsr ITEM_PRODUCT+2
  ror ITEM_PRODUCT+1
  ror ITEM_PRODUCT
  jmp shift
general_div: lda ITEM_DIVISOR
  cmp #10
  bne odd_div
  lsr ITEM_PRODUCT+2
  ror ITEM_PRODUCT+1
  ror ITEM_PRODUCT
  lda #5
  sta ITEM_DIVISOR
odd_div: cmp #3
  beq small_odd
  cmp #5
  bne long_div
small_odd: ldy ITEM_PRODUCT+2
  bne long_div
  jsr ITEM_DIV_SMALL
  jmp signed_result
long_div: lda #0
  ldy #24
bit: asl ITEM_PRODUCT
  rol ITEM_PRODUCT+1
  rol ITEM_PRODUCT+2
  rol a
  bcs subtract
  cmp ITEM_DIVISOR
  bcc next
subtract: sbc ITEM_DIVISOR
  inc ITEM_PRODUCT
next: dey
  bne bit
signed_result: lda ITEM_SIGN
  bpl result
  sec
  lda #0
  sbc ITEM_PRODUCT
  sta ITEM_PRODUCT
  lda #0
  sbc ITEM_PRODUCT+1
  sta ITEM_PRODUCT+1
result: lda ITEM_PRODUCT
  ldy ITEM_PRODUCT+1
  rts
END-CODE
CODE ITEM-SCALE ( v numerator denominator -- n )
  lda 4,x
  sta ITEM_VALUE
  lda 5,x
  sta ITEM_VALUE+1
  lda 2,x
  ldy 0,x
  jsr ITEM_SCALE
  inx
  inx
  inx
  inx
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE ITEM-PIXELS ( velocity -- pixels )
  lda 0,x
  ldy 1,x
  jsr ITEM_PIXELS
  sta 0,x
  ldy #0
  cmp #0
  bpl done
  dey
done: sty 1,x
  rts
END-CODE
CODE ITEM_BOX \ Build the top-left collision rectangle for slot X.
  lda #0
  sta BOXSIZE+1
  sta BOXSIZE+3
  lda OWIDTH,x
  sta BOXSIZE
  lda OHEIGHT,x
  sta BOXSIZE+2
  ldy #0
  lda ITEM_OFFSET
  bpl xpositive
  dey
xpositive: clc
  adc OXL,x
  sta BOX
  tya
  adc OXH,x
  sta BOX+1
  ldy #0
  lda ITEM_OFFSET+1
  bpl ypositive
  dey
ypositive: clc
  adc OYL,x
  sta BOX+2
  tya
  adc OYH,x
  sta BOX+3
  rts
END-CODE
CODE ITEM_READ_LINE \ Read one fixed column or row across a half-open tile span.
  lda FIRSTPERP
  cmp LASTPERP
  bne multiple
  ldx AX
  bne single_row
  tay
  lda CELL
  jmp single
single_row: ldy CELL
single: jsr SOLID_AT
  ldx AX
  cmp #0
  rts
multiple: lda LASTPERP
  ldx AX
  cpx #0
  bne vertical
  cmp ROWS
  bcs solid
  lda FIRSTPERP
  cmp ROWS
  bcs solid
  lda CELL
  cmp COLS
  bcs solid
  ldy FIRSTPERP
  jsr CELL_PTR
  lda FIRSTPERP
  sta PERP
row: ldy #0
  lda (PTR),y
  tay
  lda $C540,y
  and #1
  bne solid
  lda PERP
  cmp LASTPERP
  beq clear
  inc PERP
  lda PTR
  clc
  adc COLS
  sta PTR
  bcc row
  inc PTR+1
  bne row
vertical: cmp COLS
  bcs solid
  lda FIRSTPERP
  cmp COLS
  bcs solid
  ldy CELL
  cpy ROWS
  bcs solid
  lda #0
  jsr CELL_PTR
  ldy FIRSTPERP
col: lda (PTR),y
  tax
  lda $C540,x
  and #1
  bne solid
  cpy LASTPERP
  beq clear
  iny
  bne col
clear: ldx AX
  lda #0
  rts
solid: ldx AX
  lda #1
  rts
END-CODE
CODE ITEM_LINE \ A,Y pixel position of outside face, X axis
  stx AX
  jsr PIXEL_CELL
  sta CELL
  txa
  eor #2
  tax
  lda BOX,x
  ldy BOX+1,x
  jsr PIXEL_CELL
  sta FIRSTPERP
  lda BOXSIZE,x
  sec
  sbc #1
  clc
  adc BOX,x
  tay
  lda BOX+1,x
  adc #0
  sta TEMP
  tya
  ldy TEMP
  jsr PIXEL_CELL
  sta LASTPERP
  jmp ITEM_READ_LINE
END-CODE
CODE ITEM_AXIS \ A = signed delta, X = axis; short motion crosses at most one line
  sta DELTA
  stx AX
  lda #0
  sta HIT
  lda DELTA
  beq done
  bmi negative
  cmp #16
  bcs sweep
  lda BOXSIZE,x
  sec
  sbc #1
  clc
  adc BOX,x
  sta EDGE
  lda BOX+1,x
  adc #0
  sta EDGE+1
  lda EDGE
  and #15
  clc
  adc DELTA
  cmp #16
  bcc move
  lda EDGE
  clc
  adc DELTA
  tay
  lda EDGE+1
  adc #0
  sta TEMP
  tya
  ldy TEMP
  jsr ITEM_LINE
  beq move
  lda #1
  sta HIT
  lda EDGE
  and #15
  eor #15
  sta DELTA
  jmp move
negative: cmp #$F1
  bcc sweep
  lda BOX,x
  and #15
  clc
  adc DELTA
  bpl move
  lda BOX,x
  clc
  adc DELTA
  tay
  lda BOX+1,x
  adc #$FF
  sta TEMP
  tya
  ldy TEMP
  jsr ITEM_LINE
  beq move
  lda #1
  sta HIT
  ldx AX
  lda BOX,x
  and #15
  eor #$FF
  clc
  adc #1
  sta DELTA
move: ldx AX
  ldy #0
  lda DELTA
  bpl add
  dey
add: clc
  adc BOX,x
  sta BOX,x
  tya
  adc BOX+1,x
  sta BOX+1,x
done: lda DELTA
  rts
sweep: lda DELTA
  jmp SWEEP_AXIS
END-CODE
CODE ITEM_PROBE \ A = +/-1, X = axis, result A = contact
  cmp #0
  bmi left
  lda BOX,x
  clc
  adc BOXSIZE,x
  tay
  and #15
  bne none
  lda BOX+1,x
  adc #0
  sta TEMP
  tya
  ldy TEMP
  jmp ITEM_LINE
left: lda BOX,x
  and #15
  bne none
  lda BOX,x
  sec
  sbc #1
  tay
  lda BOX+1,x
  sbc #0
  sta TEMP
  tya
  ldy TEMP
  jmp ITEM_LINE
none: lda #0
  rts
END-CODE
CODE ITEM_SCALE_X \ X = offset of ratio from ITEM_SIDE_RATIO
  lda ITEM_VX
  sta ITEM_VALUE
  lda ITEM_VX+1
  sta ITEM_VALUE+1
  lda ITEM_SIDE_RATIO,x
  ldy ITEM_SIDE_RATIO+1,x
  jsr ITEM_SCALE
  sta ITEM_VX
  sty ITEM_VX+1
  rts
END-CODE
CODE ITEM_SCALE_Y
  lda ITEM_VY
  sta ITEM_VALUE
  lda ITEM_VY+1
  sta ITEM_VALUE+1
  lda ITEM_SIDE_RATIO,x
  ldy ITEM_SIDE_RATIO+1,x
  jsr ITEM_SCALE
  sta ITEM_VY
  sty ITEM_VY+1
  rts
END-CODE
CODE ITEM_NEGATE_X
  sec
  lda #0
  sbc ITEM_VX
  sta ITEM_VX
  lda #0
  sbc ITEM_VX+1
  sta ITEM_VX+1
  rts
END-CODE
CODE ITEM_NEGATE_Y
  sec
  lda #0
  sbc ITEM_VY
  sta ITEM_VY
  lda #0
  sbc ITEM_VY+1
  sta ITEM_VY+1
  rts
END-CODE
CODE ITEM_CLEAR_AXIS \ A = starting low pixel, Y = size, DELTA = motion
  and #15
  sta ITEM_VALUE
  sty ITEM_VALUE+1
  lda DELTA
  bmi negative
  tya
  sec
  sbc #1
  clc
  adc ITEM_VALUE
  and #15
  clc
  adc DELTA
  cmp #15
  bcs check
  lda ITEM_VALUE
  clc
  adc DELTA
  and #15
  beq check
  sec
  rts
negative: lda ITEM_VALUE
  clc
  adc DELTA
  bmi check
  beq check
  clc
  adc ITEM_VALUE+1
  and #15
  beq check
  sec
  rts
check: clc
  rts
END-CODE
CODE ITEM_ADVANCE_POSITION \ X = slot, signed realized deltas
  ldy #0
  lda ITEM_DX
  bpl xpositive
  dey
xpositive: clc
  adc OXL,x
  sta OXL,x
  tya
  adc OXH,x
  sta OXH,x
  ldy #0
  lda ITEM_DY
  bpl ypositive
  dey
ypositive: clc
  adc OYL,x
  sta OYL,x
  tya
  adc OYH,x
  sta OYH,x
  rts
END-CODE
CODE ITEM_FREE_GRAVITY
  ldx ITEM_SLOT
  lda OVYL,x
  clc
  adc ITEM_GRAVITY
  sta ITEM_VY
  lda OVYH,x
  adc ITEM_GRAVITY+1
  bmi save
  tay
  lda ITEM_VY
  cmp ITEM_MAX_FALL
  tya
  sbc ITEM_MAX_FALL+1
  bcc within
  lda ITEM_MAX_FALL
  sta ITEM_VY
  lda ITEM_MAX_FALL+1
  bpl save
within: tya
save: sta OVYH,x
  lda ITEM_VY
  sta OVYL,x
  lda #0
  sta ITEM_CONTACT
  rts
END-CODE
CODE ITEM_ADVANCE_FREE
  jsr ITEM_ADVANCE_POSITION
  jmp ITEM_FREE_GRAVITY
END-CODE
CODE ITEM_BOX_ADVANCE \ A delta, X axis; no collision possible
  ldy #0
  cmp #0
  bpl positive
  dey
positive: clc
  adc BOX,x
  sta BOX,x
  tya
  adc BOX+1,x
  sta BOX+1,x
  rts
END-CODE
CODE ITEM_TILE_SPAN \ X axis 0/1
  lda ITEM_SIZE,x
  sec
  sbc #1
  clc
  adc ITEM_POS,x
  lsr a
  lsr a
  lsr a
  lsr a
  clc
  adc ITEM_CELL,x
  sta ITEM_END,x
  rts
END-CODE
CODE ITEM_TILE_COORDS \ Short-motion rectangle in cell coordinates and nibbles.
  ldx ITEM_SLOT
  ldy #0
  lda ITEM_OFFSET
  bpl xpos
  dey
xpos: clc
  adc OXL,x
  sta TEMP
  and #15
  sta ITEM_POS
  tya
  adc OXH,x
  tay
  lda TEMP
  jsr PIXEL_CELL
  sta ITEM_CELL
  ldy #0
  lda ITEM_OFFSET+1
  bpl ypos
  dey
ypos: clc
  adc OYL,x
  sta TEMP
  and #15
  sta ITEM_POS+1
  tya
  adc OYH,x
  tay
  lda TEMP
  jsr PIXEL_CELL
  sta ITEM_CELL+1
  lda OWIDTH,x
  sta ITEM_SIZE
  lda OHEIGHT,x
  sta ITEM_SIZE+1
  ldx #0
  jsr ITEM_TILE_SPAN
  inx
  jmp ITEM_TILE_SPAN
END-CODE
CODE ITEM_TILE_LINE \ X axis 0/1, A = fixed grid cell; preserve axis in AX
  stx AX
  sta CELL
  txa
  eor #1
  tay
  lda ITEM_CELL,y
  sta FIRSTPERP
  lda ITEM_END,y
  sta LASTPERP
  jmp ITEM_READ_LINE
END-CODE
CODE ITEM_TILE_AXIS \ X axis 0/1, delta in ITEM_DX,x, magnitude <=15
  lda #0
  sta ITEM_HIT_X,x
  lda ITEM_DX,x
  beq done
  bmi negative
  lda ITEM_SIZE,x
  sec
  sbc #1
  clc
  adc ITEM_POS,x
  and #15
  sta ITEM_VALUE+1
  clc
  adc ITEM_DX,x
  cmp #16
  bcc move
  lda ITEM_END,x
  clc
  adc #1
  jsr ITEM_TILE_LINE
  bne blocked
  inc ITEM_END,x        \ only an unblocked leading-edge crossing changes the far cell
  jmp move
blocked: lda #1
  sta ITEM_HIT_X,x
  lda ITEM_VALUE+1
  eor #15
  sta ITEM_DX,x
  jmp move
negative: lda ITEM_POS,x
  clc
  adc ITEM_DX,x
  bpl far_edge
  lda ITEM_CELL,x
  sec
  sbc #1
  jsr ITEM_TILE_LINE
  beq far_edge
  lda #1
  sta ITEM_HIT_X,x
  lda ITEM_POS,x
  eor #$FF
  clc
  adc #1
  sta ITEM_DX,x
far_edge: lda ITEM_SIZE,x
  sec
  sbc #1
  clc
  adc ITEM_POS,x
  and #15
  clc
  adc ITEM_DX,x
  bpl move
  dec ITEM_END,x        \ the far edge can trail through its cell independently
move: lda ITEM_POS,x
  clc
  adc ITEM_DX,x
  bmi previous
  cmp #16
  bcc position
  inc ITEM_CELL,x
  bne wrap
  dec ITEM_END,x        \ preserve the outside-cell sentinel on an unsigned wrap
previous: dec ITEM_CELL,x
wrap: and #15
position: sta ITEM_POS,x
done: rts
END-CODE
CODE ITEM_TILE_POS \ X axis; contact on positive face
  lda ITEM_POS,x
  clc
  adc ITEM_SIZE,x
  and #15
  bne none
  lda ITEM_END,x
  clc
  adc #1
  jmp ITEM_TILE_LINE
none: lda #0
  rts
END-CODE
CODE ITEM_TILE_NEG \ X axis; contact on negative face
  lda ITEM_POS,x
  bne none
  lda ITEM_CELL,x
  sec
  sbc #1
  jmp ITEM_TILE_LINE
none: lda #0
  rts
END-CODE
CODE ITEM_STILL_KEY \ Stationary, clear rectangle; key is tile spans and alignment.
  lda ITEM_CELL
  cmp #64
  bcs invalid
  lda ITEM_CELL+1
  cmp #64
  bcs invalid
  .rep 2
  lda ITEM_END+I
  sec
  sbc ITEM_CELL+I
  ror a
  ror a
  ror a
  and #$C0             \ Put the low two span bits above the cell number.
  ora ITEM_CELL+I
  sta ITEM_SIGN+I
  .end
  lda #0
  sta ITEM_VALUE+1
  lda ITEM_POS
  bne right
  inc ITEM_VALUE+1
right: lda ITEM_POS
  clc
  adc ITEM_SIZE
  and #15
  bne top
  lda ITEM_VALUE+1
  ora #2
  sta ITEM_VALUE+1
top: lda ITEM_POS+1
  bne bottom
  lda ITEM_VALUE+1
  ora #4
  sta ITEM_VALUE+1
bottom: lda ITEM_POS+1
  clc
  adc ITEM_SIZE+1
  and #15
  bne ready
  lda ITEM_VALUE+1
  ora #8
  sta ITEM_VALUE+1
ready: sec
  rts
invalid: clc
  rts
END-CODE
CODE ITEM_STILL_VALID \ Y = validity byte index; mask in E5
  lda ITEM_CACHE_EPOCH
  cmp GRID_EPOCH
  bne invalidate
  lda ITEM_CACHE_EPOCH+1
  cmp GRID_EPOCH+1
  beq current
invalidate: lda GRID_EPOCH
  sta ITEM_CACHE_EPOCH
  lda GRID_EPOCH+1
  sta ITEM_CACHE_EPOCH+1
  lda #0
  .rep 8
  sta ITEM_CACHE_VALID+I
  .end
current: lda ITEM_SLOT
  and #7
  tay
  lda bits,y
  sta $E5
  lda ITEM_SLOT
  lsr a
  lsr a
  lsr a
  tay
  lda ITEM_CACHE_VALID,y
  and $E5
  rts
bits: .byte 1 2 4 8 16 32 64 128
END-CODE
CODE ITEM_STILL_CONTACT \ C set and A = contacts on a cached supported stationary item
  jsr ITEM_STILL_VALID
  beq miss
  jsr ITEM_STILL_KEY
  bcc miss
  ldx ITEM_SLOT
  lda REST_COL,x
  cmp ITEM_SIGN
  bne miss
  lda REST_ROW,x
  cmp ITEM_DIVISOR
  bne miss
  lda REST_OLDLOOK,x
  cmp ITEM_VALUE+1
  bne miss
  lda REST_NEWLOOK,x
  sec
  rts
miss: clc
  rts
END-CODE
CODE ITEM_STILL_SAVE \ Cache only supported stationary rectangles.
  jsr ITEM_STILL_KEY
  bcc done
  jsr ITEM_STILL_VALID
  lda ITEM_CACHE_VALID,y
  ora $E5
  sta ITEM_CACHE_VALID,y
  ldx ITEM_SLOT
  lda ITEM_SIGN
  sta REST_COL,x
  lda ITEM_DIVISOR
  sta REST_ROW,x
  lda ITEM_VALUE+1
  sta REST_OLDLOOK,x
  lda ITEM_CONTACT
  sta REST_NEWLOOK,x
done: lda ITEM_CONTACT
  rts
END-CODE
CODE ITEM_TILE_CONTACTS
  lda #0
  sta ITEM_CONTACT
  lda ITEM_CLEAR_BITS
  and #2
  bne sides
  lda ITEM_HIT_Y
  beq ground
  lda ITEM_VY+1
  bmi ceiling_blocked
  inc ITEM_CONTACT
  jmp top
ground: ldx #1
  jsr ITEM_TILE_POS
  beq top
  inc ITEM_CONTACT
top: ldx #1
  jsr ITEM_TILE_NEG
  beq sides
top_hit: lda ITEM_CONTACT
  ora #2
  sta ITEM_CONTACT
sides: lda ITEM_CLEAR_BITS
  and #1
  bne done
  lda ITEM_DY
  bne side_probe
  lda ITEM_HIT_X
  bne side_hit
side_probe: ldx #0
  jsr ITEM_TILE_NEG
  bne side_hit
  ldx #0
  jsr ITEM_TILE_POS
  beq done
side_hit: lda ITEM_CONTACT
  ora #4
  sta ITEM_CONTACT
done: rts
ceiling_blocked: lda #2  \ an upward hit can also leave the floor touching
  sta ITEM_CONTACT
  ldx #1
  jsr ITEM_TILE_POS
  beq sides
  inc ITEM_CONTACT
  jmp sides
END-CODE
CODE ITEM_DYNAMIC_CONTACTS
  jsr DYN_CONTACTS
  sta ITEM_CONTACT
  and #1
  bne top
  lda #1
  ldx #2
  jsr ITEM_PROBE
  beq top
  inc ITEM_CONTACT
top: lda ITEM_CONTACT
  and #2
  bne sides
  lda #$FF
  ldx #2
  jsr ITEM_PROBE
  beq sides
  lda ITEM_CONTACT
  ora #2
  sta ITEM_CONTACT
sides: lda ITEM_CONTACT
  and #4
  bne done
  lda #$FF
  ldx #0
  jsr ITEM_PROBE
  bne side
  lda #1
  ldx #0
  jsr ITEM_PROBE
  beq done
side: lda ITEM_CONTACT
  ora #4
  sta ITEM_CONTACT
done: rts
END-CODE
CODE ITEM_NEAR_ONE \ X slot; C set when this one-block shortcut applies.
  lda OWIDTH,x
  cmp #129
  bcs general
  sta BOXSIZE
  ldy #0
  lda ITEM_OFFSET
  bpl xpositive
  dey
xpositive: clc
  adc OXL,x
  sta BOX
  tya
  adc OXH,x
  sta BOX+1
  ldx #0
  ldy #0
  jsr DYN_SINGLE_AXIS
  bcc far
  ldx ITEM_SLOT
  lda OHEIGHT,x
  cmp #129
  bcs general
  sta BOXSIZE+2
  ldy #0
  lda ITEM_OFFSET+1
  bpl ypositive
  dey
ypositive: clc
  adc OYL,x
  sta BOX+2
  tya
  adc OYH,x
  sta BOX+3
  ldx #2
  ldy #1
  jsr DYN_SINGLE_AXIS
  bcc far
  lda #0
  sta BOXSIZE+1
  sta BOXSIZE+3
  sta DYN_NEAR_LIST
  .rep 8
  sta DYN_NEAR_BITS+I
  .end
  lda #1
  sta DYN_NEAR_BITS
  sta DYN_NEAR_COUNT
  ldx ITEM_SLOT
  sec
  rts
far: lda #0
  sta DYN_NEAR_COUNT
  ldx ITEM_SLOT
  sec
  rts
general: ldx ITEM_SLOT
  clc
  rts
END-CODE
CODE ITEM_MOTION_TILE_BOX \ short rectangle after a broadphase, BOX is still the original rectangle
  ldx #0
  ldy #0
axis: lda BOX,x
  and #15
  sta ITEM_POS,y
  lda BOX+1,x
  bmi negative
  .rep 4
  asl a
  .end
  sta ITEM_CELL,y
  lda BOX,x
  .rep 4
  lsr a
  .end
  ora ITEM_CELL,y
  jmp cell
negative: lda #255
cell: sta ITEM_CELL,y
  lda BOXSIZE,x
  sta ITEM_SIZE,y
  sec
  sbc #1
  clc
  adc ITEM_POS,y
  .rep 4
  lsr a
  .end
  clc
  adc ITEM_CELL,y
  sta ITEM_END,y
  inx
  inx
  iny
  cpy #2
  bcc axis
  rts
END-CODE
CODE ITEM_MOTION_SMALL_GRID \ A=0 no candidate, 1 occupied exact grid bins, 2 use general broadphase
  lda SOLIDS_COUNT
  cmp #DYN_GRID_FROM
  bcc fallback
  lda DYN_GRID_VALID
  beq fallback
  lda BOXSIZE
  cmp #33
  bcs fallback
  lda BOXSIZE+2
  cmp #33
  bcs fallback
  lda DYN_DX
  clc
  adc #15
  cmp #31
  bcs fallback
  lda DYN_DY
  clc
  adc #15
  cmp #31
  bcs fallback
  lda BOX+1
  ora BOX+3
  cmp #4
  bcs fallback
  \ Each small swept interval covers its origin bin and at most one neighbour on either side.
  lda BOX
  asl a
  lda BOX+1
  rol a
  tax
  lda DYN_BITS,x
  sta DYN_BIT
  lda BOX
  and #127
  sta TEMP
  lda DYN_DX
  bmi xlow
  lda #0
xlow: sec
  sbc #16
  clc
  adc TEMP
  bpl xhigh
  lda DYN_BITS,x
  lsr a
  ora DYN_BIT
  sta DYN_BIT
xhigh: lda DYN_DX
  bpl xsize
  lda #0
xsize: clc
  adc BOXSIZE
  clc
  adc TEMP
  cmp #128
  bcc rows
  lda DYN_BITS,x
  asl a
  ora DYN_BIT
  sta DYN_BIT
rows: lda BOX+3
  asl a
  asl a
  sta DYN_RECORD
  lda BOX+2
  asl a
  rol a
  rol a
  and #3
  ora DYN_RECORD
  tay
  lda DYN_GRID,y
  sta DYN_RECORD
  lda BOX+2
  and #63
  sta TEMP
  lda DYN_DY
  bmi ylow
  lda #0
ylow: sec
  sbc #16
  clc
  adc TEMP
  bpl yhigh
  cpy #0
  beq yhigh
  lda DYN_GRID-1,y
  ora DYN_RECORD
  sta DYN_RECORD
yhigh: lda DYN_DY
  bpl ysize
  lda #0
ysize: clc
  adc BOXSIZE+2
  clc
  adc TEMP
  cmp #64
  bcc test
  cpy #15
  beq test
  lda DYN_GRID+1,y
  ora DYN_RECORD
  sta DYN_RECORD
test: lda DYN_RECORD
  and DYN_BIT
  beq empty
  lda #1
empty: rts
fallback: lda #2
  rts
END-CODE
CODE ITEM_MOTION \ X slot, return contact bits 1 ground, 2 top, 4 side
  stx ITEM_SLOT
  lda OVXL,x
  ldy OVXH,x
  jsr ITEM_PIXELS
  sta ITEM_DX
  lda OVYL,x
  ldy OVYH,x
  jsr ITEM_PIXELS
  sta ITEM_DY
  lda SOLIDS_COUNT
  beq clear_check
  cmp #1
  bne broad
  jsr ITEM_NEAR_ONE
  bcc broad
  cmp #0
  beq clear_check
  jmp dynamic
broad: jsr ITEM_BOX
  jsr ITEM_MOTION_SMALL_GRID
  beq empty_near
  cmp #2
  beq general
  jsr DYN_CLEAR_NEAR
  jsr DYN_BOUNDS
  lda #1
  jsr DYN_SCAN_BOUNDED
  jmp candidates
empty_near: jsr DYN_CLEAR_NEAR
  beq candidates        \ clearing the list returns A=0, Z set
general: jsr DYN_NEAR_BOX
candidates: ldx ITEM_SLOT
  cmp #0
  beq clear_check
  jmp dynamic
clear_check: lda #0
  sta ITEM_CLEAR_BITS
  lda ITEM_DX
  sta DELTA
  lda OXL,x
  clc
  adc ITEM_OFFSET
  ldy OWIDTH,x
  jsr ITEM_CLEAR_AXIS
  bcc test_y
  inc ITEM_CLEAR_BITS
test_y: lda ITEM_DY
  sta DELTA
  lda OYL,x
  clc
  adc ITEM_OFFSET+1
  ldy OHEIGHT,x
  jsr ITEM_CLEAR_AXIS
  bcc slow
  lda ITEM_CLEAR_BITS
  ora #2
  sta ITEM_CLEAR_BITS
  cmp #3
  bne slow
  jmp ITEM_ADVANCE_FREE
slow: lda OVXL,x
  sta ITEM_VX
  lda OVXH,x
  sta ITEM_VX+1
  lda OVYL,x
  sta ITEM_VY
  lda OVYH,x
  sta ITEM_VY+1
  lda OWIDTH,x
  cmp #33
  bcs grid
  lda OHEIGHT,x
  cmp #33
  bcs grid
  lda ITEM_DX
  cmp #16
  bcc short_x
  cmp #$F1
  bcc grid
short_x: lda ITEM_DY
  cmp #16
  bcc short_y
  cmp #$F1
  bcc grid
short_y: lda SOLIDS_COUNT
  cmp #2
  bcc origin
  jsr ITEM_MOTION_TILE_BOX
  jmp stationary
origin: jsr ITEM_TILE_COORDS
stationary: lda ITEM_VX
  ora ITEM_VX+1
  ora ITEM_VY
  ora ITEM_VY+1
  bne tile_move
  jsr ITEM_STILL_CONTACT
  bcc tile_move
  rts
tile_move: ldx #0
  jsr ITEM_TILE_AXIS
  ldx #1
  jsr ITEM_TILE_AXIS
  ldx ITEM_SLOT
  jsr ITEM_ADVANCE_POSITION
  jsr ITEM_TILE_CONTACTS
  lda ITEM_CONTACT
  bne tile_contact
  jmp ITEM_FREE_GRAVITY
tile_contact: and #1
  beq tile_physics
  lda ITEM_VX
  ora ITEM_VX+1
  ora ITEM_VY
  ora ITEM_VY+1
  bne tile_physics
  jmp ITEM_STILL_SAVE
tile_physics: jmp gravity
grid: ldx ITEM_SLOT
  jsr ITEM_BOX
  lda #0
  sta ITEM_HIT_X
  sta ITEM_HIT_Y
  lda ITEM_CLEAR_BITS
  and #1
  bne free_x
  lda ITEM_DX
  ldx #0
  jsr ITEM_AXIS
  sta ITEM_DX
  lda HIT
  sta ITEM_HIT_X
  jmp vertical
free_x: lda ITEM_DX
  ldx #0
  jsr ITEM_BOX_ADVANCE
vertical: lda ITEM_CLEAR_BITS
  and #2
  bne free_y
  lda ITEM_DY
  ldx #2
  jsr ITEM_AXIS
  sta ITEM_DY
  lda HIT
  sta ITEM_HIT_Y
  jmp moved
free_y: lda ITEM_DY
  ldx #2
  jsr ITEM_BOX_ADVANCE
moved: ldx ITEM_SLOT
  jsr ITEM_ADVANCE_POSITION
  lda #0
  sta ITEM_CONTACT
  lda ITEM_CLEAR_BITS
  and #2
  bne left
  lda ITEM_HIT_Y
  beq ground_probe
  lda ITEM_VY+1
  bmi ceiling_blocked
  inc ITEM_CONTACT
  jmp top
ground_probe: lda #1
  ldx #2
  jsr ITEM_PROBE
  beq top
  inc ITEM_CONTACT
top: lda ITEM_HIT_Y
  beq top_probe
  lda ITEM_VY+1
  bmi top_hit
top_probe: lda #$FF
  ldx #2
  jsr ITEM_PROBE
  beq left
top_hit: lda ITEM_CONTACT
  ora #2
  sta ITEM_CONTACT
left: lda ITEM_CLEAR_BITS
  and #1
  bne gravity
  lda ITEM_DY
  bne left_probe
  lda ITEM_HIT_X
  bne side
left_probe: lda #$FF
  ldx #0
  jsr ITEM_PROBE
  bne side
  lda #1
  ldx #0
  jsr ITEM_PROBE
  beq gravity
side: lda ITEM_CONTACT
  ora #4
  sta ITEM_CONTACT
  jmp gravity
ceiling_blocked: lda #2  \ full rectangle may touch both vertical faces
  sta ITEM_CONTACT
  lda #1
  ldx #2
  jsr ITEM_PROBE
  beq left
  inc ITEM_CONTACT
  jmp left
dynamic:
  lda OVXL,x
  sta ITEM_VX
  lda OVXH,x
  sta ITEM_VX+1
  lda OVYL,x
  sta ITEM_VY
  lda OVYH,x
  sta ITEM_VY+1
  lda ITEM_DX
  ldx #0
  jsr DYN_CLIP_AXIS
  ldx #0
  jsr SWEEP_AXIS
  sta ITEM_DX
  lda ITEM_DY
  ldx #2
  jsr DYN_CLIP_AXIS
  ldx #2
  jsr SWEEP_AXIS
  sta ITEM_DY
  ldx ITEM_SLOT
  jsr ITEM_ADVANCE_POSITION
  jsr ITEM_DYNAMIC_CONTACTS
gravity: lda ITEM_CONTACT
  bne contact_physics
  jmp ITEM_FREE_GRAVITY
contact_physics: cmp #1
  beq floor
  and #1
  bne horizontal
  lda ITEM_VY
  clc
  adc ITEM_GRAVITY
  sta ITEM_VY
  lda ITEM_VY+1
  adc ITEM_GRAVITY+1
  sta ITEM_VY+1
  bmi horizontal
  lda ITEM_VY
  cmp ITEM_MAX_FALL
  lda ITEM_VY+1
  sbc ITEM_MAX_FALL+1
  bcc horizontal
  lda ITEM_MAX_FALL
  sta ITEM_VY
  lda ITEM_MAX_FALL+1
  sta ITEM_VY+1
horizontal: lda ITEM_CONTACT
  and #4
  beq ceiling
  lda ITEM_VX
  ora ITEM_VX+1
  beq ceiling
  jsr ITEM_NEGATE_X
  ldx #0
  jsr ITEM_SCALE_X
ceiling: lda ITEM_CONTACT
  and #2
  beq floor
  lda ITEM_VY+1
  bpl floor
  jsr ITEM_NEGATE_Y
  ldx #2
  jsr ITEM_SCALE_Y
floor: lda ITEM_CONTACT
  and #1
  beq save
  lda ITEM_VY+1
  bmi stop_y
  lda ITEM_BOUNCE_MIN
  cmp ITEM_VY
  lda ITEM_BOUNCE_MIN+1
  sbc ITEM_VY+1
  bcs stop_y
  lda ITEM_BOUNCE_RATIO
  cmp #1
  bne generic_bounce
  lda ITEM_BOUNCE_RATIO+1
  cmp #2
  bne generic_bounce
  \ For positive v, round(-v/2) = -floor(v/2).
  lsr ITEM_VY+1
  ror ITEM_VY
  jsr ITEM_NEGATE_Y
  jmp friction
generic_bounce: jsr ITEM_NEGATE_Y
  ldx #4
  jsr ITEM_SCALE_Y
  jmp friction
stop_y: lda #0
  sta ITEM_VY
  sta ITEM_VY+1
friction: lda ITEM_VX
  ora ITEM_VX+1
  beq save
  lda ITEM_VX
  sta ITEM_VALUE
  lda ITEM_VX+1
  sta ITEM_SIGN
  bpl speed
  sec
  lda #0
  sbc ITEM_VALUE
  sta ITEM_VALUE
  lda #0
  sbc ITEM_VX+1
speed: tay
  sty ITEM_VALUE+1
  lda ITEM_VALUE
  cmp ITEM_STOP_SPEED
  tya
  sbc ITEM_STOP_SPEED+1
  bcs scale_x
  lda #0
  sta ITEM_VX
  sta ITEM_VX+1
  beq save
scale_x: lda ITEM_FRICTION_RATIO
  cmp #3
  bne generic_friction
  lda ITEM_FRICTION_RATIO+1
  cmp #10
  bne generic_friction
  lda ITEM_VALUE+1
  cmp #33
  bcs generic_friction
  jsr ITEM_FRICTION_MAG
  sta ITEM_VX
  sty ITEM_VX+1
  jmp save
generic_friction: ldx #6
  jsr ITEM_SCALE_X
save: ldx ITEM_SLOT
  lda ITEM_VX
  sta OVXL,x
  lda ITEM_VX+1
  sta OVXH,x
  lda ITEM_VY
  sta OVYL,x
  lda ITEM_VY+1
  sta OVYH,x
  lda ITEM_CONTACT
  rts
END-CODE
CODE ITEM-STEP ( slot -- contact-bits )
  stx XS
  lda 0,x
  tax
  jsr ITEM_MOTION
  ldx XS
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE

\ Lifecycle primitives. A nonzero holder means carried.
\ A queued tile restoration must succeed before pickup, launch or removal.
: ITEM-VALID? ( slot -- flag )
  DUP 40 U< IF OBJECT-AT C@ 0= 0= ELSE DROP 0 THEN ;
: ITEM-HELD? ( slot -- flag ) OHOLDER + C@ 0= 0= ;
: ITEM-AWAKE? ( slot -- flag )
  DUP ITEM-VALID? IF DUP ITEM-HELD? 0= SWAP OFL + C@ 5 AND 1 = AND
  ELSE DROP 0 THEN ;
CODE ITEM_STOP_SLOT \ X = slot; leave it at rest without changing its holder
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  sta OXF,x
  sta OYF,x
  rts
END-CODE
CODE ITEM_WAKE_SLOT \ X = valid index; C set if a live slot can leave its tile overlay
  lda OTYPE,x
  beq empty
  jsr REST_REMOVE_SLOT
  bcc done
  lda OSTATUS,x
  and #$FA
  sta OSTATUS,x
done: rts
empty: clc
  rts
END-CODE
CODE ITEM-STOP ( slot -- )
  stx XS
  lda 0,x
  tax
  jsr ITEM_STOP_SLOT
  ldx XS
  inx
  inx
  rts
END-CODE
CODE ITEM-PICKUP ( slot holder -- ok )
  lda 1,x
  ora 3,x
  bne bad
  lda 0,x
  beq bad
  lda 2,x
  cmp #64
  bcs bad
  stx XS
  tax
  jsr ITEM_WAKE_SLOT
  bcc asleep
  jsr ITEM_STOP_SLOT
  ldy XS
  lda 0,y
  sta OHOLDER,x
  ldx XS
  lda #$FF
  bne result
asleep: ldx XS
bad: lda #0
result: inx
  inx
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE ITEM-LAUNCH ( slot vx vy -- ok )
  lda 0,x
  sta ITEM_VY
  lda 1,x
  sta ITEM_VY+1
  lda 2,x
  sta ITEM_VX
  lda 3,x
  sta ITEM_VX+1
  lda 5,x
  bne bad
  lda 4,x
  cmp #64
  bcs bad
  stx XS
  tax
  jsr ITEM_WAKE_SLOT
  bcc asleep
  lda #0
  sta OHOLDER,x
  sta OXF,x
  sta OYF,x
  lda ITEM_VX
  sta OVXL,x
  lda ITEM_VX+1
  sta OVXH,x
  lda ITEM_VY
  sta OVYL,x
  lda ITEM_VY+1
  sta OVYH,x
  lda OFL,x
  ora #1
  sta OFL,x
  ldx XS
  lda #$FF
  bne result
asleep: ldx XS
bad: lda #0
result: inx
  inx
  inx
  inx
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE ITEM-SETTLED? ( slot -- flag ) \ ITEM-REST has validated the slot
  ldy 0,x
  lda OVXL,y
  ora OVXH,y
  ora OVYL,y
  ora OVYH,y
  beq yes
  lda #0
  beq result
yes: lda #$FF
result: sta 0,x
  sta 1,x
  rts
END-CODE
\ The overlay stores its origin cell in six bits per coordinate. The
\ remaining bits encode exact support for a small, tile-representable item:
\ col bit6 = left neighbour, bit7 = two columns; row bit6 = next row,
\ bit7 = packed support. Other profiles stay as sprites.
CODE ITEM-REST-GEOMETRY ( slot -- ok )
  stx XS
  lda 0,x
  sta ITEM_SLOT
  tax
  jsr ITEM_BOX
  lda SOLIDS_COUNT
  beq geometry
  lda #0
  sta DYN_DX
  sta DYN_DY
  jsr DYN_NEAR_BOX
  beq geometry
  jsr DYN_CONTACTS
  and #1
  beq geometry
  lda #1
  ldx #2
  jsr ITEM_PROBE
  beq invalid   \ only the dynamic block supports this item
geometry: ldx ITEM_SLOT
  lda OXL,x
  ldy OXH,x
  jsr PIXEL_CELL
  cmp #64
  bcs invalid
  sta ITEM_VALUE
  lda BOX
  ldy BOX+1
  jsr PIXEL_CELL
  sta ITEM_SIGN
  lda ITEM_VALUE
  sec
  sbc ITEM_SIGN
  beq span
  cmp #1
  bne invalid
  lda ITEM_VALUE
  ora #$40
  sta ITEM_VALUE
span: lda BOXSIZE
  sec
  sbc #1
  clc
  adc BOX
  tay
  lda BOX+1
  adc #0
  sta TEMP
  tya
  ldy TEMP
  jsr PIXEL_CELL
  sec
  sbc ITEM_SIGN
  beq row
  cmp #1
  bne invalid
  lda ITEM_VALUE
  ora #$80
  sta ITEM_VALUE
row: ldx ITEM_SLOT
  lda OYL,x
  ldy OYH,x
  jsr PIXEL_CELL
  cmp #64
  bcs invalid
  sta ITEM_VALUE+1
  lda BOX+2
  clc
  adc BOXSIZE+2
  tay
  lda BOX+3
  adc #0
  sta TEMP
  tya
  ldy TEMP
  jsr PIXEL_CELL
  sec
  sbc ITEM_VALUE+1
  beq mark
  cmp #1
  bne invalid
  lda ITEM_VALUE+1
  ora #$40
  sta ITEM_VALUE+1
mark: lda ITEM_VALUE+1
  ora #$80
  sta ITEM_VALUE+1
  lda #$FF
  bne result
invalid: lda #0
result: ldx XS
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE ITEM-REST-RECORD ( slot -- )
  ldy 0,x
  lda ITEM_VALUE
  sta REST_COL,y
  lda ITEM_VALUE+1
  sta REST_ROW,y
  inx
  inx
  rts
END-CODE
: ITEM-REST ( slot -- ok )
  DUP ITEM-VALID? IF
    DUP ITEM-HELD? 0= OVER ITEM-SETTLED? AND IF
      DUP ITEM-REST-GEOMETRY IF
        DUP REST-PLACE IF ITEM-REST-RECORD -1 EXIT THEN
      THEN
    THEN
  THEN DROP 0 ;
: ITEM-COLLECT ( slot -- ok )
  DUP ITEM-VALID? IF OBJECT-TRY-FREE ELSE DROP 0 THEN ;
CODE ITEM-TIMER-STEP ( slot -- expired ) \ true only on transition 1 -> 0
  stx XS
  lda 1,x
  bne no
  lda 0,x
  cmp #64
  bcs no
  tax
  lda OTYPE,x
  beq no
  lda OTIMERL,x
  ora OTIMERH,x
  beq no
  lda OTIMERL,x
  bne low
  dec OTIMERH,x
low: dec OTIMERL,x
  lda OTIMERL,x
  ora OTIMERH,x
  bne no
  lda #$FF
  bne result
no: lda #0
result: ldx XS
  sta 0,x
  sta 1,x
  rts
END-CODE
\ Cell edits for caller-selected areas and deployable tile lines.
\ -1 changed, 0 retry (queue full), 1 skipped or outside.
CODE ITEM-CELL-FLAGS ( col row -- flags|-1 )
  lda 1,x
  ora 3,x
  bne invalid
  lda 2,x
  ldy 0,x
  jsr CELL_PTR
  bcc invalid
  ldy #0
  lda (PTR),y
  tay
  lda $C540,y
  ldy #0
  beq result
invalid: lda #$FF
  tay
result: inx
  inx
  sta 0,x
  sty 1,x
  rts
END-CODE
: ITEM-EDIT-SKIP ( kind look col row -- result ) 2DROP 2DROP 1 ;
: ITEM-EDIT-CELL ( kind look col row require-mask -- result )
  >R 2DUP ITEM-CELL-FLAGS DUP -1 = IF DROP R> DROP ITEM-EDIT-SKIP EXIT THEN
  R@ AND R> = IF CHANGE-CELL ELSE ITEM-EDIT-SKIP THEN ;
: ITEM-EXTEND-CELL ( kind look col row block-mask -- result )
  >R 2DUP ITEM-CELL-FLAGS DUP -1 = IF DROP R> DROP ITEM-EDIT-SKIP EXIT THEN
  R> AND IF ITEM-EDIT-SKIP ELSE CHANGE-CELL THEN ;
CODE ITEM-INTERSECTS? ( slot -- flag ) \ caller supplies BOX2/SIZE2
  stx XS
  lda 0,x
  tax
  jsr ITEM_BOX
  jsr BOX_TOUCH
  ldx XS
  cmp #0
  beq result
  lda #$FF
result: sta 0,x
  sta 1,x
  rts
END-CODE
DECIMAL
