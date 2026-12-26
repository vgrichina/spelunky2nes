\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Hero state, separate from the entity pool. 7AD0..7D0D application workspace.
\ State cells match reference/gml-hero.js; signed 8.8 velocities.
\ The hero of levels 5-16 is made of this file too, by compiler/hero-later.js: it takes what stands behind `\ L+`, and leaves
\ out the lines that end with `\ L-` and those from `\ L-[` to `\ L-]`. To the mines all that is a comment.
HEX
7AD0 CONSTANT H_X
7AD2 CONSTANT H_Y
7AD4 CONSTANT H_VX
7AD6 CONSTANT H_VY
7AD8 CONSTANT H_AX
7ADA CONSTANT H_AY
7ADC CONSTANT H_STATE
7ADE CONSTANT H_PREVSTATE
7AE0 CONSTANT H_FACE
7AE2 CONSTANT H_HALF
7AE4 CONSTANT H_TOP
7AE6 CONSTANT H_LIMIT
7AE8 CONSTANT H_GRAV
7AEA CONSTANT H_JTIME
7AEC CONSTANT H_RELEASED
7AEE CONSTANT H_LADDER
7AF0 CONSTANT H_HANG
7AF2 CONSTANT H_RUNHELD
7AF4 CONSTANT H_LEFTHELD
7AF6 CONSTANT H_RIGHTHELD
7AF8 CONSTANT H_PAD
7AFA CONSTANT H_TIME
05F2 CONSTANT FX_DUST    \ set when a fall damages the hero, cleared by the game's effect step
7AFC CONSTANT H_HP
7AFE CONSTANT H_STIMER
7B00 CONSTANT H_STUN
7B02 CONSTANT H_DEAD
7B04 CONSTANT H_BOUNCED
7B06 CONSTANT H_FALL
7B08 CONSTANT H_WALLHURT
7B0A CONSTANT H_PUSH
7B0C CONSTANT H_DUCKFRAMES
7B0E CONSTANT H_WHIPPING
7B10 CONSTANT H_CANTJUMP
7B12 CONSTANT H_INVINCIBLE
7B14 CONSTANT H_WHIPTIMER
7B16 CONSTANT H_INPUT
7B18 CONSTANT H_PRESSED    \ one byte
7B19 CONSTANT H_LYING      \ stunned without speed to the side at the end of the last step
7B1A CONSTANT H_RELEASE
7B1B CONSTANT H_ARROWS    \ not 0: an arrow is in a wall of this level, set by the items
7B1C CONSTANT H_JUMP
7B1E CONSTANT H_JP
7B20 CONSTANT H_RUN
7B22 CONSTANT H_PREVX
7B24 CONSTANT H_PREVY
7B26 CONSTANT H_COL
7B28 CONSTANT H_XF
7B2A CONSTANT H_YF
7B2C CONSTANT H_DIR
7B2E CONSTANT H_DY
7B30 CONSTANT H_REMAIN
7B32 CONSTANT H_FREE
7B34 CONSTANT H_BLK
7B36 CONSTANT H_TEST_MASK
7B37 CONSTANT H_MODE
7B38 CONSTANT H_GAP
7B39 CONSTANT H_HIT
7B3A CONSTANT H_HITX
7B3C CONSTANT H_HITY
7B3E CONSTANT H_HITBLOCK
7B3F CONSTANT H_IGNORE
7B40 CONSTANT H_C0
7B41 CONSTANT H_C1
7B42 CONSTANT H_R0
7B43 CONSTANT H_R1
7B44 CONSTANT H_C
7B45 CONSTANT H_R
7B46 CONSTANT H_BX
7B48 CONSTANT H_BY
7B4A CONSTANT H_BID
7B4B CONSTANT H_MULCOEF
7B4C CONSTANT H_MULL
7B4D CONSTANT H_MULH
7B4E CONSTANT H_MULSIGN
7B4F CONSTANT H_MULQ
7B51 CONSTANT H_MULR
7B52 CONSTANT H_EDGE
7B54 CONSTANT H_BEST
7B56 CONSTANT H_TILE
7B57 CONSTANT H_I
7B58 CONSTANT H_BH
7B59 CONSTANT H_N
7B5B CONSTANT H_STEPDIR
7B5D CONSTANT H_POINTLADDER
7B5F CONSTANT H_WCOL
7B60 CONSTANT H_WROW
7B61 CONSTANT H_NEARCOUNT
7B62 CONSTANT H_NEAR
7B6E CONSTANT H_BODYX
7B70 CONSTANT H_BODYY
7B72 CONSTANT H_BODYW
7B73 CONSTANT H_BODYH
7B74 CONSTANT H_WIN_COL
7B75 CONSTANT H_WIN_ROW
7B76 CONSTANT H_DIRTY
7B77 CONSTANT H_WINDOW
7B87 CONSTANT H_PHASES     \ 10, and at 7B91 a 0 for the periods without an odd divisor
7BA6 CONSTANT H_BLOCKCOUNT
7BA7 CONSTANT H_WEBCOUNT
7BA8 CONSTANT H_WEBREC
7C08 CONSTANT H_BLOCKS
7D08 CONSTANT H_CONTACT
7D09 CONSTANT H_SECOND
7D0A CONSTANT H_HEROFREE
7D0B CONSTANT H_WIN_OR
7D0C CONSTANT H_WIN_SAFE
7D0D CONSTANT H_ROPECOUNT \ deployed ropes, updated by item gameplay
ED CONSTANT H_ROPETYPE    \ fully deployed rope
EB CONSTANT H_ROPEEXTEND  \ rope still extending
EE CONSTANT H_ARROWTYPE
7B92 CONSTANT H_NEAR_X
7B94 CONSTANT H_NEAR_Y
7B96 CONSTANT H_NEAR_DIRTY
7B97 CONSTANT H_DEFER
7B98 CONSTANT H_COL_X
7B9A CONSTANT H_COL_Y
7B9C CONSTANT H_COL_HALF
7B9D CONSTANT H_COL_TOP
7B9E CONSTANT H_COL_UP
7B9F CONSTANT H_COL_DIRTY
7BA0 CONSTANT H_GEAR_LO
7BA1 CONSTANT H_GEAR_HI
7BA2 CONSTANT H_FLIGHT
7BA3 CONSTANT H_FUEL
7BA4 CONSTANT H_ATTACHED_COUNT \ live sticky bombs attached to creatures
7BA5 CONSTANT H_GEAR_TMP \ scratch for the creature detach hook
01 CONSTANT HG_SPRING
02 CONSTANT HG_GLOVES
04 CONSTANT HG_SPIKES
08 CONSTANT HG_CAPE
10 CONSTANT HG_JET
20 CONSTANT HG_PARA
40 CONSTANT HG_MITT
80 CONSTANT HG_PASTE
01 CONSTANT HG_COMPASS
02 CONSTANT HG_SPECTACLES
01 CONSTANT HF_CAPE_OPEN
02 CONSTANT HF_PARA_OPEN
04 CONSTANT HF_ARMED
F9 CONSTANT H_PTR
FB CONSTANT H_PTR2
DECIMAL
10 CONSTANT H_STAND
11 CONSTANT H_WALK
12 CONSTANT H_DUCK
13 CONSTANT H_LOOK
14 CONSTANT H_CLIMB
15 CONSTANT H_JUMPING
16 CONSTANT H_FALLING
23 CONSTANT H_HANGING
24 CONSTANT H_FLIP
1 CONSTANT H_LEFTCOL
2 CONSTANT H_RIGHTCOL
4 CONSTANT H_TOPCOL
8 CONSTANT H_BOTTOMCOL
16 CONSTANT H_PLATFORM
32 CONSTANT H_PLATFORMBOTTOM
64 CONSTANT H_LADDERCOL
128 CONSTANT H_LEFTBLOCK
256 CONSTANT H_RIGHTBLOCK
0 CONSTANT HF02
1 CONSTANT HF03
2 CONSTANT HF05
3 CONSTANT HF06
4 CONSTANT HF08
5 CONSTANT HF098
6 CONSTANT HF1
7 CONSTANT HF2

CODE H_ABS ( n -- abs )
  lda 1,x
  bpl done
  sec
  lda #0
  sbc 0,x
  sta 0,x
  lda #0
  sbc 1,x
  sta 1,x
done: rts
END-CODE
: H_ZERO? H_ABS 26 < ;
: H_CLAMP ( v limit -- v ) DUP >R MIN R> NEGATE MAX ;
: H_GROUND? H_STATE @ H_STAND - 4 U< ;
: H_AIR? H_STATE @ H_JUMPING - 2 U< ;
: H_LEFT? H_INPUT @ 2 AND 0= 0= ;
: H_RIGHT? H_INPUT @ 1 AND 0= 0= ;
: H_UP? H_INPUT @ 8 AND 0= 0= ;
: H_DOWN? H_INPUT @ 4 AND 0= 0= ;
: H_C? H_COL @ AND 0= 0= ;
: H_DEC ( addr -- ) DUP @ IF -1 SWAP +! ELSE DROP THEN ;
: H_HELD ( flag addr -- ) SWAP IF 1 SWAP +! ELSE 0 SWAP ! THEN ;
: H_FACELEFT? H_FACE @ 0< ;
: H_STOP 0 H_VX ! 0 H_VY ! 0 H_AX ! 0 H_AY ! ;
: H_GRAVITY
  H_JTIME @ H_GRAV_LO + C@ H_JTIME @ H_GRAV_HI + C@ 256 * + H_GRAV ! ;

\ Byte split table: quotient and remainder for low and high contributions.
\ Exact rounding of a*n/d, then restore the original sign.
CODE H_MUL_CORE \ A,Y signed value; coefficient H_MULCOEF; result A,Y.
  sta H_MULL
  sty H_MULH
  ora H_MULH
  bne nonzero
  ldy #0
  rts
nonzero:
  lda H_MULCOEF
  cmp #6
  bcc fractional
  beq identity
  asl H_MULL
  rol H_MULH
identity: lda H_MULL
  ldy H_MULH
  rts
fractional:
  lda H_MULH
  sta H_MULSIGN
  bpl positive
  lda #0
  sec
  sbc H_MULL
  sta H_MULL
  lda #0
  sbc H_MULH
  sta H_MULH
positive:
  lda H_MULCOEF
  cmp #2
  bne table
  lda H_MULL
  sta H_MULQ
  lda H_MULH
  lsr a
  sta H_MULQ+1
  ror H_MULQ
  bcc sign
  inc H_MULQ
  bne sign
  inc H_MULQ+1
  jmp sign
table:
  tay
  lda H_COEF_LO,y
  sta H_PTR
  lda H_COEF_HI,y
  sta H_PTR+1
  lda H_MULL
  and #15
  tay
  lda (H_PTR),y
  sta H_MULQ
  tya
  ora #16
  tay
  lda (H_PTR),y
  sta H_MULR
  lda H_MULL
  lsr a
  lsr a
  lsr a
  lsr a
  ora #32
  tay
  lda (H_PTR),y
  clc
  adc H_MULQ
  sta H_MULQ
  tya
  ora #16
  tay
  lda (H_PTR),y
  clc
  adc H_MULR
  ldy H_MULCOEF
  cmp H_DENOM,y
  bcc low_remainder
  sbc H_DENOM,y
  inc H_MULQ
low_remainder: sta H_MULR
  lda H_MULH
  clc
  adc #97
  tay
  lda (H_PTR),y
  sta H_MULQ+1
  tya
  sec
  sbc #33
  tay
  lda (H_PTR),y
  clc
  adc H_MULQ
  sta H_MULQ
  bcc high_remainder
  inc H_MULQ+1
high_remainder:
  tya
  clc
  adc #66
  tay
  lda (H_PTR),y
  clc
  adc H_MULR
  ldy H_MULCOEF
  cmp H_DENOM,y
  bcc round
  sbc H_DENOM,y
  inc H_MULQ
  bne round
  inc H_MULQ+1
round:
  cmp H_ROUND,y
  bcc sign
  inc H_MULQ
  bne sign
  inc H_MULQ+1
sign:
  lda H_MULSIGN
  bpl pos
  lda #0
  sec
  sbc H_MULQ
  pha
  lda #0
  sbc H_MULQ+1
  tay
  pla
  rts
pos: lda H_MULQ
  ldy H_MULQ+1
  rts
END-CODE
CODE H_MUL ( n coefficient -- n )
  lda 0,x
  sta H_MULCOEF
  lda 2,x
  ldy 3,x
  jsr H_MUL_CORE
  inx
  inx
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE H_CLOCK
  inc H_TIME
  bne start
  inc H_TIME+1
start: ldy #H_PERIOD_COUNT-1
loop: lda H_PHASES,y
  clc
  adc #1
  cmp H_PERIOD,y
  bne save
  lda #0
save: sta H_PHASES,y
  dey
  bpl loop
  rts
END-CODE
CODE H_PIXELS ( velocity -- signed pixels )
  lda 1,x
  sta H_MULSIGN
  bpl positive
  sec
  lda #0
  sbc 0,x
  sta 0,x
  lda #0
  sbc 1,x
  sta 1,x
positive:
  ldy 0,x
  beq whole
  lda H_PERIOD_INDEX,y
  tay
  lda H_TIME
  and H_PERIOD_MASK,y
  bne whole
  lda H_PERIOD_ODD1,y
  tay
  lda H_PHASES,y
  bne whole
  ldy 0,x
  lda H_PERIOD_INDEX,y
  tay
  lda H_PERIOD_ODD2,y
  tay
  lda H_PHASES,y
  bne whole
  inc 1,x
whole:
  lda 1,x
  ldy H_MULSIGN
  bpl pos
  eor #$FF
  clc
  adc #1
pos: sta 0,x
  ldy #0
  cmp #0
  bpl done
  dey
done: sty 1,x
  rts
END-CODE
CODE H_TILEXY \ A=column, Y=row; raw KIND and flags; cache matches SOLID_AT.
  \ L+ cpy ROWS
  \ L+ bcs below
  cmp COLS
  bcs outside
  cpy ROWS
  bcs outside
  sta TEMP
  cpy KINDROW
  beq read
  sty KINDROW
  sty $5205
  lda COLS
  sta $5206
  lda $5205
  sta KINDPTR
  lda $5206
  clc
  adc #$60
  sta KINDPTR+1
