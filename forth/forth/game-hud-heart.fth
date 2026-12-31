\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Bank 94 at BF80, called once by DRAW-SPRITES before anything else is in OAM.
  lda AREA_NUMBER
  ora TALKPOS
  bne out
  lda MOBS_HOME         \ DRAW-SPRITES is also called from the title bank
  cmp #COLD_BANK
  beq heart
  cmp #START_BANK
  bne out
heart: lda #7                 \ hardware adds one to Y
  sta OAM
  sta OAM+4
  lda #HUD_HEART_LEFT
  sta OAM+1
  lda #HUD_HEART_RIGHT
  sta OAM+5
  lda #3
  sta OAM+2
  sta OAM+6
  lda #16
  sta OAM+3
  lda #24
  sta OAM+7
  lda #8
  sta OAMNEXT
out: rts
