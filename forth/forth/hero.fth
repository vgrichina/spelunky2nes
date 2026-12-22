\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Hero state, separate from the entity pool. 7AA0..7DFF application workspace.
\ State cells match reference/gml-hero.js; signed 8.8 velocities.
HEX
7AA0 CONSTANT H_X
7AA2 CONSTANT H_Y
7AA4 CONSTANT H_VX
7AA6 CONSTANT H_VY
7AA8 CONSTANT H_AX
7AAA CONSTANT H_AY
7AAC CONSTANT H_STATE
7AAE CONSTANT H_PREVSTATE
7AB0 CONSTANT H_FACE
7AB2 CONSTANT H_HALF
7AB4 CONSTANT H_TOP
7AB6 CONSTANT H_LIMIT
7AB8 CONSTANT H_GRAV
7ABA CONSTANT H_JTIME
7ABC CONSTANT H_RELEASED
7ABE CONSTANT H_LADDER
7AC0 CONSTANT H_HANG
7AC2 CONSTANT H_RUNHELD
7AC4 CONSTANT H_LEFTHELD
7AC6 CONSTANT H_RIGHTHELD
7AC8 CONSTANT H_PAD
7ACA CONSTANT H_TIME
7ACC CONSTANT H_HP
7ACE CONSTANT H_STIMER
7AD0 CONSTANT H_STUN
7AD2 CONSTANT H_DEAD
7AD4 CONSTANT H_BOUNCED
7AD6 CONSTANT H_FALL
7AD8 CONSTANT H_WALLHURT
7ADA CONSTANT H_PUSH
7ADC CONSTANT H_DUCKFRAMES
7ADE CONSTANT H_WHIPPING
7AE0 CONSTANT H_CANTJUMP
7AE2 CONSTANT H_INVINCIBLE
7AE4 CONSTANT H_WHIPTIMER
7AE6 CONSTANT H_INPUT
7AE8 CONSTANT H_PRESSED
7AEA CONSTANT H_RELEASE
7AEC CONSTANT H_JUMP
7AEE CONSTANT H_JP
7AF0 CONSTANT H_RUN
7AF2 CONSTANT H_PREVX
7AF4 CONSTANT H_PREVY
7AF6 CONSTANT H_COL
7AF8 CONSTANT H_XF
7AFA CONSTANT H_YF
7AFC CONSTANT H_DIR
7AFE CONSTANT H_DX
7B00 CONSTANT H_DY
7B02 CONSTANT H_REMAIN
7B04 CONSTANT H_FREE
7B06 CONSTANT H_BLK
7B08 CONSTANT H_TEST_MASK
7B09 CONSTANT H_MODE
7B0A CONSTANT H_GAP
7B0B CONSTANT H_HIT
7B0C CONSTANT H_HITX
7B0E CONSTANT H_HITY
7B10 CONSTANT H_HITBLOCK
7B11 CONSTANT H_IGNORE
7B12 CONSTANT H_C0
7B13 CONSTANT H_C1
7B14 CONSTANT H_R0
7B15 CONSTANT H_R1
7B16 CONSTANT H_C
7B17 CONSTANT H_R
7B18 CONSTANT H_BX
7B1A CONSTANT H_BY
7B1C CONSTANT H_BID
7B1D CONSTANT H_MULCOEF
7B1E CONSTANT H_MULL
7B1F CONSTANT H_MULH
7B20 CONSTANT H_MULSIGN
7B21 CONSTANT H_MULQ
7B23 CONSTANT H_MULR
7B24 CONSTANT H_EDGE
7B26 CONSTANT H_BEST
7B28 CONSTANT H_PHASES
7B60 CONSTANT H_BLOCKCOUNT
7B61 CONSTANT H_WEBCOUNT
7B62 CONSTANT H_WEBREC
7BC2 CONSTANT H_BLOCKS
7CC2 CONSTANT H_END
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
CODE H_MUL ( n coefficient -- n )
  lda 0,x
  cmp #6
  bcc fractional
  bne twice
  inx
  inx
  rts
