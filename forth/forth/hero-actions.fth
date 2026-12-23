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
\ The whip, as the original's own code does it: 12 steps from the press on, H_WHIPTIMER is 12 in the first and 1 in the last, in which he is
\ free again. oWhipPre behind him in steps 2-4, oWhip before him in steps 6-12. Each stays on the side where it came: IG_ATTACK + 1, FF is left.
CODE H_WHIP_ACTIVE_BOX ( -- [x y w h] f ) \ 0 nothing, 1 behind him, -1 before him
  lda IG_ATTACK          \ machete and mattock: item-arms.fth
  bne no
  ldy H_WHIPTIMER
  beq no
  lda H_DEAD
  ora H_STUN
  beq count
  ldy #1
count: dey
  sty H_WHIPTIMER
  cpy #2
  bcs on
  lda #0
  sta H_WHIPPING
on: tya
  beq no
  lda H_FACE+1
  cpy #7
  beq came
  eor #255
  cpy #11
  bne stays
came: sta IG_ATTACK+1
stays: cpy #12
  beq no
  cpy #8
  bne box
no: lda #0
  tay
  jmp two
box: php                 \ carry: behind him
  lda IG_ATTACK+1
  beq right
  lda #238
  bcs left
  lda #235
left: ldy #255
  bne sum
right: lda #8
  ldy #0
sum: clc
  adc H_X
  pha
  tya
  adc H_X+1
  tay
  pla
  jsr two
  plp
  php
  lda #254
  bcc up
  lda #248
up: clc
  adc H_Y
  pha
  lda H_Y+1
  adc #255
  tay
  pla
  jsr two
  ldy #0
  plp
  php
  lda #13
  bcc wide
  lda #10
wide: jsr two
  plp
  php
  lda #5
  bcc high
  lda #12
high: jsr two
  lda #1
  plp
  bcs two
  lda #255
  tay
two: dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
: HERO-ACTIONS ( pressed -- )
  H_ACTION_PRESSED IF
    HERO-HELD? IF H_INPUT @ HERO-THROW ELSE
      \ Down: he picks up; in the air he swings the whip if nothing is in his reach
      H_DOWN? IF HERO-PICKUP H_GROUND? HERO-HELD? OR IG_BEST @ 1+ OR ELSE 0 THEN
      H_WHIPPING @ OR H_STATE @ H_FLIP = OR 0= IF
        1 H_WHIPPING ! 13 H_WHIPTIMER ! HERO-WHIP-BEGIN
      THEN
    THEN
  THEN
  H_WHIP_ACTIVE_BOX DUP IF
    0< IF HERO-WHIP-BOX ELSE IG-BOX2! MOBS-WHIP-BOX THEN   \ jars feel oWhip only
  ELSE DROP THEN ;
