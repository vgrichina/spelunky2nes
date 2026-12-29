\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-rules.fth: altar, spikes, being crushed, the exit; reference/world.js. Its numbers are in game-hero.fth.
HEX HIDE
\ --- the altar: without support both halves vanish. Whoever destroys it in another way sets ALTARCOL to 0 ---
CODE ALTAR-CHANGE ( -- kind look col row 1 | 0 )
  lda ALTARCOL
  beq none
  lda ALTARFALL
  bne falls
  ldy ALTARROW
  iny
  sty GY
  lda ALTARCOL
  jsr CELLFLAGS
  and #1
  beq starts
  ldy GY
  lda ALTARCOL
  clc
  adc #1
  jsr CELLFLAGS
  and #1
  bne none
starts: inc DEFILED
  jsr UNREST
  lda #2
  sta ALTARFALL
falls: dec ALTARFALL
  lda ALTARROW
  sta GY
  lda ALTARCOL
  clc
  adc ALTARFALL
  sta GX
  ldy ALTARFALL
  bne more
  sty ALTARCOL
more: ldy GY
  jsr CAVE_LOOK
  jsr CELL_CHANGE
  lda #0               \ and nothing solid is left
  sta 8,x
  rts
none: dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  rts
END-CODE

\ --- spikes, walls and the way out ---
CODE SPIKES? ( -- f ) \ falls into spikes
  dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  lda H_DEAD
  bne no
  lda H_VY+1
  bmi no
  ora H_VY
  beq no
  lda H_STUN
  bne look
  lda H_FALL+1
  bne look
  lda H_FALL
  cmp #5
  bcc no
look: lda H_X          \ x-4 .. x+3, y-4 .. y+7
  sec
  sbc #4
  ldy H_X+1
  bcs a1
  dey
a1: jsr PIXEL_CELL
  sta GX
  lda H_X
  clc
  adc #3
  ldy H_X+1
  bcc a2
  iny
a2: jsr PIXEL_CELL
  sta GX+1
  lda H_Y
  sec
  sbc #4
  ldy H_Y+1
  bcs a3
  dey
a3: jsr PIXEL_CELL
  sta GY
  jsr row
  lda H_Y
  clc
  adc #7
  ldy H_Y+1
  bcc a4
  iny
a4: jsr PIXEL_CELL
  cmp GY
  beq no
  sta GY
row: lda GX
  ldy GY
  jsr CELLFLAGS
  and #16
  bne yes
  lda GX+1
  cmp GX
  beq no
  ldy GY
  jsr CELLFLAGS
  and #16
  beq no
yes: lda #1
  sta 0,x
no: rts
END-CODE
CODE IMPALED \ hurt(99) and he lies still
  lda #$FC             \ FX_HERO_RED in bank 124
  ldy #$9C
  jsr IG_FAR
  lda H_HP
  sec
  sbc #99
  sta H_HP
  lda H_HP+1
  sbc #0
  sta H_HP+1
  lda #0
  sta H_VX
  sta H_VX+1
  sta H_VY
  sta H_VY+1
  sta H_DEAD+1
  sta H_STUN+1
  sta H_STIMER+1
  sta H_INVINCIBLE+1
  lda #1
  sta H_DEAD
  sta H_STUN
  lda #100
  sta H_STIMER
  lda #30
  sta H_INVINCIBLE
  rts
END-CODE
CODE CRUSHED? ( -- f ) \ his middle is inside a wall or a push block
  dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  lda H_DEAD
  ora H_YF+1           \ levels 9-12: his middle is free, by the true heights; HL_WELL of hero-later.fth
  bne no
  lda H_Y
  ldy H_Y+1
  jsr PIXEL_CELL
  sta GY
  lda H_X
  ldy H_X+1
  jsr PIXEL_CELL
  ldy GY
  jsr CELLFLAGS
  and #1
  bne yes
  stx XSAVE
  lda H_BLOCKCOUNT
  asl a
  asl a
  tax
loop: dex
  dex
  dex
  dex
  bmi out
  lda H_X
  sec
  sbc H_BLOCKS,x
  cmp #16
  bcs loop
  lda H_X
  cmp H_BLOCKS,x
  lda H_X+1
  sbc H_BLOCKS+1,x
  bne loop
  lda H_Y
  sec
  sbc H_BLOCKS+2,x
  cmp #16
  bcs loop
  lda H_Y
  cmp H_BLOCKS+2,x
  lda H_Y+1
  sbc H_BLOCKS+3,x
  bne loop
  ldx XSAVE
yes: inc 0,x
  rts
out: ldx XSAVE
no: rts
END-CODE
CODE SQUASHED \ hurt(99), thrown up with speed 3
  jsr IMPALED
  lda #$FD
  sta H_VY+1
  rts
END-CODE
CODE AT_EXIT \ carry set when the hero is on an exit, GX is its centre and X is clobbered
  jmp entry
axis: sta GX,x        \ A is the cell coordinate, X selects the axis
  lda #0
  sta GX+1,x
  .rep 4
  asl GX,x
  rol GX+1,x
  .end
  lda GX,x
  ora #8
  sta GX,x
  clc                  \ 0 <= hero + 8 - middle < 16
  lda H_X,x
  adc #8
  sta TEMP
  lda H_X+1,x
  adc #0
  sta GTMP
  lda TEMP
  sec
  sbc GX,x
  sta TEMP
  lda GTMP
  sbc GX+1,x
  bne no
  lda #15
  cmp TEMP
  rts
no: clc
  rts
entry: lda HLEVEL
  bne main
  ldx #0
  lda #PRACTICE_BACK_COL
  jsr axis
  bcc main
  ldx #2
  lda #PRACTICE_BACK_ROW
  jmp axis
main: lda #$C3         \ the gold door or that of the black market: GB_LEAVES of game-beasts.fth
  ldy #$DE
  jsr IG_FAR
  bcs yes
  ldx #0
  lda HEND
  jsr axis
  bcc yes
  ldx #2
  lda HEND+1
  jmp axis
yes: rts
END-CODE
CODE LEAVES? ( -- f ) \ UP while he stands in front of the exit; he then is in its middle
  dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  lda H_DEAD
  ora H_STUN
  ora H_WHIPPING
  bne no
  lda IN
  and #8
  beq no
  jsr H_IS_GROUND
  bcs no
  stx XSAVE
  jsr AT_EXIT
  bcc no2
  ldx #3
l: lda GX,x
  sta H_X,x
  dex
  bpl l
  ldx XSAVE
  inc 0,x
  lda #0
  sta ANIMAT
  sta ANIMAT+1
  lda #1
  sta MODE
  lda #32              \ 16 pictures, half a picture a step
  sta MODETIME
  rts
no2: ldx XSAVE
no: lda #0
  sta IDOLOUT
  rts
END-CODE
DECIMAL
