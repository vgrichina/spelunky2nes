\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ He comes to himself with the ankh: bank 124, for bank 67 is full and this is seldom. RV_*: compiler/area-beasts.js
HEX
67FD CONSTANT EXIT2_C   \ as in game-beasts.fth
67FE CONSTANT EXIT2_R
67FF CONSTANT EXIT2_V
7F6D CONSTANT GB_AT
7F6E CONSTANT GB_DX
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
  lda H_HP             \ what takes 99 at once stuns nobody in the original; here it does, as the dead lie still
  beq keeps
  cmp #$F7
  bcs keeps
  lda #0
  sta H_STUN
  sta H_STIMER
keeps: lda #0
  ldx #1
v: sta H_VX,x
  sta H_VY,x
  sta H_DEAD,x
  sta H_FALL,x
  sta H_HP,x
  sta H_INVINCIBLE,x
  dex
  bpl v
  sta H_WIN_SAFE
  sta $7F6B            \ AHIDDEN: out of the man trap
  lda #4
  sta H_HP
  lda #60
  sta H_INVINCIBLE
  sta BLINK
  lda #1
  sta H_DIRTY
  sta H_NEAR_DIRTY
  sta H_COL_DIRTY
  sta MDIRTY
  sta IG_DIRTY         \ and the things: the Hedjet lay in the wall of the moai
  lda H_GEAR_HI
  and #$EF
  sta H_GEAR_HI
  lda #RV_SAY_ANKH
  sta IG_SAY
  ldy BALLS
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
