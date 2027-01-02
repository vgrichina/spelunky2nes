\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ He comes to himself with the ankh: bank 124, for bank 67 is full and this is seldom. RV_*: compiler/area-beasts.js
HEX
67FD CONSTANT EXIT2_C   \ as in game-beasts.fth
67FE CONSTANT EXIT2_R
67FF CONSTANT EXIT2_V
7F6D CONSTANT GB_AT
7F6E CONSTANT GB_DX
7F6B CONSTANT AHIDDEN
CODE GB_REVIVE \ he has died, end of the step: carry clear if he has no ankh. oPlayer1.gml 2122-2170. X stays
  lda H_GEAR_HI
  and #16
  bne ankh
  clc
  rts
ankh: stx GB_DX
  lda AREA_NUMBER
  cmp #2
  bne entrance
  lda #0               \ the moai: what is inside it is one column, RV_MOAI, ice and the way out
  sta EXIT2_R
row: lda #0
  ldy EXIT2_R
  jsr CELL_PTR
  bcc entrance
  ldy #0
cell: lda (PTR),y
  cmp #RV_MOAI
  beq moai
  iny
  cpy COLS
  bcc cell
  inc EXIT2_R
  bne row
moai: sty EXIT2_C
  lda #2               \ from below: what tells the moai goes last. If the queue of changed cells is full he waits a step
  sta GB_AT
open: ldx GB_DX
  ldy #7
  lda #0
z: dex
  sta 0,x
  dey
  bpl z
  ldy GB_AT
  lda kinds,y
  sta 6,x
  lda looks,y
  sta 4,x
  lda EXIT2_C
  sta 2,x
  tya
  clc
  adc EXIT2_R
  sta 0,x
  jsr CHANGE_CELL
  lda 0,x
  bne done
  ldx GB_DX
  sec
  rts
done: dec GB_AT
  bpl open
  lda EXIT2_C
  ldy EXIT2_R
  iny
  iny
  sty EXIT2_R
  dey
  dey
  ldx #4               \ made in this run, as before: the way out leads on like the other
  stx EXIT2_V
  bne place
entrance: lda HSTART
  ldy HSTART+1
  ldx HLEVEL
  cpx #16
  bne place
  lda #1
  ldy #34
place: ldx #0
  jsr middle
  tya
  ldx #2
  jsr middle
  .fast RESTORE-LIFE gameb-revive.fth ldy BALLS
  beq free
  lda H_X
  sta OXL-$80,y
  lda H_X+1
  sta OXH-$80,y
  lda H_Y
  sta OYL-$80,y
  lda H_Y+1
  sta OYH-$80,y
free: ldx GB_DX
  dex
  dex
  lda #38              \ teleport
  sta 0,x
  lda #0
  sta 1,x
  jsr EFFECT
  sec
  rts
middle: sta $5205      \ X = 0 or 2: the middle of cell A
  lda #16
  sta $5206
  lda $5205
  ora #8
  sta H_X,x
  lda $5206
  sta H_X+1,x
  rts
kinds: .byte 0 RV_THIN RV_EXIT
looks: .byte RV_SHIP RV_ICE RV_EXIT_ICE
END-CODE
DECIMAL