read: ldy TEMP
  lda (KINDPTR),y
  sta H_TILE
  tay
  lda $C540,y
  rts
outside: lda #$FF
  sta H_TILE
  lda #1
  rts
\ L+ below: cpy #240
  \ L+ bcs outside
  \ L+ lda HL_OPEN
  \ L+ beq outside
  \ L+ lda #0
  \ L+ sta H_TILE
  \ L+ rts
END-CODE
CODE HERO-DIRTY \ Call after CHANGE-CELL or a moving solid changes the grid.
  lda #1
  sta H_DIRTY
  sta H_NEAR_DIRTY
  sta H_COL_DIRTY
  lda #0
  sta H_WIN_SAFE
  rts
END-CODE
CODE H_WINDOW_COL \ Fill one window column. A relative column 0..3.
  tax
  clc
  adc H_WIN_COL
  sta H_C
  lda H_WIN_ROW
  sta H_R
loop:
  lda H_C
  ldy H_R
  jsr H_TILEXY
  sta H_WINDOW,x
  inc H_R
  inx
  inx
  inx
  inx
  cpx #16
  bcc loop
  rts
END-CODE
CODE H_WINDOW_ROW \ X=relative row*4, H_R=absolute row.
  lda H_WIN_COL
  sta H_C
loop:
  lda H_C
  ldy H_R
  jsr H_TILEXY
  sta H_WINDOW,x
  inc H_C
  inx
  txa
  and #3
  bne loop
  rts
END-CODE
CODE H_WINDOW_REFILL
  stx XS
  lda H_X
  ldy H_X+1
  jsr PIXEL_CELL
  sec
  sbc #1
  sta H_C0
  lda H_Y
  ldy H_Y+1
  jsr PIXEL_CELL
  sec
  sbc #1
  sta H_R0
  lda H_DIRTY
  bne refill
  lda H_C0
  sec
  sbc H_WIN_COL
  sta H_C1
  beq rowdelta
  cmp #1
  beq rowdelta
  cmp #255
  bne refill
rowdelta:
  lda H_R0
  sec
  sbc H_WIN_ROW
  sta H_R1
  beq changes
  cmp #1
  beq changes
  cmp #255
  bne refill
changes:
  lda H_C1
  ora H_R1
  beq unchanged
  lda H_C1
  beq vertical
  bmi left
  \ shift rows left; fill new right column.
  ldx #0
rightloop:
  lda H_WINDOW+1,x
  sta H_WINDOW,x
  lda H_WINDOW+2,x
  sta H_WINDOW+1,x
  lda H_WINDOW+3,x
  sta H_WINDOW+2,x
  inx
  inx
  inx
  inx
  cpx #16
  bcc rightloop
  inc H_WIN_COL
  lda #3
  jsr H_WINDOW_COL
  jmp vertical
left:
  ldx #0
leftloop:
  lda H_WINDOW+2,x
  sta H_WINDOW+3,x
  lda H_WINDOW+1,x
  sta H_WINDOW+2,x
  lda H_WINDOW,x
  sta H_WINDOW+1,x
  inx
  inx
  inx
  inx
  cpx #16
  bcc leftloop
  dec H_WIN_COL
  lda #0
  jsr H_WINDOW_COL
vertical:
  lda H_R1
  beq updated
  bmi up
  ldx #0
downloop:
  lda H_WINDOW+4,x
  sta H_WINDOW,x
  inx
  cpx #12
  bcc downloop
  inc H_WIN_ROW
  lda H_WIN_ROW
  clc
  adc #3
  sta H_R
  ldx #12
  jsr H_WINDOW_ROW
  jmp updated
up:
  ldx #11
uploop:
  lda H_WINDOW,x
  sta H_WINDOW+4,x
  dex
  bpl uploop
  dec H_WIN_ROW
  lda H_WIN_ROW
  sta H_R
  ldx #0
  jsr H_WINDOW_ROW
  jmp updated
refill:
  lda H_C0
  sta H_WIN_COL
  lda H_R0
  sta H_WIN_ROW
  sta H_R
  ldx #0
fullrow:
  jsr H_WINDOW_ROW
  inc H_R
  cpx #16
  bcc fullrow
updated:
  lda #0
  sta H_DIRTY
  .rep 16
  ora H_WINDOW+I
  .end
  sta H_WIN_OR
  lda #1
  sta H_WIN_SAFE
  ldx XS
  rts
unchanged:
  lda #1
  sta H_WIN_SAFE
  ldx XS
  lda #0
  rts
END-CODE
CODE H_FLAG_AT \ A=column,Y=row. Carry set and Y=index for cached hits.
  sta H_PTR2
  lda H_DIRTY
  bne raw
  lda H_PTR2
  sec
  sbc H_WIN_COL
  cmp #4
  bcs raw
  sta H_PTR2+1
  tya
  sec
  sbc H_WIN_ROW
  cmp #4
  bcs raw
  asl a
  asl a
  ora H_PTR2+1
  tay
  lda H_WINDOW,y
  sec
  rts
raw:
  lda H_PTR2
  jsr H_TILEXY
  clc
  rts
END-CODE
CODE H_CELLXY \ H_C,H_R -> candidate top left
  lda H_C
  asl a
  asl a
  asl a
  asl a
  sta H_BX
  lda H_C
  lsr a
  lsr a
  lsr a
  lsr a
  sta H_BX+1
  lda H_R
  asl a
  asl a
  asl a
  asl a
  sta H_BY
  lda H_R
  lsr a
  lsr a
  lsr a
  lsr a
  sta H_BY+1
  rts
END-CODE
CODE H_CANDIDATE \ H_BX/BY, H_BH, H_BID; keep nearest matching rectangle.
  lda H_MODE
  beq mark
  cmp #3
  bcs vertical
  lda H_BX
  sta H_BEST
  lda H_BX+1
  sta H_BEST+1
  lda #15
  jmp axis
vertical:
  lda H_BY
  sta H_BEST
  lda H_BY+1
  sta H_BEST+1
  lda H_BH
  sec
  sbc #1
axis:
  ldy H_MODE
  tya
  and #1
  bne positive
  \ Negative sweep: edge - far face. Width/height minus one.
  ldy H_MODE
  cpy #2
  bne height
  lda #15
  bne add
height:
  lda H_BH
  sec
  sbc #1
add:
  clc
  adc H_BEST
  sta H_BEST
  bcc sub
  inc H_BEST+1
sub:
  lda H_EDGE
  sec
  sbc H_BEST
  tay
  lda H_EDGE+1
  sbc H_BEST+1
  jmp distance
positive:
  lda H_BEST
  sec
  sbc H_EDGE
  tay
  lda H_BEST+1
  sbc H_EDGE+1
distance:
  bmi zero
  bne done
  tya
  jmp consider
zero: lda #0
consider:
  cmp H_GAP
  bcc nearest
  cmp H_SECOND
  bcs done
  sta H_SECOND
  rts
nearest:
  pha
  lda H_GAP
  sta H_SECOND
  pla
  sta H_GAP
mark:
  lda #1
  sta H_HIT
  lda H_BX
  sta H_HITX
  lda H_BX+1
  sta H_HITX+1
  lda H_BY
  sta H_HITY
  lda H_BY+1
  sta H_HITY+1
  lda H_BID
  sta H_HITBLOCK
done: rts
END-CODE
CODE H_QUERY \ BOX, BOXSIZE, mask; H_MODE=0 first contact or 1..4 sweep
  lda H_GAP
  sta H_SECOND
  lda #0
  sta H_HIT
  lda #$FF
  sta H_HITBLOCK
  sta H_BID
  lda #16
  sta H_BH
  \ L+ jsr HL_CELLS
  \ L+ lda H_HIT
  \ L+ beq blocks
  \ L+ lda H_MODE
  \ L+ beq done
  \ L-[
  lda BOX
  ldy BOX+1
  jsr PIXEL_CELL
  sta H_C0
  lda BOX+2
  ldy BOX+3
  jsr PIXEL_CELL
  sta H_R0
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
  lda H_R0
  sta H_R
row:
  lda H_C0
  sta H_C
  lda H_TEST_MASK
  cmp #8
  bne tile
  lda #1
  sta H_BH
  lda H_R
  cmp H_R0
  bne tile
  lda BOX+2
  and #15
  bne rowdone
tile:
  lda H_C
  ldy H_R
  jsr H_FLAG_AT
  and H_TEST_MASK
  beq next
  jsr H_CELLXY
  jsr H_CANDIDATE
  lda H_MODE
  beq done
next:
  lda H_C
  cmp H_C1
  beq rowdone
  inc H_C
  jmp tile
rowdone:
  lda H_R
  cmp H_R1
  beq blocks
  inc H_R
  jmp row
  \ L-]
blocks:
  lda H_TEST_MASK
  beq pushable
  and #1
  beq done
pushable:
  lda H_NEARCOUNT
  beq done
  lda #0
  sta H_I
  lda #16
  sta SIZE2
  sta SIZE2+2
  sta H_BH
  lda #0
  sta SIZE2+1
  sta SIZE2+3
block:
  ldy H_I
  lda H_NEARCOUNT
  cmp #255
  bne cached
  tya
  asl a
  asl a
  jmp candidate
cached: lda H_NEAR,y
candidate: sta H_BID
  cmp H_IGNORE
  beq nextblock
  tax
  lda H_BLOCKS,x         \ a low-byte miss rules out overlap even across a page
  sec
  sbc BOX
  cmp BOXSIZE
  bcc check_y
  cmp #241
  bcc nextblock
check_y: lda H_BLOCKS+2,x
  sec
  sbc BOX+2
  cmp BOXSIZE+2
  bcc exact
  cmp #241
  bcc nextblock
exact:
  \ L+ txa
  \ L+ lsr a
  \ L+ lsr a
  \ L+ tay
  \ L+ lda BFALL,y
  \ L+ and #64
  \ L+ ldy #16
  \ L+ cmp #0
  \ L+ beq tall
  \ L+ lda HL_OPEN
  \ L+ beq tall
  \ L+ ldy #9
\ L+ tall: sty H_BH
  \ L+ sty SIZE2+2
  lda H_BLOCKS,x
  sta BOX2
  sta H_BX
  lda H_BLOCKS+1,x
  sta BOX2+1
  sta H_BX+1
  lda H_BLOCKS+2,x
  sta BOX2+2
  sta H_BY
  lda H_BLOCKS+3,x
  sta BOX2+3
  sta H_BY+1
  jsr BOX_TOUCH
  beq nextblock
  jsr H_CANDIDATE
  lda H_MODE
  beq done
nextblock:
  inc H_I
  lda H_NEARCOUNT
  cmp #255
  bne nearby
  lda H_BLOCKCOUNT
nearby:
  cmp H_I
  bne block
done: rts
END-CODE
CODE H_QUERY_FLAG ( -- f )
  stx XS
  jsr H_QUERY
  ldx XS
  dex
  dex
  lda H_HIT
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
\ A first-hit query exposes the hit origin and block-list byte offset.
CODE H_NEARBY
  stx XS
  lda H_X
  sta H_NEAR_X
  lda H_X+1
  sta H_NEAR_X+1
  lda H_Y
  sta H_NEAR_Y
  lda H_Y+1
  sta H_NEAR_Y+1
  lda #0
  sta H_NEAR_DIRTY
  sta H_NEARCOUNT
  ldy #0
loop: cpy H_BLOCKCOUNT
  bcs done
  tya
  asl a
  asl a
  tax
  lda H_BLOCKS,x
  sec
  sbc H_X
  sta H_BEST
  lda H_BLOCKS+1,x
  sbc H_X+1
  beq xpos
  cmp #$FF
  bne next
  lda H_BEST
  cmp #176
  bcc next
  bcs ytest
xpos:
  lda H_BEST
  cmp #81
  bcs next
ytest:
  lda H_BLOCKS+2,x
  sec
  sbc H_Y
  sta H_BEST
  lda H_BLOCKS+3,x
  sbc H_Y+1
  beq ypos
  cmp #$FF
  bne next
  lda H_BEST
  cmp #176
  bcc next
  bcs append
ypos:
  lda H_BEST
  cmp #81
  bcs next
append:
  \ L+ cpy LOOSE
  \ L+ bcc loose
  \ L+ lda HL_OPEN
  \ L+ beq body
  \ L+ lda BFALL,y
  \ L+ and #64
  \ L+ bne every        \ a platform that falls: only H_QUERY knows how high it is
\ L+ body:
  \ L+ jsr HL_BODY
  \ L+ bcs next
\ L+ loose:
  txa
  ldx H_NEARCOUNT
  cpx #12
  bcc room
\ L+ every:
  lda #255
  sta H_NEARCOUNT
  bne done
room: sta H_NEAR,x
  inc H_NEARCOUNT
next: iny
  bne loop
done:
  ldx XS
  rts
END-CODE
CODE H_NEAR_UPDATE
  lda H_NEAR_DIRTY
  bne scan
  lda H_X
  sec
  sbc H_NEAR_X
  sta H_BEST
  lda H_X+1
  sbc H_NEAR_X+1
  beq xpos
  cmp #255
  bne scan
  lda H_BEST
  cmp #240
  bcc scan
  bcs y
xpos: lda H_BEST
  cmp #17
  bcs scan
y: lda H_Y
  sec
  sbc H_NEAR_Y
  sta H_BEST
  lda H_Y+1
  sbc H_NEAR_Y+1
  beq ypos
  cmp #255
  bne scan
  lda H_BEST
  cmp #232
  bcc scan
  bcs same
ypos: lda H_BEST
  cmp #25
  bcs scan
same: lda #0
  rts
scan: jsr H_NEARBY
  lda #1
  rts
END-CODE
CODE H_PREP_MAP
  jsr H_NEAR_UPDATE
  beq refill
  lda H_DIRTY
  bne refill
  lda H_DEFER
  bne refill
  lda H_X
  ldy H_X+1
  jsr PIXEL_CELL
  sec
  sbc #1
  cmp H_WIN_COL
  bne delay
  lda H_Y
  ldy H_Y+1
  jsr PIXEL_CELL
  sec
  sbc #1
  cmp H_WIN_ROW
  bne delay
  lda #1
  sta H_WIN_SAFE
  rts
