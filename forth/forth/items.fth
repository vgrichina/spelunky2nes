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
VARIABLE ITEM_SLOT
VARIABLE ITEM_CONTACT
VARIABLE ITEM_VALUE
VARIABLE ITEM_SIGN
VARIABLE ITEM_DIVISOR
3 BUFFER ITEM_PRODUCT
VARIABLE ITEM_VX
VARIABLE ITEM_VY

\ Fractional speed period = round(256/f). A period of 256 is encoded as zero.
CODE ITEM_PERIOD
  .byte 0 0 128 85 64 51 43 37 32 28 26 23 21 20 18 17
  .byte 16 15 14 13 13 12 12 11 11 10 10 9 9 9 9 8
  .byte 8 8 8 7 7 7 7 7 6 6 6 6 6 6 6 5
  .byte 5 5 5 5 5 5 5 5 5 4 4 4 4 4 4 4
  .byte 4 4 4 4 4 4 4 4 4 4 3 3 3 3 3 3
  .byte 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3 3
  .byte 3 3 3 3 3 3 3 2 2 2 2 2 2 2 2 2
  .byte 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2
  .byte 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2
  .byte 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2
  .byte 2 2 2 2 2 2 2 2 2 2 2 1 1 1 1 1
  .byte 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1
  .byte 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1
  .byte 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1
  .byte 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1
  .byte 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1
END-CODE
CODE ITEM_PIXELS \ A,Y signed 8.8 -> A signed pixels; magnitude <= 127
  sta ITEM_VALUE
  sty ITEM_VALUE+1
  sty ITEM_SIGN
  cpy #0
  bpl positive
  sec
  lda #0
  sbc ITEM_VALUE
  sta ITEM_VALUE
  lda #0
  sbc ITEM_VALUE+1
  sta ITEM_VALUE+1
positive: ldy ITEM_VALUE
  beq whole
  lda ITEM_PERIOD,y
  bne modulo
  lda ITEM_TIME
  beq extra
  bne whole
modulo: cmp #1
  beq extra
  sta ITEM_DIVISOR
  sec
  sbc #1
  and ITEM_DIVISOR
  bne general_mod
  lda ITEM_DIVISOR
  sec
  sbc #1
  and ITEM_TIME
  beq extra
  bne whole
general_mod: lda ITEM_TIME
  sta ITEM_PRODUCT
  lda ITEM_TIME+1
  sta ITEM_PRODUCT+1
  bne full_clock
  lda ITEM_PRODUCT
  sta ITEM_PRODUCT+1
  ldy #8
  bne clock_start
full_clock: ldy #16
clock_start: lda #0
bit: asl ITEM_PRODUCT
  rol ITEM_PRODUCT+1
  rol a
  cmp ITEM_DIVISOR
  bcc next
  sbc ITEM_DIVISOR
next: dey
  bne bit
  cmp #0
  bne whole
extra: inc ITEM_VALUE+1
whole: lda ITEM_VALUE+1
  ldy ITEM_SIGN
  bpl done
  eor #$FF
  clc
  adc #1
done: rts
END-CODE

\ Signed rational scaling. Round nearest, ties toward positive infinity.
\ Numerator <= denominator <= 255, denominator nonzero.
CODE ITEM_SCALE \ ITEM_VALUE signed, A = numerator, Y = denominator
  sty ITEM_DIVISOR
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
general_div: lda #0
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
CODE ITEM_SAVE_BOX
  ldx ITEM_SLOT
  ldy #0
  lda ITEM_OFFSET
  bpl xpositive
  dey
xpositive: sta ITEM_VALUE
  lda BOX
  sec
  sbc ITEM_VALUE
  sta OXL,x
  sty ITEM_VALUE
  lda BOX+1
  sbc ITEM_VALUE
  sta OXH,x
  ldy #0
  lda ITEM_OFFSET+1
  bpl ypositive
  dey
ypositive: sta ITEM_VALUE
  lda BOX+2
  sec
  sbc ITEM_VALUE
  sta OYL,x
  sty ITEM_VALUE
  lda BOX+3
  sbc ITEM_VALUE
  sta OYH,x
  rts
