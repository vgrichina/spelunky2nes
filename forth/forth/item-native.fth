\ Bank 20 native item scans.
HEX
CODE IG-NEXT-REST ( -- slot|-1 ) \ not in the step in which it came to rest: lava looks at it first, GB_LAVAS of game-beasts.fth
  stx IG_TMP
  ldy IG_REST_TODO
  dey
  beq later
  ldy #0
loop: cpy IG_COUNT
  bcs none
  ldx IG_ORDER,y
  lda OSTATUS,x
  and #$91
  cmp #$11
  beq found
  iny
  bne loop
later: inc IG_REST_TODO
  bne wait
none: lda #0
  sta IG_REST_TODO
wait: lda #$FF
  tay
  bne result
found: lda OSTATUS,x
  and #$EF
  sta OSTATUS,x
  txa
  ldy #0
result: ldx IG_TMP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE IG-CLEAR-BLAST-HITS
  stx IG_TMP
  lda IG_BLAST_BIT
  eor #$FF
  sta IG_R
  ldy #0
loop: cpy IG_COUNT
  bcs done
  ldx IG_ORDER,y
  lda OSTATUS,x
  and #$88
  bne next
  lda OHP,x
  and IG_R
  sta OHP,x
next: iny
  bne loop
done:
  ldx IG_TMP
  rts
END-CODE
\ Build the short row order. IG_ROW is the centre row, clamped to bounds.
CODE IG_TERRAIN_ROWS
  stx IG_TMP
  lda IG_X1
  sec
  sbc IG_X0
  clc
  adc #1
  sta IG_SPEED
  lda IG_Y1
  sec
  sbc IG_Y0
  clc
  adc #1
  sta IG_SPEED+1
  sta $5205
  lda IG_SPEED
  sta $5206
  ldx IG_SLOT
  lda $5205
  sta OTIMERH,x
  lda IG_ROW
  sta IG_X
  ldy #1
  sty IG_R
loop: cpy IG_SPEED+1
  bcs done
  lda IG_ROW
  sec
  sbc IG_R
  bcc lower
  cmp IG_Y0
  bcc lower
  sta IG_X,y
  iny
lower: cpy IG_SPEED+1
  bcs done
  lda IG_ROW
  clc
  adc IG_R
  cmp IG_Y1
  bcc store
  bne next
store: sta IG_X,y
  iny
next: inc IG_R
  jmp loop
done: lda #4
  sta IG_TERRAIN_LEFT
  ldx IG_TMP
  rts
END-CODE
\ Return whether this explosion has remaining visible terrain work.
CODE IG-TERRAIN-BOUNDS ( -- flag )
  stx IG_TMP
  ldx IG_SLOT
  lda OTIMERH,x
  beq visible
  cmp OTIMERL,x
  beq no
visible: jsr OBJECT_VISIBLE
  beq no
  lda OXL,x
  sec
  sbc #24
  pha
  lda OXH,x
  sbc #0
  tay
  pla
  jsr PIXEL_CELL
  cmp #$FF
  bne left
  lda #0
left: sta IG_X0
  lda OXL,x
  clc
  adc #23
  pha
  lda OXH,x
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  cmp COLS
  bcc right
  lda COLS
  sec
  sbc #1
right: sta IG_X1
  cmp IG_X0
  bcc no
  lda OYL,x
  sec
  sbc #22
  pha
  lda OYH,x
  sbc #0
  tay
  pla
  jsr PIXEL_CELL
  cmp #$FF
  bne top
  lda #0
top: sta IG_Y0
  lda OYL,x
  clc
  adc #21
  pha
  lda OYH,x
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  cmp ROWS
  bcc bottom
  lda ROWS
  sec
  sbc #1
bottom: sta IG_Y1
  cmp IG_Y0
  bcc no
  lda OYL,x
  ldy OYH,x
  jsr PIXEL_CELL
  cmp IG_Y0
  bcs centremax
  lda IG_Y0
centremax: cmp IG_Y1
  bcc centre
  lda IG_Y1
centre: sta IG_ROW
  ldx IG_TMP
  jsr IG_TERRAIN_ROWS
  lda #$FF
  bne result
no: ldx IG_TMP
  lda #0
