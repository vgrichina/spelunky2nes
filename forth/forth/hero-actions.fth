\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Call after HERO-STEP for whip-mode B actions; the objects module supplies:
\ HERO-HELD? ( -- f ), HERO-PICKUP ( -- ), HERO-THROW ( pad -- ),
\ HERO-WHIP-BEGIN ( -- ) and HERO-WHIP-BOX ( x y width height -- ).
DECIMAL
CODE H_ACTION_PRESSED ( pressed -- f )
  lda 0,x
  and #64
  beq no
  lda H_DEAD
  ora H_STUN
  bne no
  lda #255
  bne save
no: lda #0
save: sta 0,x
  sta 1,x
  rts
END-CODE
CODE H_WHIP_ACTIVE_BOX ( -- [x y w h] flag )
  lda H_WHIPPING
  beq off
  lda IG_ATTACK          \ machete and mattock: item-arms.fth
  bne off
  lda H_WHIPTIMER
  beq finish
  sec
  sbc #1
  sta H_WHIPTIMER
  bne frame
finish: lda #0
  sta H_WHIPPING
frame:
  lda #10
  sec
  sbc H_WHIPTIMER
  cmp #2
  bcc rear
  cmp #5
  bcc no
  lda H_FACE+1
  jmp side
rear: lda H_FACE+1
  eor #255
side: bmi left
  lda #8
  ldy #0
  beq box
left: lda #232
  ldy #255
  bne box
off: jmp no
box:
  clc
  adc H_X
  dex
  dex
  sta 0,x
  tya
  adc H_X+1
  sta 1,x
  dex
  dex
  lda H_Y
  sec
  sbc #3
  sta 0,x
  lda H_Y+1
  sbc #0
  sta 1,x
  dex
  dex
  lda #16
  sta 0,x
  lda #0
  sta 1,x
  dex
  dex
  lda #6
  sta 0,x
  lda #0
  sta 1,x
  lda #255
  bne push
no: lda #0
push: dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE
: HERO-ACTIONS ( pressed -- )
  H_ACTION_PRESSED IF
    H_DOWN? IF
      HERO-HELD? IF H_INPUT @ HERO-THROW ELSE HERO-PICKUP THEN
    ELSE HERO-HELD? IF H_INPUT @ HERO-THROW
    ELSE H_WHIPPING @ 0= H_STATE @ H_FLIP = 0= AND IF
      1 H_WHIPPING ! 11 H_WHIPTIMER ! HERO-WHIP-BEGIN
    THEN THEN THEN
  THEN
  H_WHIP_ACTIVE_BOX IF HERO-WHIP-BOX THEN ;
