\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-draw.fth: sprites and sounds of a step.
HEX
\ --- sprites: the hero, then the blocks that move ---
CODE PUT_FRAME \ A = number of a frame of the bank at C000; SPRX, SPRY, FACING are set
  asl a
  tay
  bcs upper
  lda $C001,y
  sta FRAMEPTR
  lda $C002,y
  bcc have
upper: lda $C101,y
  sta FRAMEPTR
  lda $C102,y
have: clc
  adc #$C0
  sta FRAMEPTR+1
  ldy #0
  lda (FRAMEPTR),y
  sta PIECES
  lda #1
  sta OFFSET
piece: lda PIECES
  beq done
  jsr PUT_PIECE
  bcs done
  dec PIECES
  bpl piece
done: rts
END-CODE
CODE DRAW-SPRITES
  stx XSAVE
  lda SOUND_BANK_SHADOW \ the NMI goes back to this bank
  pha
  lda #HERO_FRAMES
  sta SOUND_BANK_SHADOW
  sta $5116
  lda #0
  sta OAMNEXT
  sta SAFEPIECE
  lda CAMY
  sec
  sbc #23
  sta BASEY
  lda CAMY+1
  sbc #0
  sta BASEY+1
  lda MODE
  bne seen
  lda H_INVINCIBLE
  beq seen
  lda H_TIME
  and #2
  bne blocks
seen: lda H_X
  sec
  sbc CAMX
  sta SPRX
  lda H_X+1
  sbc CAMX+1
  sta SPRX+1
  lda H_Y
  sec
  sbc BASEY
  sta SPRY
  lda H_Y+1
  sbc BASEY+1
  sta SPRY+1
  lda H_FACE+1         \ the pictures look to the left
  eor #$FF
  and #$80
  lsr a
  sta FACING
  lda FRAMENO
  jsr PUT_FRAME
blocks: lda #0
  sta FACING
  sta GI
loop: ldy GI
  cpy H_BLOCKCOUNT
  bcs end
  lda BSTAT,y
  lsr a
  bcc next
  tya
  asl a
  asl a
  tay
  lda H_BLOCKS,y
  sec
  sbc CAMX
  sta SPRX
  lda H_BLOCKS+1,y
  sbc CAMX+1
  sta SPRX+1
  lda H_BLOCKS+2,y
  sec
  sbc BASEY
  sta SPRY
  lda H_BLOCKS+3,y
  sbc BASEY+1
  sta SPRY+1
  lda #F_BLOCK
  jsr PUT_FRAME
next: inc GI
  bne loop
end: ldx OAMNEXT
  lda #$F8
hide: sta OAM,x
  inx
  inx
  inx
  inx
  bne hide
  lda #1
  sta OAMREADY
  pla
  sta SOUND_BANK_SHADOW
  sta $5116
  ldx XSAVE
  rts
END-CODE

\ --- sounds. The original has the lines for landing and pushing, but commented out: 0 is like the original ---
0 CONSTANT LANDPUSH
CODE IN_AIR \ A = state; carry set for 15 and 16
  cmp #15
  bcc no
  cmp #17
  bcs not
  sec
no: rts
not: clc
  rts
END-CODE
CODE NOISE ( -- effect | 0 )
  dex
  dex
  lda #0
  sta 1,x
  lda PUSHWAIT
  beq p0
  dec PUSHWAIT
p0: lda H_HP
  cmp OLDHP
  beq whole
  ldy #11              \ a long fall
  lda H_DEAD
  beq give1
  ldy #10
give1: jmp give
whole: lda H_DEAD
  ora H_STUN
  bne none1
  lda IN               \ jumped: A went down and he now goes up, which he did not before
  and NEWDOWN
  bpl nojump
  lda H_VY+1
  bpl nojump
  lda H_STATE
  jsr IN_AIR
  bcc nojump
  lda OLDSTATE
  jsr IN_AIR
  bcc jump
  lda OLDVY
  bmi nojump
jump: ldy #1
  bne give
nojump: lda CLIMBWAIT
  beq noclimb
  dec CLIMBWAIT
  bne noclimb
  lda CLIMBSIDE
  eor #1
  sta CLIMBSIDE
  clc
  adc #24
  tay
  bne give
none1: jmp none
noclimb: lda H_STATE
  cmp #14
  bne nowait
  lda CLIMBWAIT
  bne nowait
  lda H_VY
  ora H_VY+1
  beq nowait
  lda #8
  sta CLIMBWAIT
nowait: lda #LANDPUSH
  beq none
  lda PUSHED
  beq nopush
  lda PUSHWAIT
  bne nopush
  lda #19
  sta PUSHWAIT
  ldy #27
  bne give
nopush: lda OLDSTATE
  jsr IN_AIR
  bcc none
  lda H_STATE
  cmp #14
  bcs none
  ldy #2
  bne give
none: ldy #0
give: tya
  sta 0,x
  rts
END-CODE
DECIMAL