twice: inx
  inx
  asl 0,x
  rol 1,x
  rts
fractional:
  sta H_MULCOEF
  inx
  inx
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
  lda H_MULCOEF
  cmp #2
  bne table
  lsr 1,x
  ror 0,x
  bcc sign
  inc 0,x
  bne sign
  inc 1,x
  jmp sign
table:
  lda 0,x
  sta H_MULL
  lda 1,x
  sta H_MULH
  ldy H_MULCOEF
  lda H_LQ_LO,y
  sta H_PTR
  lda H_LQ_HI,y
  sta H_PTR+1
  lda H_LR_LO,y
  sta H_PTR2
  lda H_LR_HI,y
  sta H_PTR2+1
  ldy H_MULL
  lda (H_PTR),y
  sta H_MULQ
  lda (H_PTR2),y
  sta H_MULR
  ldy H_MULCOEF
  lda H_HQL_LO,y
  sta H_PTR
  lda H_HQL_HI,y
  sta H_PTR+1
  lda H_HQH_LO,y
  sta H_PTR2
  lda H_HQH_HI,y
  sta H_PTR2+1
  ldy H_MULH
  lda (H_PTR),y
  clc
  adc H_MULQ
  sta 0,x
  lda (H_PTR2),y
  adc #0
  sta 1,x
  ldy H_MULCOEF
  lda H_HR_LO,y
  sta H_PTR
  lda H_HR_HI,y
  sta H_PTR+1
  ldy H_MULH
  lda (H_PTR),y
  clc
  adc H_MULR
  ldy H_MULCOEF
  cmp H_DENOM,y
  bcc round
  sbc H_DENOM,y
  inc 0,x
  bne round
  inc 1,x
round:
  cmp H_ROUND,y
  bcc sign
  inc 0,x
  bne sign
  inc 1,x
sign:
  lda H_MULSIGN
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
HEX
7CC2 CONSTANT H_TILE
7CC3 CONSTANT H_I
7CC4 CONSTANT H_BH
7CC5 CONSTANT H_WIDTH
7CC6 CONSTANT H_HEIGHT
7CC7 CONSTANT H_TEST_COMMAND
7CC8 CONSTANT H_TEST_DONE
7CCA CONSTANT H_TEST_X
7CCC CONSTANT H_TEST_Y
7CCE CONSTANT H_TEST_ARG
7CD0 CONSTANT H_TEST_COEF
7CD2 CONSTANT H_TEST_RESULT
7CD4 CONSTANT H_N
7CD6 CONSTANT H_STEPDIR
7CD8 CONSTANT H_POINTLADDER
7CDA CONSTANT H_GAP2
7CDC CONSTANT H_WCOL
7CDD CONSTANT H_WROW
DECIMAL
CODE H_TILEXY \ A=column, Y=row; raw KIND and flags; cache matches SOLID_AT.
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
  bcs done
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
  lda #0
  sta H_HIT
  lda #$FF
  sta H_HITBLOCK
  sta H_BID
  lda #16
  sta H_BH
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
  jsr H_TILEXY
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
blocks:
  lda H_TEST_MASK
  and #1
  beq done
  lda H_BLOCKCOUNT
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
  lda H_I
  asl a
  asl a
  sta H_BID
  cmp H_IGNORE
  beq nextblock
  tax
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
  lda H_I
  cmp H_BLOCKCOUNT
  bcc block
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
: H_RECT ( x y w h mask -- f )
  H_TEST_MASK C! BOXSIZE 2 + ! BOXSIZE ! BOX 2 + ! BOX !
  0 H_MODE C! 255 H_IGNORE C! H_QUERY_FLAG 0= 0= ;