END-CODE
CODE ITEM_PROBE \ A = +/-1, X = axis, result A = contact
  sta ITEM_VALUE
  cmp #0
  bmi left
  lda BOX,x
  clc
  adc BOXSIZE,x
  jmp boundary
left: lda BOX,x
boundary: and #15
  bne none
  lda ITEM_VALUE
  jsr SWEEP_AXIS
  lda HIT
  bne done
  ldx AX
  lda DELTA
  bmi restore_left
  lda BOX,x
  bne low
  dec BOX+1,x
low: dec BOX,x
  jmp none
restore_left: inc BOX,x
  bne none
  inc BOX+1,x
none: lda #0
done: rts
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
CODE ITEM_MOTION \ X slot, return contact bits 1 ground, 2 top, 4 side
  stx ITEM_SLOT
  jsr ITEM_BOX
  lda OVXL,x
  sta ITEM_VX
  ldy OVXH,x
  sty ITEM_VX+1
  jsr ITEM_PIXELS
  ldx #0
  jsr SWEEP_AXIS
  ldx ITEM_SLOT
  lda OVYL,x
  sta ITEM_VY
  ldy OVYH,x
  sty ITEM_VY+1
  jsr ITEM_PIXELS
  ldx #2
  jsr SWEEP_AXIS
  jsr ITEM_SAVE_BOX
  lda #0
  sta ITEM_CONTACT
  lda #1
  ldx #2
  jsr ITEM_PROBE
  beq top
  inc ITEM_CONTACT
top: lda #$FF
  ldx #2
  jsr ITEM_PROBE
  beq left
  lda ITEM_CONTACT
  ora #2
  sta ITEM_CONTACT
left: lda #$FF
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
gravity: lda ITEM_CONTACT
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
  jsr ITEM_NEGATE_Y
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
  bpl speed
  sec
  lda #0
  sbc ITEM_VALUE
  sta ITEM_VALUE
  lda #0
  sbc ITEM_VX+1
speed: tay
  lda ITEM_VALUE
  cmp ITEM_STOP_SPEED
  tya
  sbc ITEM_STOP_SPEED+1
  bcs scale_x
  lda #0
  sta ITEM_VX
  sta ITEM_VX+1
  beq save
scale_x: ldx #6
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
: ITEM-STOP ( slot -- )
  0 OVER OVXL + C! 0 OVER OVXH + C!
  0 OVER OVYL + C! 0 OVER OVYH + C!
  0 OVER OXF + C! 0 SWAP OYF + C! ;
: ITEM-PICKUP ( slot holder -- ok )
  OVER ITEM-VALID? OVER 0= 0= AND OVER 100 U< AND IF
    OVER WAKE-OBJECT? IF
      OVER ITEM-STOP SWAP OHOLDER + C! -1 EXIT
    THEN
  THEN 2DROP 0 ;
: ITEM-LAUNCH ( slot vx vy -- ok )
  ITEM_VY ! ITEM_VX ! DUP ITEM-VALID? IF
    DUP WAKE-OBJECT? IF
      DUP ITEM-STOP
      0 OVER OHOLDER + C!
      ITEM_VX C@ OVER OVXL + C! ITEM_VX 1+ C@ OVER OVXH + C!
      ITEM_VY C@ OVER OVYL + C! ITEM_VY 1+ C@ OVER OVYH + C!
      OFL + DUP C@ 1 OR SWAP C! -1 EXIT
    THEN
  THEN DROP 0 ;
: ITEM-SETTLED? ( slot -- flag )
  DUP OVXL + C@ OVER OVXH + C@ OR
  OVER OVYL + C@ OR SWAP OVYH + C@ OR 0= ;
: ITEM-REST ( slot -- ok )
  DUP ITEM-VALID? IF
    DUP ITEM-HELD? 0= OVER ITEM-SETTLED? AND IF REST-PLACE EXIT THEN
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