result: dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE
\ All H8a boxes extend at most 12 pixels from their origin. Expand the
\ query once, then reject distant origins before building an exact box.
CODE IG-COARSE-BOX
  stx IG_TMP
  ldx #0
loop: lda BOX2,x
  sec
  sbc #12
  sta IG_X0,x
  lda BOX2+1,x
  sbc #0
  bpl low
  lda #0
  sta IG_X0,x
low: sta IG_X0+1,x
  lda SIZE2,x
  clc
  adc #12
  adc BOX2,x
  sta IG_Y0,x
  lda BOX2+1,x
  adc #0
  sta IG_Y0+1,x
  inx
  inx
  cpx #4
  bcc loop
  ldx IG_TMP
  rts
END-CODE
CODE IG-NEXT-WHIP ( -- slot|-1 )
  stx IG_TMP
loop: ldy IG_J
  cpy IG_COUNT
  bcs none
  inc IG_J
  ldx IG_ORDER,y
  lda OTYPE,x
  beq loop
  cmp #IT_EXPLOSION
  beq loop
  lda OSTATUS,x
  and #$C8
  bne loop
  jsr IG_BOX_CANDIDATE
  cmp #0
  beq loop
  lda OSTATUS,x
  ora #$40
  sta OSTATUS,x
  txa
  ldy #0
  beq result
none: lda #$FF
  tay
result: ldx IG_TMP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE IG-PICK-BOUNDS \ exclusive upper edges of the pickup rectangle
  lda H_X
  sec
  sbc #12
  sta IG_X0
  lda H_X+1
  sbc #0
  bcs xmin
  lda #0
  sta IG_X0
xmin: sta IG_X0+1
  lda H_Y
  sec
  sbc #10
  sta IG_X1
  lda H_Y+1
  sbc #0
  bcs ymin
  lda #0
  sta IG_X1
ymin: sta IG_X1+1
  lda H_X
  clc
  adc #13
  sta IG_Y0
  lda H_X+1
  adc #0
  sta IG_Y0+1
  lda H_Y
  clc
  adc #11
  sta IG_Y1
  lda H_Y+1
  adc #0
  sta IG_Y1+1
  rts
END-CODE
CODE IG-NEXT-PICK ( -- slot|-1 )
  stx IG_TMP
loop: ldy IG_J
  cpy IG_COUNT
  bcs none
  inc IG_J
  ldx IG_ORDER,y
  lda OSTATUS,x
  and #$88
  bne loop
  lda OHOLDER,x
  bne loop
  lda OXH,x
  cmp IG_X0+1
  bcc loop
  bne xupper
  lda OXL,x
  cmp IG_X0
  bcc loop
xupper: lda OXH,x
  cmp IG_Y0+1
  bcc ylower
  bne loop
  lda OXL,x
  cmp IG_Y0
  bcs loop
ylower: lda OYH,x
  cmp IG_X1+1
  bcc loop
  bne yupper
  lda OYL,x
  cmp IG_X1
  bcc loop
yupper: lda OYH,x
  cmp IG_Y1+1
  bcc classify
  bne loop
  lda OYL,x
  cmp IG_Y1
  bcs loop
classify:
  lda OTYPE,x
  cmp #IT_ROCK
  beq near
  cmp #IT_JAR
  beq near
  cmp #IT_SKULL
  beq near
  cmp #IT_BOMB
  beq near
  cmp #IT_ARROW
  bne other
  lda OFRAME,x
  bne loop
  beq near
other:
  cmp #IT_CRATE
  beq near
  cmp #IT_CHEST
  beq near
  cmp #IT_GOLDIDOL
  beq near
  cmp #IT_MATTOCKHEAD    \ and the kapala
  bcs near
  cmp #IT_DICE
  bcc loop
  cmp #IT_PARAPICKUP+1
  bcs loop
  jsr IG_SUPPLY_REG
  bcc near
  lda OANIM,x            \ supplies only while they have a price
  beq loop
  cmp #3
  beq loop
near:
  txa
  ldy #0
  beq result
none: lda #$FF
  tay
result: ldx IG_TMP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE IG-FIND-OPEN ( -- slot|-1 )
  \ oPlayer1.gml:832,883,922. Test the hero's point against the sprite masks.
  stx IG_TMP
  lda #0
  sta IG_J
  lda #3
  sta IG_BEST
  lda #$FF
  sta IG_BEST+1