: H_POINT ( dx dy mask -- f )
  >R H_Y @ + SWAP H_X @ + SWAP 1 1 R> H_RECT ;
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
: H_COLS
  0 H_COL !
  H_LEFTLINE IF H_LEFTCOL H_COL +! H_HITBLOCK C@ 255 < IF H_LEFTBLOCK H_COL +! THEN THEN
  H_RIGHTLINE IF H_RIGHTCOL H_COL +! H_HITBLOCK C@ 255 < IF H_RIGHTBLOCK H_COL +! THEN THEN
  H_TOPLINE IF H_TOPCOL H_COL +! THEN
  H_BOTTOMLINE IF H_BOTTOMCOL H_COL +! THEN
  H_PLATBOX IF H_PLATFORM H_COL +! THEN
  H_PLATLINE IF H_PLATFORMBOTTOM H_COL +! THEN
  H_X @ 3 - H_Y @ 1 - 6 2 4 H_RECT IF H_LADDERCOL H_COL +! THEN ;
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
: H_MOVE ( down -- )
  >R H_VX @ H_PIXELS H_MOVE-X H_VY @ H_PIXELS R> H_MOVE-Y ;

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
: H_KEYS
  H_INPUT @ H_PAD @ 65535 - NEGATE AND H_PRESSED !
  H_PAD @ H_INPUT @ 65535 - NEGATE AND H_RELEASE !
  H_INPUT @ 128 AND 0= 0= H_JUMP ! H_PRESSED @ 128 AND 0= 0= H_JP !
  H_CANTJUMP @ IF 0 H_JUMP ! 0 H_JP ! -1 H_CANTJUMP +! THEN
  H_LEFT? H_LEFTHELD H_HELD H_RIGHT? H_RIGHTHELD H_HELD
  H_INPUT @ 64 AND 0= 0= H_WHIPPING @ 0= AND H_RUN !
  H_RUN @ H_LEFT? H_RIGHT? OR 0= 0= AND H_RUNHELD H_HELD ;
: H_AXES
  H_STATE @ H_CLIMB = H_STATE @ H_HANGING = OR IF EXIT THEN
  H_RELEASE @ 2 AND 0= 0= H_VX @ H_ZERO? AND IF -128 H_AX +! THEN
  H_RELEASE @ 1 AND 0= 0= H_VX @ H_ZERO? AND IF 128 H_AX +! THEN
  H_LEFT? H_RIGHT? 0= AND IF
    H_LEFTBLOCK H_C? IF
      H_GROUND? H_STATE @ H_DUCK = 0= AND IF -256 H_AX +! 10 H_PUSH +! THEN
    ELSE
      H_LEFTHELD @ 2 > H_FACELEFT? H_VX @ H_ZERO? OR AND IF -768 H_AX +! THEN
    THEN -1 H_FACE !
  THEN
  H_RIGHT? H_LEFT? 0= AND IF
    H_RIGHTBLOCK H_C? IF
      H_GROUND? H_STATE @ H_DUCK = 0= AND IF 256 H_AX +! 10 H_PUSH +! THEN
    ELSE
      H_RIGHTHELD @ 2 > H_LEFTBLOCK H_C? OR
      H_FACELEFT? 0= H_VX @ H_ZERO? OR AND IF 768 H_AX +! THEN
    THEN 1 H_FACE !
  THEN ;
: H_RESET-JUMP 0 H_RELEASED ! 0 H_JTIME ! ;
: H_LADDER-INPUT
  H_STATE @ H_CLIMB = IF
    10 H_LADDER !
    0 0 4 H_POINT IF H_HITX @ 8 + H_X ! THEN
    H_LEFT? IF -1 H_FACE ! ELSE H_RIGHT? IF 1 H_FACE ! THEN THEN
    H_UP? 0 -8 12 H_POINT AND IF -154 H_AY +!
    ELSE H_DOWN? IF
      0 8 12 H_POINT IF 154 H_AY +! ELSE H_FALLING H_STATE ! THEN
      H_BOTTOMCOL H_C? IF H_STAND H_STATE ! THEN
    THEN THEN
    H_JP @ H_WHIPPING @ 0= AND IF
      H_LEFT? IF -1024 ELSE H_RIGHT? IF 1024 ELSE 0 THEN THEN H_VX !
      -1024 H_AY +! H_JUMPING H_STATE ! H_RESET-JUMP 5 H_LADDER !
    THEN
  ELSE H_LADDER H_DEC THEN ;