delay:
  \ Nearby list rebuilt now; keep the old cache for this step. Out-of-
  \ window queries still read KIND directly. Refill next step.
  lda #1
  sta H_DEFER
  lda #0
  sta H_WIN_SAFE
  rts
refill:
  lda #0
  sta H_DEFER
  jmp H_WINDOW_REFILL
END-CODE
CODE H_RECT ( x y w h mask -- f )
  lda 0,x
  sta H_TEST_MASK
  lda 2,x
  sta BOXSIZE+2
  lda 4,x
  sta BOXSIZE
  lda 6,x
  sta BOX+2
  lda 7,x
  sta BOX+3
  lda 8,x
  sta BOX
  lda 9,x
  sta BOX+1
  lda #0
  sta H_MODE
  lda #255
  sta H_IGNORE
  txa
  clc
  adc #8
  sta XS
  jsr H_QUERY
  ldx XS
  lda H_HIT
  beq save
  lda #255
save: sta 0,x
  sta 1,x
  rts
END-CODE
CODE H_ROPE_HIT \ BOX/SIZE against one continuous ladder per deployed rope.
  ldx #0
  lda #4
  sta SIZE2
loop: lda OTYPE,x
  cmp #H_ROPETYPE
  beq rope
  cmp #H_ROPEEXTEND
  bne next
rope: stx H_I
  lda OSTATUS,x
  bmi next
  lda OFRAME,x
  beq next
  asl a
  asl a
  asl a
  sta SIZE2+2
  lda OXL,x
  sec
  sbc #2
  sta BOX2
  lda OXH,x
  sbc #0
  sta BOX2+1
  lda OYL,x
  clc
  adc #4
  sta BOX2+2
  lda OYH,x
  adc #0
  sta BOX2+3
  lda BOX2+2
  sec
  sbc SIZE2+2
  sta BOX2+2
  bcs touch
  dec BOX2+3
touch:
  jsr BOX_TOUCH
  beq missed
  ldx H_I
  \ Align helpers expect hit-x + 8. The rope origin is centre minus 8.
  lda OXL,x
  sec
  sbc #8
  sta H_HITX
  lda OXH,x
  sbc #0
  sta H_HITX+1
  \ Where he catches its end from below, less 14: at the last piece but one, as gml-hero.js.
  lda OYL,x
  sta H_HITY
  lda OYH,x
  sta H_HITY+1
  lda OFRAME,x
  cmp #2
  bcc one
  lda H_HITY
  sbc #8
  sta H_HITY
  bcs one
  dec H_HITY+1
one:
  lda #1
  sta H_HIT
  rts
missed: ldx H_I
next: inx
  cpx #64
  bcc loop
  stx H_I
  lda #0
  rts
END-CODE
CODE H_POINT_AT \ BOX point, H_TEST_MASK -> A=hit; preserves X.
  stx XS
  lda #1
  sta BOXSIZE
  sta BOXSIZE+2
  lda #0
  sta H_MODE
  lda #255
  sta H_IGNORE
point:
  lda #0
  sta H_HIT
  \ L-[
  lda H_TEST_MASK
  cmp #8
  bne query
  lda BOX+2
  and #15
  bne result
  \ L-]
query:
  lda BOX
  ldy BOX+1
  jsr PIXEL_CELL
  sta H_C
  lda BOX+2
  ldy BOX+3
  jsr PIXEL_CELL
  sta H_R
  tay
  lda H_C
  jsr H_FLAG_AT
  \ L+ sta HL_F
  and H_TEST_MASK
  beq dynamic
  \ L+ jsr HL_BESIDE
  \ L+ bcs dynamic
  jsr H_CELLXY
  lda H_BX
  sta H_HITX
  lda H_BX+1
  sta H_HITX+1
  lda H_BY
  sta H_HITY
  lda H_BY+1
  sta H_HITY+1
  lda #1
  sta H_HIT
  bne result
dynamic:
  lda H_ROPECOUNT
  beq solid
  lda H_TEST_MASK
  and #4
  beq solid
  jsr H_ROPE_HIT
  bne result
solid:
  lda H_TEST_MASK
  and #1
  beq result
  lda H_NEARCOUNT
  beq result
  cmp #255
  beq general
  ldy #0
block:
  lda H_NEAR,y
  tax
  lda BOX
  sec
  sbc H_BLOCKS,x
  cmp #16
  bcs nextblock
  lda BOX+2
  sec
  sbc H_BLOCKS+2,x
  cmp #16
  bcs nextblock
  lda #1
  sta H_HIT
  bne result
nextblock:
  iny
  cpy H_NEARCOUNT
  bcc block
  bcs result
general:
  jsr H_QUERY
result:
  ldx XS
  lda H_HIT
  cmp #0
  rts
END-CODE
CODE H_POINT ( dx dy mask -- f )
  lda 0,x
  sta H_TEST_MASK
  lda H_Y
  clc
  adc 2,x
  sta BOX+2
  lda H_Y+1
  adc 3,x
  sta BOX+3
  lda H_X
  clc
  adc 4,x
  sta BOX
  lda H_X+1
  adc 5,x
  sta BOX+1
  jsr H_POINT_AT
  inx
  inx
  inx
  inx
  lda H_HIT
  beq save
  lda #255
save: sta 0,x
  sta 1,x
  rts
END-CODE
: H_SOLID ( dx dy -- f ) 1 H_POINT ;
: H_LX H_X @ H_HALF @ - ;
: H_TY H_Y @ H_TOP @ - ;
: H_W H_HALF @ DUP + ;
: H_HT H_TOP @ 8 + ;
: H_LEFTLINE H_LX 1 - H_TY 1 H_HT 1 H_RECT ;
: H_RIGHTLINE H_X @ H_HALF @ + H_TY 1 H_HT 1 H_RECT ;
: H_TOPLINE H_LX H_TY 1 - H_W 1 1 H_RECT ;
: H_BOTTOMLINE H_LX H_Y @ 8 + H_W 1 1 H_RECT ;
: H_PLATBOX H_LX H_TY H_W H_HT 8 H_RECT ;
: H_PLATLINE H_LX H_Y @ 8 + H_W 1 8 H_RECT ;
CODE H_BODY
  lda H_X
  sec
  sbc H_HALF
  sta H_BODYX
  lda H_X+1
  sbc #0
  sta H_BODYX+1
  lda H_Y
  sec
  sbc H_TOP
  sta H_BODYY
  lda H_Y+1
  sbc #0
  sta H_BODYY+1
  lda H_HALF
  asl a
  sta H_BODYW
  lda H_TOP
  clc
  adc #8
  sta H_BODYH
  rts
END-CODE
CODE H_BODYBOX
  lda H_BODYX
  sta BOX
  lda H_BODYX+1
  sta BOX+1
  lda H_BODYY
  sta BOX+2
  lda H_BODYY+1
  sta BOX+3
  lda H_BODYW
  sta BOXSIZE
  lda H_BODYH
  sta BOXSIZE+2
  rts
END-CODE
CODE H_ROW_FLAGS \ H_R, horizontal endpoints H_C0/H_C1 (at most two cells).
  lda H_C0
  ldy H_R
  jsr H_FLAG_AT
  sta H_BEST
  bcc raw
  lda H_C1
  cmp H_C0
  beq same
  tya
  and #3
  cmp #3
  beq second
  lda H_WINDOW+1,y
  ora H_BEST
  rts
raw: lda H_C1
  cmp H_C0
  beq same
second: lda H_C1
  ldy H_R
  jsr H_FLAG_AT
  ora H_BEST
  rts
same: lda H_BEST
  rts
END-CODE
CODE H_COLUMN_FLAGS \ H_C, vertical endpoints H_R0/H_R1 (at most two cells).
  lda H_C
  ldy H_R0
  jsr H_FLAG_AT
  sta H_BEST
  bcc raw
  lda H_R1
  cmp H_R0
  beq same
  cpy #12
  bcs second
  lda H_WINDOW+4,y
  ora H_BEST
  rts
raw: lda H_R1
  cmp H_R0
  beq same
second: ldy H_R1
  lda H_C
  jsr H_FLAG_AT
  ora H_BEST
  rts
same: lda H_BEST
  rts
END-CODE
CODE H_COARSE_BODY
  lda H_BODYX
  ldy H_BODYX+1
  jsr PIXEL_CELL
  sta H_C0
  lda H_BODYW
  sec
  sbc #1
  clc
  adc H_BODYX
  pha
  lda H_BODYX+1
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  sta H_C1
  lda H_BODYY
  ldy H_BODYY+1
  jsr PIXEL_CELL
  sta H_R0
  lda H_BODYH
  sec
  sbc #1
  clc
  adc H_BODYY
  pha
  lda H_BODYY+1
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  sta H_R1
  rts
END-CODE
CODE H_LOOSE \ A = 4 * block: carry clear if he can push it; X, Y stay. The last 0 or 4 are the idol's boulder: BL_ON, item-altar.fth
  lsr a
  lsr a
  \ L+ cmp LOOSE
  clc                  \ L-
  adc $7FFF            \ L-
  cmp H_BLOCKCOUNT     \ L-
  rts
END-CODE
CODE H_BLOCK_CONTACTS \ nearby blocks; a push block counts also beside a wall.
  lda H_NEARCOUNT
  beq done
  lda H_BODYW
  clc
  adc #17
  sta H_WCOL
  lda H_BODYH
  clc
  adc #17
  sta H_WROW
  lda #0
  sta H_I
loop:
  ldy H_I
  lda H_NEAR,y
  tax
  lda H_BODYX
  sec
  sbc H_BLOCKS,x
  sta H_BX
  clc
  adc H_BODYW
  cmp H_WCOL
  bcs next
  lda H_BODYY
  sec
  sbc H_BLOCKS+2,x
  sta H_BY
  clc
  adc H_BODYH
  cmp H_WROW
  bcs next
  lda H_BODYH
  sec
  sbc #1
  sta H_BEST
  \ y overlap iff (dy + h - 1) < h + 15, using byte wrap.
  lda H_BEST
  clc
  adc #16
  sta H_BEST
  lda H_BODYH
  sec
  sbc #1
  clc
  adc H_BY
  cmp H_BEST
  bcs horizontal
  lda H_BX
  sec
  sbc #1
  cmp #16
  bcs right
  txa
  jsr H_LOOSE
  lda H_COL
  ora #1
  bcs firm
  ora #128
firm: sta H_COL
right:
  lda H_BX
  clc
  adc H_BODYW
  cmp #16
  bcs horizontal
  txa
  jsr H_LOOSE
  lda H_COL
  ora #2
  sta H_COL
  bcs horizontal
  lda #1
  sta H_COL+1
horizontal:
  lda H_BODYW
  clc
  adc #15
  sta H_BEST
  lda H_BODYW
  sec
  sbc #1
  clc
  adc H_BX
  cmp H_BEST
  bcs next
  lda H_BY
  sec
  sbc #1
  cmp #16
  bcs bottom
  lda H_COL
  ora #4
  sta H_COL
bottom:
  lda H_BY
  clc
  adc H_BODYH
  cmp #16
  bcs next
  lda H_COL
  ora #8
  sta H_COL
next:
  inc H_I
  lda H_I
  cmp H_NEARCOUNT
  bcc loop
done: rts
END-CODE
CODE H_HANG_ON
  lda #23
  sta H_STATE
  lda #0
  sta H_VY
  sta H_VY+1
  sta H_AY
  sta H_AY+1
  rts
END-CODE
CODE H_ARROW_HANG \ falling past an arrow in a wall, as onArrow of gml-hero.js
  lda H_ARROWS
  beq done
  lda H_STATE
  cmp #16
  bne done
  stx XS
  ldx #63
loop: lda OTYPE,x
  cmp #H_ARROWTYPE
  beq arrow
next: dex
  bpl loop
  bmi over
arrow:
  lda OFRAME,x         \ in a wall
  beq next
  lda OSTATUS,x
  bmi next
  lda OYL,x
  sec
  sbc H_Y
  tay
  lda OYH,x
  sbc H_Y+1
  cmp #255
  bne next
  cpy #249
  bcc next
  cpy #253
  bcs next
  lda OXL,x
  sec
  sbc H_X
  tay
  lda OXH,x
  sbc H_X+1
  iny
  bne high
  clc
  adc #1
high: cmp #0
  bne next
  cpy #4
  bcs next
  jsr H_HANG_ON
over: ldx XS
done: rts
END-CODE
CODE H_COLS_FAST
  stx XS
  jsr H_BODY
  jsr H_COARSE_BODY
  lda #0
  sta H_COL
  sta H_COL+1
  \ L+ jsr HL_NEAR
  \ L+ beq usual
  \ L+ jsr HL_LINES
  \ L+ jmp dynamic
\ L+ usual:
  lda H_C0
  sta H_C
  lda H_BODYX
  and #15
  bne left
  dec H_C
left:
  jsr H_COLUMN_FLAGS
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
right:
  jsr H_COLUMN_FLAGS
  and #1
  asl a
  ora H_COL
  sta H_COL
  lda H_R0
  sta H_R
  lda H_BODYY
  and #15
  bne top
  dec H_R
top:
  jsr H_ROW_FLAGS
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
  bne bottom
  inc H_R
bottom:
  jsr H_ROW_FLAGS
  sta H_TILE
  and #1
  asl a
  asl a
  asl a
  ora H_COL
  sta H_COL
  lda H_R
  cmp H_R1
  beq platform
  lda H_TILE
  and #8
  beq platform
  lda H_COL
  ora #32
  sta H_COL
platform:
  lda H_WIN_SAFE
  beq platform_test
  lda H_WIN_OR
  and #8
  beq ladder
platform_test:
  lda H_BODYY
  and #15
  bne lastrow
  lda H_R0
  sta H_R
  jsr H_ROW_FLAGS
  and #8
  beq lastrow
  lda H_COL
  ora #16
  sta H_COL
lastrow:
  lda H_R1
  cmp H_R0
  beq ladder
  sta H_R
  jsr H_ROW_FLAGS
  and #8
  beq ladder
  lda H_COL
  ora #16
  sta H_COL
ladder:
  lda H_INPUT
  and #8
  beq dynamic
  lda H_WIN_SAFE
  beq laddertest
  lda H_WIN_OR
  and #4
  beq dynamic