loop: ldy IG_J
  cpy IG_COUNT
  bcs done
  inc IG_J
  ldx IG_ORDER,y
  lda OSTATUS,x
  bmi loop
  ldy #0
  lda OTYPE,x
  cmp #IT_CHEST
  bne other
  lda OFRAME,x
  bne loop
  beq near
other: iny
  cmp #IT_CRATE
  bne loop
near: cpy IG_BEST
  bcs loop
  lda H_X
  sec
  sbc OXL,x
  sta IG_R
  lda H_X+1
  sbc OXH,x
  pha
  lda IG_R
  clc
  adc left,y
  sta IG_R
  pla
  adc #0
  bne loop
  lda IG_R
  cmp width,y
  bcs loop
  lda H_Y
  sec
  sbc OYL,x
  sta IG_R
  lda H_Y+1
  sbc OYH,x
  pha
  lda IG_R
  clc
  adc top,y
  sta IG_R
  pla
  adc #0
  bne loop
  lda IG_R
  cmp height,y
  bcs loop
  stx IG_BEST+1
  sty IG_BEST
  bne loop             \ a chest takes priority over either kind of crate
done: lda IG_BEST+1
  ldy #0
  cmp #$FF
  bne result
  tay
result: ldx IG_TMP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
left: .byte 6 5 7
width: .byte 12 12 14
top: .byte 0 2 6
height: .byte 8 10 14
END-CODE
\ Slots run short (IG_REMOVED bit 7, game-wake.fth). A gem or a thing that is still buried in a wall far away has not changed since it was
\ made: it gives its slot back, and wakes anew like all that the picture has not been near: when he comes, or a blast.
VARIABLE GB_BLASTS     \ how many explosions there are, and their cells
VARIABLE GB_LEFT       \ the first column and row where things wake
VARIABLE GB_TOP
8 BUFFER GB_COL
8 BUFFER GB_ROW
CODE IG_GIVE_BACK
  lda #0
  sta IG_REMOVED
  sta GB_BLASTS
  lda BL_ON              \ the boulder may open any wall
  beq calm
  rts
calm: tay
find: cpy IG_COUNT
  bcs found
  ldx IG_ORDER,y
  lda OTYPE,x
  cmp #IT_EXPLOSION
  bne f1
  jsr cells
  ldx GB_BLASTS
  cpx #8
  bcs out
  sta GB_ROW,x
  lda IG_R+1
  sta GB_COL,x
  inc GB_BLASTS
f1: iny
  bne find
found: lda LOGICX        \ as in WAKE_THINGS, whose own window may be that of a blast just now
  ldy LOGICX+1
  jsr PIXEL_CELL
  sec
  sbc #3
  sta GB_LEFT
  lda LOGICY
  ldy LOGICY+1
  jsr PIXEL_CELL
  sec
  sbc #3
  sta GB_TOP
  ldy #0
loop: cpy IG_COUNT
  bcs out
  ldx IG_ORDER,y
  lda OFL,x
  and #$26             \ buried, no creature, no part of the background
  cmp #$20
  bne next
  lda OSTATUS,x        \ at rest, and nothing has changed beside it
  and #$83
  cmp #1
  bne next
  lda OEXTRA,x
  ora OVXL,x           \ a blast has pushed it, but its wall still stands
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  bne next
  lda OSOURCE,x
  cmp #160
  bcs next
  jsr cells
  sec
  sbc GB_TOP           \ out of the window, or it would come again at once
  cmp #20
  bcs far
  lda IG_R+1
  sec
  sbc GB_LEFT
  cmp #25
  bcc next
far: ldx GB_BLASTS
near: dex
  bmi gives
  lda IG_R             \ and more than 3 cells from what may open its wall just now
  sec
  sbc GB_ROW,x
  clc
  adc #3
  cmp #7
  bcs near
  lda IG_R+1
  sec
  sbc GB_COL,x
  clc
  adc #3
  cmp #7
  bcs near
  bcc next
gives: ldx IG_ORDER,y
  lda OSTATUS,x
  ora #$80
  sta OSTATUS,x
  lda OSOURCE,x
  tax
  lda #0
  sta CREATED,x
