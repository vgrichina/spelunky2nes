\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ More commands for the test ROM of levels 5-16, between mobs-test.fth and mobs-test-main.fth.
HEX
CODE MT-WAVE
  lda #$B0
  jsr MOBS_BANK
  jsr $DFFA
  lda MOBS_HOME
  jmp MOBS_BANK
END-CODE
CODE MT-RISES \ MT_SLOT = slot, and what comes out; the type lies in 7210
  stx MT_X
  ldx MT_SLOT
  lda $7210
  jsr CREATURE_RISES
  stx MT_SLOT
  ldx MT_X
  rts
END-CODE
: MT-MORE
  DUP 12 = IF MT-RISES THEN
  DUP 13 = IF MAGMA-STEP THEN
  DUP 14 = IF LAVA-INIT THEN
  DUP 15 = IF LAVA-SPURTS THEN
  DUP 16 = IF MT-WAVE THEN ;
DECIMAL