laddertest:
  \ Only the upward-looking test reads H_LADDERCOL. Compute its 5x2 rectangle; a ladder is 14 wide.
  lda H_X
  sec
  sbc #2
  pha
  lda H_X+1
  sbc #0
  tay
  pla
  jsr PIXEL_CELL
  sta H_C0
  lda H_X
  clc
  adc #2
  pha
  lda H_X+1
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  sta H_C1
  lda H_Y
  sec
  sbc #1
  pha
  lda H_Y+1
  sbc #0
  tay
  pla
  jsr PIXEL_CELL
  sta H_R
  jsr H_ROW_FLAGS
  and #4
  bne ladderflag
  lda H_Y
  and #15
  bne dynamic
  inc H_R
  jsr H_ROW_FLAGS
  and #4
  beq dynamic
ladderflag:
  lda H_COL
  ora #64
  sta H_COL
dynamic:
  lda H_ROPECOUNT
  beq contacts
  lda H_INPUT
  and #8
  beq contacts
  lda H_COL
  and #64
  bne contacts
  lda H_X
  sec
  sbc #3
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
  lda #7               \ isCollisionLadder.gml: 3 pixels to both sides
  sta BOXSIZE
  lda #2
  sta BOXSIZE+2
  jsr H_ROPE_HIT
  beq contacts
  lda H_COL
  ora #64
  sta H_COL
contacts:
  jsr H_BLOCK_CONTACTS
  ldx XS
  rts
END-CODE
CODE H_SIDE_QUERY \ a push block at his side first, then any solid
  lda #0 \ push blocks only
  sta H_TEST_MASK
  jsr H_QUERY
  lda #1
  sta H_TEST_MASK
  lda H_HIT
  bne done
  jsr H_QUERY
done: rts
END-CODE
CODE H_COLS_NEW
  lda H_NEARCOUNT
  cmp #255
  beq fallback
  jmp H_COLS_FAST
fallback: stx XS
  jsr H_BODY
  lda #0
  sta H_COL
  sta H_COL+1
  sta H_MODE
  lda #255
  sta H_IGNORE
  lda #1
  sta H_TEST_MASK
  jsr H_BODYBOX
  lda BOX
  bne leftlo
  dec BOX+1
leftlo: dec BOX
  lda #1
  sta BOXSIZE
  jsr H_SIDE_QUERY
  lda H_HIT
  beq right
  lda #1
  sta H_COL
  lda H_HITBLOCK
  cmp #255
  beq right
  jsr H_LOOSE
  bcs right
  lda H_COL
  ora #128
  sta H_COL
right:
  jsr H_BODYBOX
  lda BOX
  clc
  adc H_BODYW
  sta BOX
  bcc rightwidth
  inc BOX+1
rightwidth:
  lda #1
  sta BOXSIZE
  jsr H_SIDE_QUERY
  lda H_HIT
  beq top
  lda H_COL
  ora #2
  sta H_COL
  lda H_HITBLOCK
  cmp #255
  beq top
  jsr H_LOOSE
  bcs top
  inc H_COL+1
top:
  jsr H_BODYBOX
  lda BOX+2
  bne toplo
  dec BOX+3
toplo: dec BOX+2
  lda #1
  sta BOXSIZE+2
  jsr H_QUERY
  lda H_HIT
  beq bottom
  lda H_COL
  ora #4
  sta H_COL
bottom:
  jsr H_BODYBOX
  lda H_Y
  clc
  adc #8
  sta BOX+2
  lda H_Y+1
  adc #0
  sta BOX+3
  lda #1
  sta BOXSIZE+2
  jsr H_QUERY
  lda H_HIT
  beq platformbottom
  lda H_COL
  ora #8
  sta H_COL
platformbottom:
  lda #8
  sta H_TEST_MASK
  jsr H_QUERY
  lda H_HIT
  beq platform
  lda H_COL
  ora #32
  sta H_COL
platform:
  jsr H_BODYBOX
  jsr H_QUERY
  lda H_HIT
  beq ladder
  lda H_COL
  ora #16
  sta H_COL
ladder:
  lda H_X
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
  jsr H_QUERY
  lda H_HIT
  bne ladderhit
  lda H_ROPECOUNT
  beq done
  lda BOX              \ a rope counts from 3 pixels to both sides
  bne ropeleft
  dec BOX+1
ropeleft: dec BOX
  lda #7
  sta BOXSIZE
  jsr H_ROPE_HIT
  beq done
ladderhit:
  lda H_COL
  ora #64
  sta H_COL
done: ldx XS
  rts
END-CODE
CODE H_COLS
  lda H_COL_DIRTY
  bne refresh
  lda H_X
  cmp H_COL_X
  bne refresh
  lda H_X+1
  cmp H_COL_X+1
  bne refresh
  lda H_Y
  cmp H_COL_Y
  bne refresh
  lda H_Y+1
  cmp H_COL_Y+1
  bne refresh
  lda H_HALF
  cmp H_COL_HALF
  bne refresh
  lda H_TOP
  cmp H_COL_TOP
  bne refresh
  lda H_INPUT
  and #8
  beq done
  lda H_COL_UP
  bne done
refresh:
  jsr H_COLS_NEW
  lda H_X
  sta H_COL_X
  lda H_X+1
  sta H_COL_X+1
  lda H_Y
  sta H_COL_Y
  lda H_Y+1
  sta H_COL_Y+1
  lda H_HALF
  sta H_COL_HALF
  lda H_TOP
  sta H_COL_TOP
  lda H_INPUT
  and #8
  sta H_COL_UP
  lda #0
  sta H_COL_DIRTY
done: rts
END-CODE
: H_CONTACT? H_BOTTOMCOL H_C? H_PLATFORMBOTTOM H_C? H_PLATFORM H_C? 0= AND OR ;