: H_LAND
  H_AIR? IF H_GRAV @ H_AY +! THEN
  H_CONTACT? H_AIR? AND H_VY @ 0< 0= AND IF
    0 H_VY ! 0 H_AY ! H_WALK H_STATE !
  THEN
  H_BOTTOMCOL H_C? H_PLATFORMBOTTOM H_C? OR H_PLATFORM H_C? 0= AND IF 0 H_VY ! THEN
  H_CONTACT? 0= H_GROUND? AND IF H_FALLING H_STATE ! 256 H_AY +! THEN
  H_TOPCOL H_C? H_STATE @ H_JUMPING = AND IF H_VY @ HF03 H_MUL H_ABS H_VY ! THEN
  H_LEFTCOL H_C? H_FACELEFT? AND H_RIGHTCOL H_C? H_FACELEFT? 0= AND OR IF 0 H_VX ! THEN ;
: H_JUMP-INPUT
  H_JP @ 0 0 32 H_POINT AND IF
    H_BREAK_WEB -1024 H_AY +! -768 H_VY +!
    H_VX @ HF05 H_MUL H_AX +! H_JUMPING H_STATE ! H_RESET-JUMP
  ELSE H_GROUND? H_JP @ AND H_FALL @ 0= AND IF
    -1024 H_AY +! H_VX @ DUP H_ABS 768 > IF HF2 ELSE HF05 THEN H_MUL H_AX +!
    0 H_PUSH ! H_FALLING H_STATE ! H_RESET-JUMP
  THEN THEN
  H_JTIME @ 10 < IF 1 H_JTIME +! THEN
  H_JUMP @ 0= IF 1 H_RELEASED ! THEN
  H_RELEASED @ IF 10 H_JTIME ! THEN H_GRAVITY
  H_UP? H_GROUND? AND H_LADDERCOL H_C? 0= AND H_VX @ 0= AND H_AX @ 0= AND IF
    H_LOOK H_STATE !
  THEN
  H_UP? 0= H_STATE @ H_LOOK = AND IF H_STAND H_STATE ! THEN ;
: H_SNAP-Y H_Y @ 4 + 65528 AND H_Y ! ;
: H_HANG-INPUT
  H_TOPCOL H_C? 0= H_HANG @ 0= AND H_Y @ 16 > AND H_GROUND? 0= AND IF
    H_RIGHT? H_RIGHTCOL H_C? AND IF 9 ELSE H_LEFT? H_LEFTCOL H_C? AND IF -9 ELSE 0 THEN THEN H_DIR !
    H_DIR @ IF
      H_DIR @ -5 H_SOLID H_DIR @ -6 H_SOLID OR
      H_DIR @ -9 H_SOLID 0= AND 0 9 H_SOLID 0= AND IF
        H_HANGING H_STATE ! H_SNAP-Y 0 H_VY ! 0 H_AY ! 0 H_GRAV !
      THEN
    THEN
  THEN
  H_HANG H_DEC
  H_STATE @ H_HANGING = IF
    H_JP @ IF
      H_DOWN? H_FACELEFT? 0= H_LEFT? AND OR H_FACELEFT? H_RIGHT? AND OR IF
        H_FALLING H_STATE ! -256 H_AY +! H_DOWN? IF 5 ELSE 3 THEN H_HANG !
      ELSE
        H_JUMPING H_STATE ! -1024 H_AY +! H_FACE @ DUP + NEGATE H_X +! 3 H_HANG !
      THEN 256 H_GRAV !
    THEN
    H_X @ H_FACELEFT? IF H_HALF @ - 2 - ELSE H_HALF @ + 1+ THEN
    H_TY 1 H_HT 1 H_RECT 0= IF
      H_FALLING H_STATE ! -256 H_AY +! 256 H_GRAV ! 4 H_HANG !
    THEN
  THEN ;