next: iny
  bne loop
out: rts
cells: lda OXL,x        \ X = slot. IG_R+1 = column, A and IG_R = row
  sta IG_R
  lda OXH,x
  .rep 4
  asl IG_R
  rol a
  .end
  sta IG_R+1
  lda OYL,x
  sta IG_R
  lda OYH,x
  .rep 4
  asl IG_R
  rol a
  .end
  sta IG_R
  rts
END-CODE
\ Compact the creation order in place and return each slot to free.
CODE IG-NEXT-REMOVED ( -- slot|-1 )
  stx IG_TMP
  lda IG_REMOVED
  bpl loop
  jsr IG_GIVE_BACK
loop: ldy IG_I
  cpy IG_COUNT
  bcs done
  inc IG_I
  ldx IG_ORDER,y
  lda OTYPE,x
  beq loop
  lda OSTATUS,x
  bmi removed
  lda OFL,x              \ a shopkeeper took his shotgun up and dropped it in the same step: the new one is in its slot,
  and #16                \ not adopted yet. It leaves this place, and IG_ADOPT puts it last
  bne keep
  lda OTYPE,x
  cmp #IT_SHOTGUN
  beq loop
keep: txa
  ldy IG_J
  sta IG_ORDER,y
  inc IG_J
  jmp loop
removed: txa
  ldy #0
  beq result
done: lda IG_J
  sta IG_COUNT
  lda #$FF
  tay
result: ldx IG_TMP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
\ Geometry for background rope overlays. Bit 0/1 is body in the upper/lower
\ 8-pixel half-cell, bit 2/3 is the cap. Off-grid ropes yield no mask.
CODE IG_ROPE_HALF
  lda IG_SPEED+1
  bne absent
  lda IG_SPEED
  cmp IG_VY
  bcc covered
  bne absent
covered: cmp #0
  beq cap
  lda #1
  rts
cap: lda #4
  rts
absent: lda #0
  rts
END-CODE
CODE IG_ROPE_CELL ( col row -- mask )
  stx IG_TMP
  lda #0
  sta IG_R
  sta IG_X+1
  sta IG_Y+1
  sta IG_J
  lda H_ROPECOUNT
  beq done
  lda 2,x
  .rep 4
  asl a
  rol IG_X+1
  .end
  ora #8
  sta IG_X
  lda 0,x
  .rep 4
  asl a
  rol IG_Y+1
  .end
  ora #4
  sta IG_Y
loop: ldy IG_J
  cpy IG_COUNT
  bcs done
  inc IG_J
  ldx IG_ORDER,y
  lda OTYPE,x
  cmp #IT_ROPEEND
  beq rope
  cmp #IT_ROPE
  bne loop
rope: lda OSTATUS,x
  bmi loop
  lda OXL,x
  cmp IG_X
  bne loop
  lda OXH,x
  cmp IG_X+1
  bne loop
  lda OYL,x
  and #7
  cmp #4
  bne loop
  lda OFRAME,x
  asl a
  asl a
  asl a
  sta IG_VY
  lda OYL,x
  sec
  sbc IG_VY
  sta IG_VX
  lda OYH,x
  sbc #0
  sta IG_VX+1
  lda IG_Y
  sec
  sbc IG_VX
  sta IG_SPEED
  lda IG_Y+1
  sbc IG_VX+1
  sta IG_SPEED+1
  jsr IG_ROPE_HALF
  ora IG_R
  sta IG_R
  lda IG_SPEED
  clc
  adc #8
  sta IG_SPEED
  bcc lower
  inc IG_SPEED+1
lower: jsr IG_ROPE_HALF
  asl a
  ora IG_R
  sta IG_R
  jmp loop
done: ldx IG_TMP
  inx
  inx
  lda IG_R
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
DECIMAL
DECIMAL
: IG-WEAPON? ( type -- f ) \ web cannon, shotgun, pistol, machete, bow, mattock, teleporter, sceptre
  DUP IT_WEBCANNON < 0= OVER IT_ROPEPILE < AND OVER IT_MATTOCK = OR OVER 253 = OR SWAP IT_TELEPORTER = OR ;
: IG-CREATURE? ( slot -- f ) OFL + C@ 2 AND ;