\ Sweep a whole rectangular leading face. Mode picks nearest candidate.
\ The shared BOX_TOUCH is used for movable blocks, and PIXEL_CELL for grid edges.
: H_SWEEP ( x y w h mask mode edge n ignore -- n' )
  H_IGNORE C! H_GAP C! H_EDGE ! H_MODE C! H_TEST_MASK C!
  BOXSIZE 2 + ! BOXSIZE ! BOX 2 + ! BOX !
  H_QUERY_FLAG DROP H_GAP C@ ;
: H_XGAP ( x y w h n direction ignore -- free )
  H_IGNORE C! H_STEPDIR ! H_N ! BOXSIZE 2 + ! BOXSIZE ! BOX 2 + ! BOX !
  H_STEPDIR @ 0< IF
    BOX @ 1- DUP H_EDGE ! H_N @ 1- - BOX ! 2
  ELSE BOX @ BOXSIZE @ + DUP H_EDGE ! BOX ! 1 THEN H_MODE C!
  H_N @ BOXSIZE ! H_N @ H_GAP C! 1 H_TEST_MASK C!
  H_QUERY_FLAG DROP H_GAP C@ ;
: H_YGAP ( x y w h n direction mask -- free )
  H_TEST_MASK C! H_STEPDIR ! H_N ! BOXSIZE 2 + ! BOXSIZE ! BOX 2 + ! BOX !
  H_STEPDIR @ 0< IF
    BOX 2 + @ 1- DUP H_EDGE ! H_N @ 1- - BOX 2 + ! 4
  ELSE BOX 2 + @ BOXSIZE 2 + @ + DUP H_EDGE ! BOX 2 + ! 3 THEN H_MODE C!
  H_N @ BOXSIZE 2 + ! H_N @ H_GAP C! 255 H_IGNORE C!
  H_QUERY_FLAG DROP H_GAP C@ ;
: H_SIGNED-DX H_DIR @ 0< IF NEGATE THEN ;
: H_HORIZ-GAP ( ignore -- free )
  >R H_LX H_TY 5 + H_W H_TOP @ 3 + H_REMAIN @ H_DIR @ R> H_XGAP ;
: H_MOVE-X ( signed pixel steps -- )
  DUP 0= IF DROP EXIT THEN DUP 0< IF -1 ELSE 1 THEN H_DIR ! H_ABS H_REMAIN !
  BEGIN H_REMAIN @ WHILE
    255 H_HORIZ-GAP DUP H_FREE ! H_SIGNED-DX H_X +!
    H_FREE @ NEGATE H_REMAIN +!
    H_REMAIN @ 0= IF EXIT THEN
    H_HITBLOCK C@ DUP 255 = IF DROP EXIT THEN H_BLK !
    H_BLK @ H_BLOCKS + DUP @ SWAP 2 + @ 16 16
    H_REMAIN @ H_DIR @ H_BLK @ H_XGAP H_FREE !
    H_BLK @ H_HORIZ-GAP H_FREE @ MIN DUP 0= IF DROP EXIT THEN
    DUP NEGATE H_REMAIN +! H_SIGNED-DX DUP H_X +! H_BLK @ H_BLOCKS + +!
  REPEAT ;
: H_VERT-GAP ( mask -- free )
  >R H_LX H_TY H_W H_HT H_DY @ H_ABS H_DY @ R> H_YGAP ;
: H_MOVE-Y ( signed pixel steps down -- )
  >R H_DY ! H_DY @ 0= IF R> DROP EXIT THEN
  1 H_VERT-GAP H_FREE !
  H_DY @ 0 > R> 0= AND IF
    H_PLATBOX 0= IF 8 H_VERT-GAP H_FREE @ MIN H_FREE ! THEN
  THEN
  H_FREE @ H_DY @ 0< IF NEGATE THEN H_Y +! ;
CODE H_PIXEL_REG \ A,Y signed velocity -> A signed whole pixels.
  dex
  dex
  sta 0,x
  sty 1,x
  jsr H_PIXELS
  lda 0,x
  inx
  inx
  cmp #0
  rts
END-CODE
CODE H_SWEEP_MOVABLE \ Does the leading-face rectangle intersect a nearby movable block?
  lda H_NEARCOUNT
  beq no
  cmp #255
  beq yes
  stx XS
  lda BOXSIZE
  clc
  adc #15
  sta H_WCOL
  lda BOXSIZE+2
  clc
  adc #15
  sta H_WROW
  lda BOXSIZE
  sec
  sbc #1
  clc
  adc BOX
  sta H_BX
  lda BOXSIZE+2
  sec
  sbc #1
  clc
  adc BOX+2
  sta H_BY
  ldy #0
loop:
  lda H_NEAR,y
  tax
  lda H_BX
  sec
  sbc H_BLOCKS,x
  cmp H_WCOL
  bcs next
  lda H_BY
  sec
  sbc H_BLOCKS+2,x
  cmp H_WROW
  bcc hit
next: iny
  cpy H_NEARCOUNT
  bcc loop
  ldx XS
no: lda #0
  rts
hit: ldx XS
yes: lda #1
  rts
END-CODE
CODE H_EDGE_FLAGS
  lda H_MODE
  cmp #3
  bcs rows
  jmp H_COLUMN_FLAGS
rows: jmp H_ROW_FLAGS
END-CODE
CODE H_STATIC_GAP \ First face and (at most) next grid line. H_N<=16.
  jsr H_EDGE_FLAGS
  sta H_BEST
  \ L+ and #73
  \ L+ cmp #65             \ low cells, branches, leaves
  \ L+ bcs exact
  lda H_EDGE
  and #15
  bne first_solid
  lda H_BEST
  and H_TEST_MASK
  bne blocked
  beq advance
first_solid:
  lda H_BEST
  and #1
  bne blocked
advance:
  lda H_MODE
  and #1
  beq negative
  lda #16
  sta H_GAP
  lda H_EDGE
  and #15
  sta H_BEST
  lda H_GAP
  sec
  sbc H_BEST
  jmp nextline
negative:
  lda H_EDGE
  and #15
  clc
  adc #1
nextline:
  cmp H_N
  bcs free
  sta H_GAP
  lda H_MODE
  cmp #1
  bne not_right
  inc H_C
  jmp check
not_right:
  cmp #2
  bne not_left
  dec H_C
  jmp check
not_left:
  cmp #3
  bne up
  inc H_R
  jmp check
up: dec H_R
check:
  jsr H_EDGE_FLAGS
  \ L+ sta H_BEST
  \ L+ and #73
  \ L+ cmp #65             \ low cells, branches, leaves
  \ L+ bcs exact
  \ L+ lda H_BEST
  and H_TEST_MASK
  bne limited
free: lda H_N
  rts
limited: lda H_GAP
  rts
blocked: lda #0
  rts
\ L+ exact: lda H_N
  \ L+ sta H_GAP
  \ L+ jsr HL_CELLS
  \ L+ lda H_GAP
  \ L+ rts
END-CODE
CODE H_UPDATE_X \ A positive distance, H_MODE sign
  ldy H_MODE
  cpy #2
  bne pos
  sta H_GAP
  lda H_X
  sec
  sbc H_GAP
  sta H_X
  lda H_X+1
  sbc #0
  sta H_X+1
  rts
pos: clc
  adc H_X
  sta H_X
  bcc done
  inc H_X+1
done: rts
END-CODE
CODE H_MAKE_X_SWEEP \ BOX initial rect, H_N and H_MODE -> leading swept face.
  lda H_MODE
  cmp #2
  beq left
  lda BOX
  clc
  adc BOXSIZE
  sta H_EDGE
  sta BOX
  lda BOX+1
  adc #0
  sta H_EDGE+1
  sta BOX+1
  jmp width
left: lda BOX
  sec
  sbc #1
  sta H_EDGE
  lda BOX+1
  sbc #0
  sta H_EDGE+1
  lda BOX
  sec
  sbc H_N
  sta BOX
  lda BOX+1
  sbc #0
  sta BOX+1
width: lda H_N
  sta BOXSIZE
  rts
END-CODE
CODE H_HERO_X_BOX \ Leading face initial body, shortened at top by 5.
  jsr H_BODY
  jsr H_BODYBOX
  lda BOX+2
  clc
  adc #5
  sta BOX+2
  bcc height
  inc BOX+3
height: lda BOXSIZE+2
  sec
  sbc #5
  sta BOXSIZE+2
  rts
END-CODE
CODE H_QUERY_NEAR \ Sweep rectangle is BOX/SIZE, H_GAP=start static distance.
  lda #255
  sta H_HITBLOCK
  lda H_NEARCOUNT
  beq done
  lda BOXSIZE
  clc
  adc #15
  sta H_WCOL
  lda BOXSIZE+2
  clc
  adc #15
  sta H_WROW
  lda BOXSIZE
  sec
  sbc #1
  clc
  adc BOX
  sta H_BX
  lda BOXSIZE+2
  sec
  sbc #1
  clc
  adc BOX+2
  sta H_BY
  ldy #0
loop:
  lda H_NEAR,y
  cmp H_IGNORE
  beq next
  tax
  lda H_BX
  sec
  sbc H_BLOCKS,x
  cmp H_WCOL
  bcs next
  lda H_BY
  sec
  sbc H_BLOCKS+2,x
  cmp H_WROW
  bcs next
  \ Nearby rectangle overlaps the swept face, so the signed distance
  \ to the block's near edge fits in one byte even across a page.
  lda H_MODE
  cmp #2
  beq left
  cmp #3
  beq down
  cmp #4
  beq up
  lda H_BLOCKS,x
  sec
  sbc H_EDGE
  jmp distance
left: lda H_EDGE
  sec
  sbc H_BLOCKS,x
  sec
  sbc #15
  jmp distance
down: lda H_BLOCKS+2,x
  sec
  sbc H_EDGE
  jmp distance
up: lda H_EDGE
  sec
  sbc H_BLOCKS+2,x
  sec
  sbc #15
distance:
  bpl consider
  lda #0
consider:
  cmp H_GAP
  bcc nearest
  cmp H_SECOND
  bcs next
  sta H_SECOND
  jmp next
nearest:
  pha
  lda H_GAP
  sta H_SECOND
  pla
  sta H_GAP
  stx H_HITBLOCK
next: iny
  cpy H_NEARCOUNT
  bcc loop
done: lda H_GAP
  rts
END-CODE
CODE H_DYNAMIC_GAP \ Static edge distance once, then only nearby moving blocks.
  lda #1
  sta H_TEST_MASK
  lda H_NEARCOUNT
  cmp #255
  beq fallback
  lda H_MODE
  cmp #3
  bcs vertical
  lda BOX+2
  ldy BOX+3
  jsr PIXEL_CELL
  sta H_R0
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
  lda H_EDGE
  ldy H_EDGE+1
  jsr PIXEL_CELL
  sta H_C
  jmp gap
vertical:
  lda BOX
  ldy BOX+1
  jsr PIXEL_CELL
  sta H_C0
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
  lda H_EDGE
  ldy H_EDGE+1
  jsr PIXEL_CELL
  sta H_R
gap:
  jsr H_STATIC_GAP
  sta H_GAP
  sta H_SECOND
  bne dynamic
  lda #255
  sta H_HITBLOCK
  lda #0
  rts
dynamic: jmp H_QUERY_NEAR
fallback:
  lda H_N
  sta H_GAP
  jsr H_QUERY
  lda H_GAP
  rts
END-CODE
CODE H_DYNAMIC_X \ Some moving block is in the swept face. Query nearest,
\ then push it only as far as both its box and the hero's face allow.
  \ XS saved by caller; A contains first free distance.
next:
  sta H_FREE
  lda H_SECOND
  sec
  sbc H_FREE
  sta H_HEROFREE
  lda H_FREE
  jsr H_UPDATE_X
  lda H_N
  sec
  sbc H_FREE
  sta H_N
  beq done
  lda H_HITBLOCK
  cmp #255
  beq done
  jsr H_LOOSE
  bcs done
  lda H_HITBLOCK
  sta H_BLK
  sta H_IGNORE
  lda H_HEROFREE
  beq done
  ldx H_BLK
  lda H_BLOCKS,x
  sta BOX
  lda H_BLOCKS+1,x
  sta BOX+1
  lda H_BLOCKS+2,x
  sta BOX+2
  lda H_BLOCKS+3,x
  sta BOX+3
  lda #16
  sta BOXSIZE
  sta BOXSIZE+2
  jsr H_MAKE_X_SWEEP
  jsr H_DYNAMIC_GAP
  cmp H_HEROFREE
  bcc smaller
  lda H_HEROFREE
smaller:
  beq done
  sta H_FREE
  lda #1
  sta H_COL_DIRTY
  lda H_FREE
  jsr H_UPDATE_X
  ldx H_BLK
  lda H_MODE
  cmp #2
  bne right
  lda H_BLOCKS,x
  sec
  sbc H_FREE
  sta H_BLOCKS,x
  lda H_BLOCKS+1,x
  sbc #0
  sta H_BLOCKS+1,x
  jmp remain
right:
  lda H_BLOCKS,x
  clc
  adc H_FREE
  sta H_BLOCKS,x
  bcc remain
  inc H_BLOCKS+1,x
remain:
  \ A partial push has reached a blocking edge. Moving the same two
  \ boxes again cannot increase the distance; the reference loop stops.
done: ldx XS
  rts
END-CODE
CODE H_FAST_X ( -- handled )
  lda H_VX
  ldy H_VX+1
  jsr H_PIXEL_REG
  beq yes
  sta H_N
  bmi left
  lda #1
  sta H_MODE
  jsr H_BODY
  lda H_BODYX
  clc
  adc H_BODYW
  sta H_EDGE
  sta BOX
  lda H_BODYX+1
  adc #0
  sta H_EDGE+1
  sta BOX+1
  jmp span
left:
  lda H_N
  eor #255
  clc
  adc #1
  sta H_N
  lda #2
  sta H_MODE
  jsr H_BODY
  lda H_BODYX
  sec
  sbc #1
  sta H_EDGE
  lda H_BODYX+1
  sbc #0
  sta H_EDGE+1
  lda H_BODYX
  sec
  sbc H_N
  sta BOX
  lda H_BODYX+1
  sbc #0
  sta BOX+1
span:
  lda H_N
  sta BOXSIZE
  lda H_BODYY
  clc
  adc #5
  sta BOX+2
  lda H_BODYY+1
  adc #0
  sta BOX+3
  lda H_BODYH
  sec
  sbc #5
  sta BOXSIZE+2
  stx XS
  lda #255
  sta H_IGNORE
  jsr H_DYNAMIC_GAP
  jsr H_DYNAMIC_X
yes: rts
no: rts
END-CODE
CODE H_FAST_Y ( down -- handled )
  lda H_VY
  ldy H_VY+1
  jsr H_PIXEL_REG
  beq yes
  sta H_N
  bmi up
  lda #3
  sta H_MODE
  jmp body
up: eor #255
  clc
  adc #1
  sta H_N
  lda #4
  sta H_MODE
body:
  jsr H_BODY
  jsr H_COARSE_BODY
  lda #1
  sta H_TEST_MASK
  lda H_MODE
  cmp #3
  bne edge_up
  lda H_POINTLADDER
  bne edge_down
  \ L+ jsr HL_NEAR
  \ L+ beq plain
  \ L+ jsr HL_IN_TOP
  \ L+ beq allow
  \ L+ bne edge_down
\ L+ plain:
  lda H_BODYY
  and #15
  bne lastrow
  lda H_R0
  sta H_R
  jsr H_ROW_FLAGS
  and #8
  bne edge_down
lastrow:
  lda H_R1
  cmp H_R0
  beq allow
  sta H_R
  jsr H_ROW_FLAGS
  and #8
  bne edge_down
allow:
  lda #9
  sta H_TEST_MASK
edge_down:
  lda H_Y
  clc
  adc #8
  sta H_EDGE
  sta BOX+2
  lda H_Y+1
  adc #0
  sta H_EDGE+1
  sta BOX+3
  jmp span
edge_up:
  lda H_BODYY
  sec
  sbc #1
  sta H_EDGE
  lda H_BODYY+1
  sbc #0
  sta H_EDGE+1
  lda H_BODYY
  sec
  sbc H_N
  sta BOX+2
  lda H_BODYY+1
  sbc #0
  sta BOX+3
span:
  lda H_BODYX
  sta BOX
  lda H_BODYX+1
  sta BOX+1
  lda H_BODYW
  sta BOXSIZE
  lda H_N
  sta BOXSIZE+2
  lda H_EDGE
  ldy H_EDGE+1
  jsr PIXEL_CELL
  sta H_R
  jsr H_STATIC_GAP
  sta H_FREE
  beq static
  lda H_NEARCOUNT
  beq static
  stx XS
  lda #255
  sta H_IGNORE
  lda H_FREE
  sta H_GAP
  sta H_SECOND
  lda H_NEARCOUNT
  cmp #255
  beq fallback
  jsr H_QUERY_NEAR
  jmp dynamic_done
fallback: jsr H_DYNAMIC_GAP
dynamic_done: ldx XS
  cmp H_FREE
  bcc distance
static: lda H_FREE
distance: ldy H_MODE
  cpy #4
  bne pos
  sta H_GAP
  lda H_Y
  sec
  sbc H_GAP
  sta H_Y
  lda H_Y+1
  sbc #0
  sta H_Y+1
  jmp yes
pos: clc
  adc H_Y
  sta H_Y
  bcc yes
  inc H_Y+1
yes: rts
no: rts
END-CODE
CODE H_MOVE \ H_POINTLADDER = down flag
  \ L+ jsr HL_LIFTS
  \ L+ beq flat
  \ L+ jmp HL_LIFTED
\ L+ flat:
  jsr H_FAST_X
  jmp H_FAST_Y
END-CODE

CODE H_SCAN_BLOCKS \ Convert KIND push blocks to the separate moving list.
  stx XS
  lda #0
  sta H_BLOCKCOUNT
  sta H_WEBCOUNT
  sta H_R
  lda #$FF
  sta KINDROW
row:
  lda #0
  sta H_C
col:
  lda H_C
  ldy H_R
  jsr H_TILEXY
  lda H_TILE
  cmp #H_PUSH_KIND
  bne next
  lda H_BLOCKCOUNT
  cmp #64
  bcs next
  asl a
  asl a
  tax
  jsr H_CELLXY
  lda H_BX
  sta H_BLOCKS,x
  lda H_BX+1
  sta H_BLOCKS+1,x
  lda H_BY
  sta H_BLOCKS+2,x
  lda H_BY+1
  sta H_BLOCKS+3,x
  inc H_BLOCKCOUNT
  ldy H_C
  lda #0
  sta (KINDPTR),y
next:
  inc H_C
  lda H_C
  cmp COLS
  bcc col
  inc H_R
  lda H_R
  cmp ROWS
  bcc row
  ldx XS
  rts
END-CODE
CODE H_BREAK_WEB
  stx XS
  lda H_X
  ldy H_X+1
  jsr PIXEL_CELL
  sta H_WCOL
  lda H_Y
  ldy H_Y+1
  jsr PIXEL_CELL
  sta H_WROW
  ldx #0
loop:
  cpx H_WEBCOUNT
  beq new
  lda H_WEBREC,x
  cmp H_WCOL
  bne next
  lda H_WEBREC+1,x
  cmp H_WROW
  bne next
  dec H_WEBREC+2,x
  lda H_WEBREC+2,x
  cmp #1
  bne done
  lda H_WCOL
  ldy H_WROW
  jsr H_TILEXY
  ldy H_WCOL
  lda #0
  sta (KINDPTR),y
  jsr GRID_DIRTY
  lda #1
  sta $70D9
window:
  lda H_WROW
  sec
  sbc H_WIN_ROW
  cmp #4
  bcs done
  asl a
  asl a
  sta TEMP
  lda H_WCOL
  sec
  sbc H_WIN_COL
  cmp #4
  bcs done
  clc
  adc TEMP
  tay
  lda #0
  sta H_WINDOW,y
  jmp done
next: inx
  inx
  inx
  jmp loop
new:
  cpx #96
  bcs done
  lda H_WCOL
  sta H_WEBREC,x
  lda H_WROW
  sta H_WEBREC+1,x
  lda #11
  sta H_WEBREC+2,x
  inx
  inx
  inx
  stx H_WEBCOUNT
done: ldx XS
  rts
END-CODE

\ characterStepEvent.gml:133-177, button acceleration.
CODE H_IS_GROUND \ carry clear for ground state
  lda H_STATE
  sec
  sbc #10
  cmp #4
  rts
END-CODE
CODE H_IS_AIR \ carry clear for jump/fall
  lda H_STATE
  sec
  sbc #15
  cmp #2
  rts
END-CODE
CODE H_VX_TINY \ carry clear when abs(vx)<26
  lda H_VX+1
  beq positive
  cmp #255
  bne no
  lda H_VX
  cmp #231
  bcc no
  clc
  rts
positive: lda H_VX
  cmp #26
  rts
no: sec
  rts
END-CODE
CODE H_MULVX
  sta H_MULCOEF
  lda H_VX
  ldy H_VX+1
  jmp H_MUL_CORE
END-CODE
CODE H_MULVY
  sta H_MULCOEF
  lda H_VY
  ldy H_VY+1
  jmp H_MUL_CORE
END-CODE
CODE H_KEYS
  lda H_PAD
  eor #255
  and H_INPUT
  sta H_PRESSED
  lda H_INPUT
  eor #255
  and H_PAD
  sta H_RELEASE
  lda H_INPUT
  and #128
  beq nojump
  lda #255
nojump: sta H_JUMP
  sta H_JUMP+1
  lda H_PRESSED
  and #128
  beq nopress
  lda #255
nopress: sta H_JP
  sta H_JP+1
  lda H_CANTJUMP
  ora H_CANTJUMP+1
  beq left
  lda H_CANTJUMP
  bne cantlo
  dec H_CANTJUMP+1
cantlo: dec H_CANTJUMP
  lda #0
  sta H_JUMP
  sta H_JUMP+1
  sta H_JP
  sta H_JP+1
left: lda H_INPUT
  and #2
  beq leftzero
  inc H_LEFTHELD
  bne right
  inc H_LEFTHELD+1
  jmp right
leftzero: lda #0
  sta H_LEFTHELD
  sta H_LEFTHELD+1
right: lda H_INPUT
  and #1
  beq rightzero
  inc H_RIGHTHELD
  bne run
  inc H_RIGHTHELD+1
  jmp run
rightzero: lda #0
  sta H_RIGHTHELD
  sta H_RIGHTHELD+1
run: lda H_INPUT
  and #64
  beq runzero
  lda H_WHIPPING
  ora H_WHIPPING+1
  bne runzero
  lda #255
  sta H_RUN
  sta H_RUN+1
  lda H_INPUT
  and #3
  beq heldzero
  inc H_RUNHELD
  bne done
  inc H_RUNHELD+1
  rts
runzero: lda #0
  sta H_RUN
  sta H_RUN+1
heldzero: lda #0
  sta H_RUNHELD
  sta H_RUNHELD+1
done: rts
END-CODE
CODE H_AXES
  lda H_STATE
  cmp #14
  beq done
  cmp #23
  beq done
  lda H_RELEASE
  and #2
  beq releaseR
  jsr H_VX_TINY
  bcs releaseR
  lda H_AX
  sec
  sbc #128
  sta H_AX
  bcs releaseR
  dec H_AX+1
releaseR:
  lda H_RELEASE
  and #1
  beq direction
  jsr H_VX_TINY
  bcs direction
  lda H_AX
  clc
  adc #128
  sta H_AX
  bcc direction
  inc H_AX+1
direction:
  lda H_INPUT
  and #3
  cmp #2
  bne right
  lda H_COL
  bmi pushleft
  lda H_LEFTHELD+1
  bne leftheld
  lda H_LEFTHELD
  cmp #3
  bcc faceleft
leftheld:
  lda H_FACE+1
  bmi accelL
  jsr H_VX_TINY
  bcs faceleft
accelL:
  lda H_AX+1
  sec
  sbc #3
  sta H_AX+1
  jmp faceleft
pushleft:
  jsr H_IS_GROUND
  bcs faceleft
  lda H_STATE
  cmp #12
  beq faceleft
  dec H_AX+1
  lda H_PUSH
  clc
  adc #10
  sta H_PUSH
faceleft:
  lda #255
  sta H_FACE
  sta H_FACE+1
  rts
right:
  cmp #1
  bne done
  lda H_COL+1
  bne pushright
  lda H_COL
  bmi rightheld
  lda H_RIGHTHELD+1
  bne rightheld
  lda H_RIGHTHELD
  cmp #3
  bcc faceright
rightheld:
  lda H_FACE+1
  bpl accelR
  jsr H_VX_TINY
  bcs faceright
accelR:
  lda H_AX+1
  clc
  adc #3
  sta H_AX+1
  jmp faceright
pushright:
  jsr H_IS_GROUND
  bcs faceright
  lda H_STATE
  cmp #12
  beq faceright
  inc H_AX+1
  lda H_PUSH
  clc
  adc #10
  sta H_PUSH
faceright:
  lda #1
  sta H_FACE
  lda #0
  sta H_FACE+1
done: rts
END-CODE
CODE H_POINT_REG \ Signed dx=A, dy=Y, mask=H_TEST_MASK.
  sta H_N
  sty H_N+1
  ldy #0
  cmp #0
  bpl dx
  dey
dx: lda H_X
  clc
  adc H_N
  sta BOX
  tya
  adc H_X+1
  sta BOX+1
  lda H_N+1
  ldy #0
  cmp #0
  bpl dy
  dey
dy: lda H_Y
  clc
  adc H_N+1
  sta BOX+2
  tya
  adc H_Y+1
  sta BOX+3
  jmp H_POINT_AT
END-CODE
CODE H_ALIGN_X
  lda H_HITX
  clc
  adc #8
  sta H_X
  lda H_HITX+1
  adc #0
  sta H_X+1
  rts
END-CODE
CODE H_STOP_NATIVE
  lda #0
  .rep 8
  sta H_VX+I
  .end
  rts
END-CODE
\ H8c equipment helpers. Called only on the relevant motion paths.
CODE H_GEAR_DISARM
  lda H_GEAR_LO
  and #24
  beq done
  lda H_FLIGHT
  and #HF_PARA_OPEN
  sta H_FLIGHT
done: rts
END-CODE
CODE H_GEAR_WALK_OFF
  lda H_GEAR_LO
  and #24
  beq gloves
  lda H_FLIGHT
  ora #HF_ARMED
  sta H_FLIGHT
gloves: lda H_GEAR_LO
  and #HG_GLOVES
  beq done
  lda #5
  sta H_HANG
done: rts
END-CODE
CODE H_GEAR_ARM
  jsr H_IS_GROUND
  bcc ground
  jsr H_IS_AIR
  bcs done
  lda H_RELEASE
  bpl done
  lda H_FLIGHT
  ora #HF_ARMED
  sta H_FLIGHT
done: rts
ground: jmp H_GEAR_DISARM
END-CODE
CODE H_GEAR_JUMP \ A = 0 ordinary, 1 cape toggle, 2 jet thrust
  lda H_FLIGHT
  and #HF_ARMED
  beq no
  jsr H_IS_AIR
  bcs no
  lda H_GEAR_LO
  and #HG_CAPE
  beq jet
  lda H_JP
  beq jet
  lda H_FLIGHT
  eor #HF_CAPE_OPEN
  sta H_FLIGHT
  lda #1
  rts
jet: lda H_GEAR_LO
  and #HG_JET
  beq no
  lda H_JUMP
  beq no
  lda H_FUEL
  beq no
  dec H_FUEL
  lda H_AY+1
  sec
  sbc #2
  sta H_AY+1
  lda #255
  sta H_VY+1
  lda #0
  sta H_VY
  sta H_GRAV
  sta H_GRAV+1
  sta H_RELEASED
  sta H_RELEASED+1
  sta H_JTIME+1
  lda #1
  sta H_JTIME
  lda #15
  sta H_STATE
  lda #2
  rts
no: lda #0
  rts
END-CODE
CODE H_GEAR_SPRING
  lda #2
  sta H_MULCOEF
  lda H_AY
  ldy H_AY+1
  jsr H_MUL_CORE
  clc
  adc H_AY
  sta H_AY
  tya
  adc H_AY+1
  sta H_AY+1
  rts
END-CODE
CODE H_GEAR_FALL \ Carry set if the parachute opened and reset the fall.
  lda H_GEAR_LO
  and #HG_JET
  beq canopy
  jsr H_IS_GROUND
  bcs canopy
  lda #50
  sta H_FUEL
canopy: lda H_FLIGHT
  and #3
  beq falling
  lda #0
  sta H_FALL
  sta H_FALL+1
falling: lda H_VY+1
  bmi close
  ora H_VY
  beq close
  lda H_STATE
  cmp #14
  beq close
  lda H_GEAR_LO
  and #HG_PARA
  beq no
  lda H_STUN
  bne no
  lda H_FALL+1
  bne clearance
  lda H_FALL
  cmp #14
  bcc no
clearance:
  lda #1
  sta H_TEST_MASK
  lda #0
  ldy #32
  jsr H_POINT_REG
  bne no
  lda H_FALL+1
  bne clearimpact
  lda H_FALL
  cmp #16
  bcc open
clearimpact: lda #0
  sta H_WALLHURT
  sta H_WALLHURT+1
open:
  lda H_GEAR_LO
  and #223
  sta H_GEAR_LO
  lda H_FLIGHT
  ora #HF_PARA_OPEN
  sta H_FLIGHT
  lda #0
  sta H_FALL
  sta H_FALL+1
  sec
  rts
close: lda H_FLIGHT
  and #253
  sta H_FLIGHT
no: clc
  rts
END-CODE
CODE HERO-GEAR-SYNC \ MSPIKES is nonzero for spike-shoe stomps.
  lda H_GEAR_LO
  and #HG_SPIKES
  sta $70DF
  rts
END-CODE
\ End H8c equipment helpers.
CODE H_LADDER_INPUT
  lda H_STATE
  cmp #14
  beq climbing
  lda H_LADDER
  beq done
  dec H_LADDER
  rts
climbing:
  jsr H_GEAR_DISARM
  lda #10
  sta H_LADDER
  lda #4
  sta H_TEST_MASK
  lda #0
  tay
  jsr H_POINT_REG
  beq facing
  jsr H_ALIGN_X
facing:
  lda H_INPUT
  and #2
  beq right
  lda #255
  sta H_FACE
  sta H_FACE+1
  bne direction
right:
  lda H_INPUT
  and #1
  beq direction
  sta H_FACE
  lda #0
  sta H_FACE+1
direction:
  lda H_INPUT
  and #8
  beq down
  lda #12
  sta H_TEST_MASK
  lda #0
  ldy #248
  jsr H_POINT_REG
  beq down
  lda H_AY
  sec
  sbc #154
  sta H_AY
  bcs jump
  dec H_AY+1
  jmp jump
down:
  lda H_INPUT
  and #4
  beq jump
  lda #12
  sta H_TEST_MASK
  lda #0
  ldy #8
  jsr H_POINT_REG
  beq fall
  lda H_AY
  clc
  adc #154
  sta H_AY
  bcc bottom
  inc H_AY+1
  jmp bottom
fall: lda #16
  sta H_STATE
bottom:
  lda H_COL
  and #8
  beq jump
  lda #10
  sta H_STATE
jump:
  lda H_JP
  beq done
  lda H_WHIPPING
  bne done
  lda #0
  sta H_VX
  lda H_INPUT
  and #2
  beq rightjump
  lda #252
  bne setvx
rightjump:
  lda H_INPUT
  and #1
  beq setvx
  lda #4
setvx: sta H_VX+1
  lda H_AY+1
  sec
  sbc #4
  sta H_AY+1
  lda #15
  sta H_STATE
  lda #0
  sta H_RELEASED
  sta H_RELEASED+1
  sta H_JTIME
  sta H_JTIME+1
  lda #5
  sta H_LADDER
done: rts
END-CODE
CODE H_LAND
  lda H_COL
  and #8
  bne contact
  lda H_COL
  and #48
  cmp #32
  bne no_contact
contact: lda #1
  bne store
no_contact: lda #0
store: sta H_CONTACT
  lda H_STATE
  sec
  sbc #15
  cmp #2
  bcs clear_vertical
  lda H_AY
  clc
  adc H_GRAV
  sta H_AY
  lda H_AY+1
  adc H_GRAV+1
  sta H_AY+1
  lda H_CONTACT
  beq clear_vertical
  lda H_VY+1
  bmi clear_vertical
  lda #0
  sta H_VY
  sta H_VY+1
  sta H_AY
  sta H_AY+1
  lda #11
  sta H_STATE
clear_vertical:
  lda H_COL
  and #16
  bne walk_off
  lda H_COL
  and #40
  beq walk_off
  lda #0
  sta H_VY
  sta H_VY+1
walk_off:
  lda H_CONTACT
  bne ceiling
  jsr H_IS_GROUND
  bcs ceiling
  lda #16
  sta H_STATE
  inc H_AY+1
  lda H_GEAR_LO
  and #26
  beq ceiling
  jsr H_GEAR_WALK_OFF
ceiling:
  lda H_COL
  and #4
  beq wall
  lda H_STATE
  cmp #15
  bne wall
  lda #1
  jsr H_MULVY
  sta H_VY
  sty H_VY+1
  cpy #128
  bcc wall
  lda #0
  sec
  sbc H_VY
  sta H_VY
  lda #0
  sbc H_VY+1
  sta H_VY+1
wall:
  lda H_FACE+1
  bmi left
  lda H_COL
  and #2
  bne stop
  rts
left: lda H_COL
  and #1
  beq done
stop: lda #0
  sta H_VX
  sta H_VX+1
done: rts
END-CODE
CODE H_CENTER_FLAGS \ web flag at hero origin, skip a window with no webs.
  lda H_WIN_SAFE
  beq lookup
  lda H_WIN_OR
  and #32
  bne lookup
  rts
lookup: lda H_X
  ldy H_X+1
  jsr PIXEL_CELL
  pha
  lda H_Y
  ldy H_Y+1
  jsr PIXEL_CELL
  tay
  pla
  jmp H_FLAG_AT
END-CODE
CODE H_ABSVX \ A,Y = magnitude of vx
  lda H_VX
  ldy H_VX+1
  bpl done
  sec
  lda #0
  sbc H_VX
  pha
  lda #0
  sbc H_VX+1
  tay
  pla
done: rts
END-CODE
CODE H_AX_WITH_VX \ coefficient in A
  jsr H_MULVX
  clc
  adc H_AX
  sta H_AX
  tya
  adc H_AX+1
  sta H_AX+1
  rts
END-CODE
CODE H_JUMP_INPUT_NATIVE
  lda H_GEAR_LO
  and #24
  bne flight
plain:
  lda H_JP
  beq clock
checkweb:
  jsr H_CENTER_FLAGS
  and #32
  beq notweb
  jsr H_BREAK_WEB
\ L+ stroke:
  lda H_AY+1
  sec
  sbc #4
  sta H_AY+1
  lda H_VY+1
  sec
  sbc #3
  sta H_VY+1
  lda #2
  jsr H_AX_WITH_VX
  lda #15
  sta H_STATE
  jmp reset
flight: jsr H_GEAR_ARM
  lda H_JP
  bne checkweb
  jsr H_GEAR_JUMP
  cmp #2
  beq looking
  jmp clock
notweb:
  \ L+ lda HL_COL
  \ L+ and #16
  \ L+ bne stroke
  lda H_GEAR_LO
  and #24
  beq ground
  jsr H_GEAR_JUMP
  cmp #2
  beq looking
  cmp #1
  beq clock
ground:
  jsr H_IS_GROUND
  bcs clock
  lda H_FALL
  ora H_FALL+1
  bne clock
  lda H_AY+1
  sec
  sbc #4
  sta H_AY+1
  jsr H_ABSVX
  cpy #3
  bcc half
  bne twice
  cmp #0
  beq half
twice: lda #7
  bne jumpmul
half: lda #2
jumpmul: jsr H_AX_WITH_VX
  lda H_GEAR_LO
  and #HG_SPRING
  beq sprung
  jsr H_GEAR_SPRING
sprung:
  lda #0
  sta H_PUSH
  sta H_PUSH+1
  lda #16
  sta H_STATE
reset: lda #0
  sta H_RELEASED
  sta H_RELEASED+1
  sta H_JTIME
  sta H_JTIME+1
clock:
  lda H_JTIME
  cmp #10
  bcs released
  inc H_JTIME
released:
  lda H_JUMP
  bne check_release
  lda #1
  sta H_RELEASED
check_release:
  lda H_RELEASED
  beq gravity
  lda #10
  sta H_JTIME
gravity:
  ldy H_JTIME
  lda H_STATE
  cmp #23              \ no gravity in the first step after a hang: characterStepEvent.gml 380, 411-536
  bne weight
  ldy #0
weight: lda H_GRAV_LO,y
  sta H_GRAV
  lda H_GRAV_HI,y
  sta H_GRAV+1
looking:
  lda H_INPUT
  and #8
  beq notup
  jsr H_IS_GROUND
  bcs done
  lda H_COL
  and #64
  bne done
  lda H_VX
  ora H_VX+1
  ora H_AX
  ora H_AX+1
  bne done
  lda #13
  sta H_STATE
  rts
notup:
  lda H_STATE
  cmp #13
  bne done
  lda #10
  sta H_STATE
done: rts
END-CODE
: H_JUMP-INPUT H_JUMP_INPUT_NATIVE ;
CODE H_SNAP_Y \ to 8; from the middle between two lines to a multiple of 16, as move_snap
  lda H_Y
  and #8
  cmp #8
  lda H_Y
  adc #3
  bcc snap
  inc H_Y+1
snap: and #248
  sta H_Y
  rts
END-CODE
CODE H_HANG_DIR \ select ledge probe dx in H_DIR
  lda #0
  sta H_DIR
  lda H_INPUT
  and #1
  beq left
  lda H_COL
  and #2
  beq left
  lda #9
  sta H_DIR
  rts
left:
  lda H_INPUT
  and #2
  beq done
  lda H_COL
  and #1
  beq done
  lda #247
  sta H_DIR
done: rts
END-CODE
CODE H_LEDGE_TWO \ the two adjacent ledge pixels, dx=H_DIR, dy=-6..-5
  lda H_DIR
  ldy #0
  cmp #0
  bpl dx
  dey
dx: clc
  adc H_X
  sta BOX
  tya
  adc H_X+1
  sta BOX+1
  lda H_Y
  sec
  sbc #6
  sta BOX+2
  lda H_Y+1
  sbc #0
  sta BOX+3
  lda #1
  sta BOXSIZE
  lda #2
  sta BOXSIZE+2
  lda BOX
  ldy BOX+1
  jsr PIXEL_CELL
  sta H_C
  lda BOX+2
  ldy BOX+3
  jsr PIXEL_CELL
  sta H_R0
  sta H_R1
  lda BOX+2
  and #15
  cmp #15
  bne read
  inc H_R1
read:
  jsr H_COLUMN_FLAGS
  \ L+ jsr HL_SOLID
  and #1
  bne hit
  lda H_NEARCOUNT
  cmp #255
  beq fallback
  jmp H_SWEEP_MOVABLE
fallback:
  stx XS
  lda #1
  sta H_TEST_MASK
  lda #0
  sta H_MODE
  lda #255
  sta H_IGNORE
  jsr H_QUERY
  ldx XS
  lda H_HIT
hit: rts
END-CODE
CODE H_HANG_INPUT
  lda H_COL
  and #4
  bne count
  lda H_HANG
  bne count
  lda H_Y+1
  bne ground
  lda H_Y
  cmp #17
  bcc count
ground: lda H_STATE
  sec
  sbc #10
  cmp #4
  bcc count
  jsr H_HANG_DIR
  lda H_DIR
  beq arrow
  \ L+ jsr HL_TREE
  \ L+ bcs ledge
  lda #1
  sta H_TEST_MASK
  lda H_GEAR_LO
  and #HG_GLOVES
  beq ordinaryledge
  lda H_VY+1
  bmi ordinaryledge
  ora H_VY
  bne ledge
ordinaryledge:
  lda #0
  ldy #9
  jsr H_POINT_REG
  bne arrow
  lda H_DIR
  ldy #247
  jsr H_POINT_REG
  bne arrow
ledge:
  jsr H_LEDGE_TWO
  beq arrow
  jsr H_SNAP_Y
  jsr H_HANG_ON
arrow: jsr H_ARROW_HANG
count:
  lda H_HANG
  beq check
  dec H_HANG
check:
  lda H_STATE
  cmp #23
  bne done
  jsr H_GEAR_DISARM
  lda H_JP
  beq side
  lda H_INPUT
  and #4
  bne drop
  lda H_FACE+1
  bmi leftface
  lda H_INPUT
  and #2
  bne depart
  jmp jump
leftface:
  lda H_INPUT
  and #1
  bne depart
jump:
  lda #15
  sta H_STATE
  lda H_AY+1
  sec
  sbc #4
  sta H_AY+1
  lda H_FACE+1
  bmi jumpr
  lda H_X
  sec
  sbc #2
  sta H_X
  bcs timer
  dec H_X+1
  jmp timer
jumpr:
  lda H_X
  clc
  adc #2
  sta H_X
  bcc timer
  inc H_X+1
timer: lda #3
  sta H_HANG
  jmp side
depart: lda #3
  bne fall
drop: lda H_GEAR_LO
  and #HG_GLOVES
  beq barehands
  lda #10
  bne fall
barehands: lda #5
fall:
  sta H_HANG
  lda #16
  sta H_STATE
  dec H_AY+1
side:
  \ The hang reaches one pixel past the usual collision face.
  stx XS
  jsr H_BODY
  jsr H_BODYBOX
  lda H_FACE+1
  bmi checkleft
  lda H_HALF
  clc
  adc #1
  sta TEMP
  lda H_X
  clc
  adc TEMP
  sta BOX
  lda H_X+1
  adc #0
  sta BOX+1
  jmp line
checkleft:
  lda BOX
  sec
  sbc #2
  sta BOX
  lda BOX+1
  sbc #0
  sta BOX+1
line: lda #1
  sta BOXSIZE
  sta H_TEST_MASK
  lda #0
  sta H_MODE
  lda #255
  sta H_IGNORE
  lda BOX
  ldy BOX+1
  jsr PIXEL_CELL
  sta H_C
  lda BOX+2
  ldy BOX+3
  jsr PIXEL_CELL
  sta H_R0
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
  jsr H_COLUMN_FLAGS
  \ L+ jsr HL_SOLID
  and #1
  bne done
  lda H_NEARCOUNT
  cmp #255
  beq general
  jsr H_SWEEP_MOVABLE
  bne done
  beq lost
general: jsr H_QUERY
  ldx XS
  lda H_HIT
  bne done
lost:
  lda #16
  sta H_STATE
  dec H_AY+1
  lda #4
  sta H_HANG
done: rts
END-CODE
CODE H_ALIGNED_HIT \ carry clear if the hero is within 3 pixels of ladder centre.
  lda H_HITX
  clc
  adc #8
  sta H_FREE
  lda H_HITX+1
  adc #0
  sta H_FREE+1
  lda H_X
  sec
  sbc H_FREE
  cmp #4
  bcc yes
  cmp #253
  bcc no
yes: clc
  rts
no: sec
  rts
END-CODE
CODE H_REAL_LADDER \ dy=Y: a ladder or a rope over his middle, not the top cell of a ladder -> A
  lda #4
  sta H_TEST_MASK
  lda #0
  jsr H_POINT_REG
  beq done
  lda H_C
  ldy H_R
  jsr H_FLAG_AT
  and #8
  beq hit
  lda #0
  sta H_HIT
  lda H_ROPECOUNT
  beq done
  stx XS
  jsr H_ROPE_HIT
  ldx XS
hit: lda H_HIT
done: rts
END-CODE
CODE H_ENTER_HIT
  jsr H_ALIGN_X
  jsr H_STOP_NATIVE
  lda #14
  sta H_STATE
  rts
END-CODE
CODE H_DUCK_BEGIN ( -- rare platform descent flag )
  lda H_INPUT
  and #4
  beq no
  lda H_WHIPPING
  bne no
  jsr H_IS_GROUND
  bcs no
  lda H_COL
  and #8
  beq platform
  lda #12
  sta H_STATE
  jmp no
platform:
  lda H_COL
  and #32
  bne yes
no: lda #0
  rts
yes: lda #255
  rts
END-CODE
CODE H_DUCK_PLATFORM
  lda #0
  sta H_FALL
  sta H_FALL+1
  ldy #16
  jsr H_REAL_LADDER
  beq fall
  jsr H_ALIGNED_HIT
  bcs done
  jmp H_ENTER_HIT
fall: inc H_Y
  bne state
  inc H_Y+1
state: lda #16
  sta H_STATE
  inc H_AY+1
done: rts
END-CODE
CODE H_BOUNDS_STATE
  lda H_INPUT
  and #4
  bne still
  lda H_STATE
  cmp #12
  bne still
  lda #10
  sta H_STATE
  lda #0
  sta H_AX
  sta H_AX+1
  sta H_VX
  sta H_VX+1
still:
  lda H_STATE
  cmp #11
  bne accelerate
  lda H_VX
  ora H_VX+1
  ora H_AX
  ora H_AX+1
  bne vertical
  lda #10
  sta H_STATE
  jmp vertical
accelerate:
  cmp #10
  bne vertical
  lda H_AX
  ora H_AX+1
  beq vertical
  lda #11
  sta H_STATE
vertical:
  lda #8
  sta H_TOP
  lda #5
  sta H_HALF
  jsr H_IS_AIR
  bcs done
  lda H_VY+1
  bmi rising
  ora H_VY
  beq done
  lda #16
  sta H_STATE
  lda #6
  sta H_TOP
  rts
rising: lda #15
  sta H_STATE
done: rts
END-CODE
CODE H_LADDER_ENTRY
  lda H_WIN_SAFE
  beq timer
  lda H_WIN_OR
  and #4
  bne timer
  lda H_ROPECOUNT
  beq done
timer: lda H_LADDER
  bne done
  lda H_INPUT
  and #12
  beq done
  and #8
  bne probe
  jsr H_IS_GROUND
  bcs done
  lda H_VX
  ora H_VX+1
  bne done
probe:
  ldy #248
  jsr H_REAL_LADDER
  sta H_POINTLADDER+1  \ a ladder 8 above his middle
  bne above
  ldy #255
  jsr H_REAL_LADDER
  beq done
above:
  jsr H_ALIGNED_HIT
  bcs done
  lda H_HITY
  sta H_BLK
  lda H_HITY+1
  sta H_BLK+1
  lda #12
  sta H_TEST_MASK
  lda #0
  tay
  jsr H_POINT_REG
  sta H_POINTLADDER
  lda H_INPUT
  and #8
  beq down
  lda H_POINTLADDER
  bne enter
  lda H_POINTLADDER+1
  beq done
  jsr H_IS_AIR
  bcc enter
  rts
down:
  lda H_POINTLADDER
  beq done
  jsr H_IS_GROUND
  bcs done
  lda H_VX
  ora H_VX+1
  bne done
  lda #8
  sta H_TEST_MASK
  lda #0
  ldy #9
  jsr H_POINT_REG
  beq done
  \ L+ bit HL_F            \ no branch, no leaves
  \ L+ bvs done
enter:
  lda H_POINTLADDER
  bne align
  lda H_BLK
  clc
  adc #14
  sta H_Y
  lda H_BLK+1
  adc #0
  sta H_Y+1
align:
  lda H_FREE
  sta H_X
  lda H_FREE+1
  sta H_X+1
  jsr H_STOP_NATIVE
  lda #14
  sta H_STATE
done: rts
END-CODE
CODE H_DUCK_INPUT
  jsr H_DUCK_BEGIN
  beq bounds
  jsr H_DUCK_PLATFORM
bounds: jsr H_BOUNDS_STATE
  jmp H_LADDER_ENTRY
END-CODE
CODE H_P9 \ solid point at dx=A, dy=9.
  ldy #1
  sty H_TEST_MASK
  ldy #9
  jmp H_POINT_REG
END-CODE
CODE H_FRICTION
  lda #3
  sta H_XF
  lda #6
  sta H_YF
  lda H_STATE
  cmp #14
  bne run
  lda #3
  sta H_YF
  jmp ground
run:
  lda H_RUN
  beq duck
  jsr H_IS_GROUND
  bcs duck
  lda H_RUNHELD+1
  bne direction
  lda H_RUNHELD
  cmp #10
  bcc duck
direction:
  lda H_INPUT
  and #3
  beq duck
  and #2
  beq accelerateR
  lda H_VX
  sec
  sbc #26
  sta H_VX
  bcs fast
  dec H_VX+1
  jmp fast
accelerateR:
  lda H_VX
  clc
  adc #26
  sta H_VX
  bcc fast
  inc H_VX+1
fast: lda #6
  sta H_LIMIT+1
  lda #0
  sta H_LIMIT
  lda #5
  sta H_XF
  jmp web
duck:
  lda H_STATE
  cmp #12
  bne air
  jsr H_ABSVX
  cpy #2
  bcc ducklimit
  lda H_INPUT          \ down to run: characterStepEvent.gml 708-719
  and #3
  bne direction
  lda #4
  jsr H_MULVX
  cpy #128
  bcs duckstop
  cpy #0
  bne duckstore
  cmp #128
  bcs duckstore
duckstop: lda #0
  tay
duckstore: sta H_VX
  sty H_VX+1
ducklimit:
  lda #0
  sta H_XF
  sta H_LIMIT
  lda #3
  sta H_LIMIT+1
  jmp web
air:
  lda H_STATE
  sec
  sbc #15
  cmp #2
  bcs web
  lda #4
  sta H_XF
web:
  jsr H_CENTER_FLAGS \ L-
  \ L+ jsr HL_FLUID
  and #32
  beq ground
  lda #0
  sta H_XF
  sta H_YF
  sta H_FALL
  sta H_FALL+1
ground:
  \ L+ jsr HL_SLIP
  lda H_STATE
  sec
  sbc #10
  cmp #4
  bcs flip
  lda H_STATE
  cmp #11
  bne pushzero
  \ Left bit is pad 2 but contact 1; tests are distinct below.
  lda H_INPUT
  and #2
  beq pushR
  lda H_COL
  and #1
  bne pushinc
pushR:
  lda H_INPUT
  and #1
  beq pushzero
  lda H_COL
  and #2
  beq pushzero
pushinc: inc H_PUSH
  jmp walklimit
pushzero:
  lda #0
  sta H_PUSH
  sta H_PUSH+1
walklimit:
  lda H_JUMP
  ora H_RUN
  bne fliptest
  lda H_INPUT
  and #4
  bne fliptest
  lda #0
  sta H_LIMIT
  lda #3
  sta H_LIMIT+1
fliptest:
  lda H_STATE
  cmp #12
  bne flip
  jsr H_ABSVX
  cpy #3
  bcs flip
  lda H_FACE+1
  bmi fl
  lda H_INPUT
  and #1
  jmp directionok
fl: lda H_INPUT
  and #2
directionok:
  beq flip
  lda #0
  jsr H_P9
  beq flip
  lda H_FACE
  jsr H_P9
  bne flip
  lda #24
  sta H_STATE
  lda #11
  sta H_DUCKFRAMES
flip:
  lda H_STATE
  cmp #24
  bne clamp
  lda H_PREVX
  sta H_X
  lda H_PREVX+1
  sta H_X+1
  lda H_PREVY
  sta H_Y
  lda H_PREVY+1
  sta H_Y+1
  lda #0
  .rep 8
  sta H_VX+I
  .end
  sta H_GRAV
  sta H_GRAV+1
clamp:
  lda H_FLIGHT
  and #3
  beq pushclamp
  lda #2
  sta H_YF
pushclamp:
  lda H_PUSH
  cmp #101
  bcc done
  lda #100
  sta H_PUSH
done: rts
END-CODE
CODE H_CLAMP_REG \ signed A,Y against positive H_N
  sty H_MULSIGN
  cpy #128
  bcc positive
  sta H_MULL
  sec
  lda #0
  sbc H_MULL
  pha
  lda #0
  sbc H_MULSIGN
  tay
  pla
positive:
  cpy H_N+1
  bcc restore
  bne limit
  cmp H_N
  bcc restore
limit: lda H_N
  ldy H_N+1
restore:
  bit H_MULSIGN
  bpl done
  sta H_MULL
  sty H_MULH
  lda #0
  sec
  sbc H_MULL
  pha
  lda #0
  sbc H_MULH
  tay
  pla
done: rts
END-CODE
CODE H_MUL_REG
  jmp H_MUL_CORE
END-CODE
CODE H_SNAP_TINY \ A,Y output, zero if abs<26
  cpy #0
  bne negative
  cmp #26
  bcs done
  lda #0
  rts
negative:
  cpy #255
  bne done
  cmp #231
  bcc done
  lda #0
  tay
done: rts
END-CODE
CODE H_APPLY
  lda #0
  sta H_N
  lda #9
  sta H_N+1
  lda H_AX
  ldy H_AX+1
  jsr H_CLAMP_REG
  clc
  adc H_VX
  pha
  tya
  adc H_VX+1
  tay
  lda H_XF
  sta H_MULCOEF
  pla
  jsr H_MUL_REG
  pha
  lda H_LIMIT
  sta H_N
  lda H_LIMIT+1
  sta H_N+1
  pla
  jsr H_CLAMP_REG
  jsr H_SNAP_TINY
  sta H_VX
  sty H_VX+1
  lda #0
  sta H_N
  lda #6
  sta H_N+1
  lda H_AY
  ldy H_AY+1
  jsr H_CLAMP_REG
  clc
  adc H_VY
  pha
  tya
  adc H_VY+1
  tay
  lda H_YF
  sta H_MULCOEF
  pla
  jsr H_MUL_REG \ L-
  \ L+ jsr HL_MULY
  pha
  lda #0
  sta H_N
  lda #10
  sta H_N+1
  pla
  jsr H_CLAMP_REG
  jsr H_SNAP_TINY
  sta H_VY
  sty H_VY+1
  lda #0
  sta H_AX
  sta H_AX+1
  sta H_AY
  sta H_AY+1
  rts
END-CODE
CODE H_AFTER_MOVE
  lda H_STATE
  sta H_PREVSTATE
  lda #8
  sta H_TOP
  lda H_STATE
  sec
  sbc #10
  cmp #4
  bcs narrow
  jsr H_ABSVX
  cpy #4
  bcc narrow
  lda #8
  bne save
narrow: lda #5
save: sta H_HALF
  rts
END-CODE
CODE H_INTEGRATE
  jsr H_APPLY
  lda H_INPUT
  and #4
  sta H_POINTLADDER     \ stays while he is stunned
  lda H_VX
  ora H_VX+1
  ora H_VY
  ora H_VY+1
  beq finish
  jsr H_MOVE
finish: jmp H_AFTER_MOVE
END-CODE
CODE H_SAVE_PREV
  lda H_X
  sta H_PREVX
  lda H_X+1
  sta H_PREVX+1
  lda H_Y
  sta H_PREVY
  lda H_Y+1
  sta H_PREVY+1
  rts
END-CODE
CODE H_NORMAL
  jsr H_KEYS
  jsr H_COLS
  \ L+ jsr HL_AROUND
  jsr H_SAVE_PREV
  jsr H_AXES
  jsr H_LADDER_INPUT
  jsr H_LAND
  jsr H_JUMP_INPUT_NATIVE
  jsr H_HANG_INPUT
  jsr H_DUCK_INPUT
  jsr H_FRICTION
  jmp H_INTEGRATE
END-CODE
CODE H_FALL_DAMAGE_NATIVE
  lda H_GEAR_LO
  and #48
  ora H_FLIGHT
  beq ordinary
  jsr H_GEAR_FALL
  bcs done
ordinary:
  lda H_VY+1
  bmi land
  ora H_VY
  beq land
  lda H_STATE
  cmp #14
  beq land
  inc H_FALL
  bne impact
  inc H_FALL+1
impact: lda H_WALLHURT
  ora H_WALLHURT+1
  beq done
  lda H_FALL+1
  bne clearimpact
  lda H_FALL
  cmp #17
  bcc done
clearimpact: lda #0
  sta H_WALLHURT
  sta H_WALLHURT+1
  rts
land:
  jsr H_IS_GROUND
  bcs clear
  \ L+ jsr HL_SPRUNG
  \ L+ bcs clear
  lda H_FALL+1
  bne ten
  lda H_FALL
  cmp #17
  bcc clear
  cmp #33
  bcc one
  cmp #49
  bcc two
ten: lda #10
  bne damage
two: lda #2
  bne damage
one: lda #1
damage:
  sta H_N
  inc FX_DUST
  lda H_HP
  sec
  sbc H_N
  sta H_HP
  lda H_HP+1
  sbc #0
  sta H_HP+1
  bmi dead
  ora H_HP
  bne alive
dead: lda #1
  sta H_DEAD
alive:
  lda #1
  sta H_STUN
  sta H_BOUNCED
  lda H_STIMER
  clc
  adc #60
  sta H_STIMER
  bcc velocity
  inc H_STIMER+1
velocity:
  lda #0
  sta H_VY
  lda #$FD
  sta H_VY+1
clear:
  lda #0
  sta H_FALL
  sta H_FALL+1
done: rts
END-CODE
: H_FALL-DAMAGE H_FALL_DAMAGE_NATIVE ;
CODE H_STUN_STATE
  lda #10
  sta H_STATE
  lda H_BOUNCED
  beq gravity
  inc H_VY+1
  jmp contacts
gravity:
  lda H_VY
  clc
  adc #154
  sta H_VY
  bcc contacts
  inc H_VY+1
contacts:
  jsr H_COLS
  lda H_COL
  and #4
  beq side
  lda H_VY+1
  bpl side
  lda #4
  jsr H_MULVY
  sta H_VY
  sty H_VY+1
  lda #0
  sec
  sbc H_VY
  sta H_VY
  lda #0
  sbc H_VY+1
  sta H_VY+1
side:
  lda H_COL
  and #3
  beq bottom
  lda #2
  jsr H_MULVX
  sta H_VX
  sty H_VX+1
  lda #0
  sec
  sbc H_VX
  sta H_VX
  lda #0
  sbc H_VX+1
  sta H_VX+1
bottom:
  lda H_COL
  and #40
  bne ground
  lda H_Y              \ his feet anywhere in the top cell of a ladder
  clc
  adc #8
  and #15
  beq clamp
  jsr H_BODY
  jsr H_COARSE_BODY
  lda H_R1
  sta H_R
  jsr H_ROW_FLAGS
  \ L+ jsr HL_TOPS
  and #8
  beq clamp
ground:
  lda H_VY+1
  bmi stop_y
  cmp #1
  bcc stop_y
  bne bounce_y
  lda H_VY
  beq stop_y
bounce_y:
  lda #2
  jsr H_MULVY
  sta H_VY
  sty H_VY+1
  lda #0
  sec
  sbc H_VY
  sta H_VY
  lda #0
  sbc H_VY+1
  sta H_VY+1
  jmp friction
stop_y:
  lda #0
  sta H_VY
  sta H_VY+1
friction:
  jsr H_VX_TINY
  bcs slow
  lda #0
  sta H_VX
  sta H_VX+1
  jmp bounced
slow:
  lda #1 \ L-
  \ L+ jsr HL_ROUGH
  jsr H_MULVX
  sta H_VX
  sty H_VX+1
bounced: lda #1
  sta H_BOUNCED
clamp:
  lda #0
  sta H_LIMIT
  sta H_N
  lda #10
  sta H_LIMIT+1
  sta H_N+1
  lda H_VX
  ldy H_VX+1
  jsr H_CLAMP_REG
  sta H_VX
  sty H_VX+1
  lda H_VY
  ldy H_VY+1
  jsr H_CLAMP_REG
  sta H_VY
  sty H_VY+1
  rts
END-CODE
CODE H_STUN_MOVE
  jsr H_STUN_STATE
  jsr H_MOVE            \ with the last Down before the stun, oPlayer1.gml 654
  lda H_WALLHURT
  ora H_WALLHURT+1
  beq done
  \ oShopkeeper:726, oPlayer1:2086-2097, damage on first solid contact.
  jsr H_COLS
  lda H_COL
  and #11
  beq done
  lda H_WALLHURT
  bne impactlow
  dec H_WALLHURT+1
impactlow: dec H_WALLHURT
  lda H_HP
  bne hplow
  dec H_HP+1
hplow: dec H_HP
  lda H_HP+1
  bmi death
  ora H_HP
  bne done
death: lda #1
  sta H_DEAD
done: rts
END-CODE
CODE H_FLIP_MOVE
  dec H_DUCKFRAMES
  bne done
  lda H_Y
  clc
  adc #16
  sta H_Y
  bcc snap
  inc H_Y+1
snap:
  jsr H_SNAP_Y
  jsr H_STOP_NATIVE
  sta H_GRAV
  sta H_GRAV+1
  lda #12
  sta H_TEST_MASK
  lda H_FACE+1
  bmi left
  lda #8
  bne test
left: lda #248
test: ldy #0
  jsr H_POINT_REG
  beq hanging
  lda #14
  sta H_STATE
  jmp H_ALIGN_X
hanging:
  lda #23
  sta H_STATE
  lda H_FACE+1
  bmi leftward
  lda H_X
  clc
  adc #6
  sta H_X
  bcc faceleft
  inc H_X+1
faceleft: lda #255
  sta H_FACE
  sta H_FACE+1
  rts
leftward:
  lda H_X
  sec
  sbc #5
  sta H_X
  bcs faceright
  dec H_X+1
faceright: lda #1
  sta H_FACE
  lda #0
  sta H_FACE+1
done: rts
END-CODE
CODE H_PRESTEP ( pad -- )
  lda 0,x
  sta H_INPUT
  lda #0
  sta H_INPUT+1
  inx
  inx
  jsr H_CLOCK
  jsr H_PREP_MAP
  \ L+ jsr HL_NEAR
  \ L+ beq dry
  \ L+ lda HL_OPEN
  \ L+ beq dry
  \ L+ jsr HL_TOUCH
\ L+ dry:
  lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  beq stun
  lda H_INVINCIBLE
  bne invlow
  dec H_INVINCIBLE+1
invlow: dec H_INVINCIBLE
stun:                  \ oPlayer1.gml 514-521
  lda H_LYING
  beq fall
  lda H_STIMER
  ora H_STIMER+1
  beq over
  lda H_STIMER
  bne stunlow
  dec H_STIMER+1
stunlow: dec H_STIMER
  lda H_STIMER
  ora H_STIMER+1
  bne fall
over: sta H_STUN
  sta H_STUN+1
fall: jmp H_FALL_DAMAGE_NATIVE \ L-
\ L+ fall: jmp HL_FLUIDS
END-CODE
CODE HERO-STEP ( pad -- )
  \ L+ lda HL_OPEN
  \ L+ beq firm
  \ L+ jsr HL_SINK
\ L+ firm:
  jsr H_PRESTEP
  lda H_DEAD
  ora H_STUN
  beq live
  jsr H_STUN_MOVE
  ldy #0
  lda H_VX
  ora H_VX+1
  ora H_DEAD
  bne picture
  iny
picture: sty H_LYING
  jmp store
live:
  sta H_LYING          \ A = 0
  lda H_STATE
  cmp #24
  bne normal
  jsr H_FLIP_MOVE
  jmp store
normal: lda #0
  sta H_BOUNCED
  jsr H_NORMAL
store:
  \ L+ jsr HL_BURN
  \ L+ lda HL_OPEN
  \ L+ beq warm
  \ L+ jsr HL_LEAN
  \ L+ jsr HL_LAST
\ L+ warm:
  lda H_INPUT
  sta H_PAD
  lda #0
  sta H_PAD+1
  rts
END-CODE
CODE H_CLEAR
  lda #0
  ldy #0
clear: sta H_X,y
  iny
  cpy #<H_BLOCKCOUNT-H_X
  bcc clear
  rts
END-CODE
: HERO-INIT ( x y -- )
  H_CLEAR HERO-GEAR-SYNC 0 H_ROPECOUNT C! H_Y ! H_X ! H_FALLING H_STATE ! H_FALLING H_PREVSTATE !
  1 H_FACE ! 5 H_HALF ! 8 H_TOP ! 4096 H_LIMIT ! 256 H_GRAV ! 10 H_JTIME ! 4 H_HP !
  H_SCAN_BLOCKS HERO-DIRTY ;