: H_ENTER-LADDER H_HITX @ 8 + H_X ! H_STOP H_CLIMB H_STATE ! ;
: H_ALIGNED? H_X @ H_HITX @ 8 + - H_ABS 4 < ;
: H_DUCK-INPUT
  H_DOWN? H_GROUND? AND H_WHIPPING @ 0= AND IF
    H_BOTTOMCOL H_C? IF H_DUCK H_STATE !
    ELSE H_PLATFORMBOTTOM H_C? IF
      0 H_FALL !
      0 16 4 H_POINT IF H_ALIGNED? IF H_ENTER-LADDER THEN
      ELSE 1 H_Y +! H_FALLING H_STATE ! 256 H_AY +! THEN
    THEN THEN
  THEN
  H_DOWN? 0= H_STATE @ H_DUCK = AND IF H_STAND H_STATE ! 0 H_VX ! 0 H_AX ! THEN
  H_VX @ 0= H_AX @ 0= AND H_STATE @ H_WALK = AND IF H_STAND H_STATE ! THEN
  H_AX @ 0= 0= H_STATE @ H_STAND = AND IF H_WALK H_STATE ! THEN
  H_VY @ 0< H_AIR? AND IF H_JUMPING H_STATE ! THEN
  H_VY @ 0 > H_AIR? AND IF H_FALLING H_STATE ! 6 H_TOP ! ELSE 8 H_TOP ! THEN
  5 H_HALF !
  0 0 12 H_POINT H_POINTLADDER !
  H_LADDER @ 0= IF
    H_UP? H_AIR? AND 0 -8 4 H_POINT AND
    H_UP? H_POINTLADDER @ AND OR
    H_DOWN? H_POINTLADDER @ AND H_GROUND? AND 0 9 8 H_POINT AND H_VX @ 0= AND OR IF
      0 -8 4 H_POINT IF H_ALIGNED? IF
        H_POINTLADDER @ 0= IF H_HITY @ 14 + H_Y ! THEN H_ENTER-LADDER
      THEN THEN
    THEN
  THEN ;
: H_FRICTION
  HF06 H_XF ! HF1 H_YF !
  H_STATE @ H_CLIMB = IF HF06 H_YF !
  ELSE
    H_RUN @ H_GROUND? AND H_RUNHELD @ 9 > AND H_LEFT? H_RIGHT? OR 0= 0= AND IF
      H_LEFT? IF -26 ELSE 26 THEN H_VX +! 1536 H_LIMIT ! HF098 H_XF !
    ELSE H_STATE @ H_DUCK = IF
      H_VX @ H_ABS 512 < 0= IF H_VX @ HF08 H_MUL DUP 128 < IF DROP 0 THEN H_VX ! THEN
      HF02 H_XF ! 768 H_LIMIT !
    ELSE H_AIR? IF HF08 H_XF ! THEN THEN THEN
  THEN
  H_STATE @ H_CLIMB = 0= 0 0 32 H_POINT AND IF
    HF02 H_XF ! HF02 H_YF ! 0 H_FALL !
  THEN
  H_GROUND? IF
    H_STATE @ H_WALK = H_LEFT? H_LEFTCOL H_C? AND H_RIGHT? H_RIGHTCOL H_C? AND OR AND IF
      1 H_PUSH +! ELSE 0 H_PUSH ! THEN
    H_JUMP @ H_DOWN? OR H_RUN @ OR 0= IF 768 H_LIMIT ! THEN
    H_STATE @ H_DUCK = H_VX @ H_ABS 768 < AND
    H_FACELEFT? IF H_LEFT? ELSE H_RIGHT? THEN AND
    0 9 H_SOLID AND H_FACE @ 9 H_SOLID 0= AND IF H_FLIP H_STATE ! 12 H_DUCKFRAMES ! THEN
  THEN
  H_STATE @ H_FLIP = IF H_PREVX @ H_X ! H_PREVY @ H_Y ! H_STOP 0 H_GRAV ! THEN
  H_PUSH @ 100 MIN H_PUSH ! ;
: H_INTEGRATE
  H_VX @ H_AX @ 2304 H_CLAMP + H_XF @ H_MUL H_LIMIT @ H_CLAMP DUP H_ZERO? IF DROP 0 THEN H_VX !
  H_VY @ H_AY @ 1536 H_CLAMP + H_YF @ H_MUL 2560 H_CLAMP DUP H_ZERO? IF DROP 0 THEN H_VY !
  0 H_AX ! 0 H_AY !
  H_DOWN? H_MOVE
  H_STATE @ H_PREVSTATE !
  H_GROUND? H_VX @ H_ABS 1024 < 0= AND IF 8 ELSE 5 THEN H_HALF ! 8 H_TOP ! ;
: H_NORMAL
  H_KEYS H_COLS H_X @ H_PREVX ! H_Y @ H_PREVY !
  H_AXES H_LADDER-INPUT H_LAND H_JUMP-INPUT H_HANG-INPUT H_DUCK-INPUT H_FRICTION H_INTEGRATE ;
: H_FALL-DAMAGE
  H_VY @ 0 > H_STATE @ H_CLIMB = 0= AND IF 1 H_FALL +!
  ELSE H_GROUND? H_FALL @ 16 > AND IF
    H_FALL @ 48 > IF -10 ELSE H_FALL @ 32 > IF -2 ELSE -1 THEN THEN H_HP +!
    H_HP @ 1 < IF 1 H_DEAD ! ELSE 0 H_DEAD ! THEN
    1 H_STUN ! 60 H_STIMER +! 1 H_BOUNCED ! -768 H_VY !
  THEN 0 H_FALL ! THEN ;
: H_STUN-MOVE
  H_STAND H_STATE !
  H_BOUNCED @ IF 256 ELSE 154 THEN H_VY +!
  H_COLS
  H_TOPCOL H_C? H_VY @ 0< AND IF H_VY @ HF08 H_MUL NEGATE H_VY ! THEN
  H_LEFTCOL H_RIGHTCOL OR H_C? IF H_VX @ HF05 H_MUL NEGATE H_VX ! THEN
  H_BOTTOMCOL H_PLATFORMBOTTOM OR H_C? IF
    H_VY @ 256 > IF H_VY @ HF05 H_MUL NEGATE ELSE 0 THEN H_VY !
    H_VX @ DUP H_ZERO? IF DROP 0 ELSE HF03 H_MUL THEN H_VX ! 1 H_BOUNCED !
  THEN
  2560 H_LIMIT ! H_VX @ 2560 H_CLAMP H_VX ! H_VY @ 2560 H_CLAMP H_VY !
  0 H_MOVE ;
: H_FLIP-MOVE
  -1 H_DUCKFRAMES +!
  H_DUCKFRAMES @ 1 < IF
    16 H_Y +! H_SNAP-Y H_STOP 0 H_GRAV !
    H_FACELEFT? IF -8 ELSE 8 THEN 0 12 H_POINT IF
      H_CLIMB H_STATE ! H_HITX @ 8 + H_X !
    ELSE H_HANGING H_STATE ! H_FACELEFT? IF -5 ELSE 6 THEN H_X +! H_FACE @ NEGATE H_FACE ! THEN
  THEN ;
: HERO-STEP ( pad -- )
  H_INPUT ! H_CLOCK
  H_INVINCIBLE H_DEC
  H_STIMER @ IF H_STIMER H_DEC H_STIMER @ 0= IF 0 H_STUN ! THEN THEN
  H_FALL-DAMAGE
  H_DEAD @ H_STUN @ OR IF H_STUN-MOVE
  ELSE H_STATE @ H_FLIP = IF H_FLIP-MOVE ELSE H_NORMAL THEN THEN
  H_INPUT @ H_PAD ! ;
CODE H_CLEAR
  lda #0
  ldy #0
clear: sta H_X,y
  iny
  cpy #$C0
  bcc clear
  rts
END-CODE
: HERO-INIT ( x y -- )
  H_CLEAR H_Y ! H_X ! H_FALLING H_STATE ! H_FALLING H_PREVSTATE !
  1 H_FACE ! 5 H_HALF ! 8 H_TOP ! 4096 H_LIMIT ! 256 H_GRAV ! 10 H_JTIME ! 4 H_HP !
  H_SCAN_BLOCKS ;
