\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-call.fth: the creatures' words on the fixed side. Their code is PRG bank 15, jumps to it are at DFFA and DFFD.
\ After POOL-INIT and HERO-INIT: MOBS-INIT, and set MRANDOM (4 bytes, x and w).
\ Every step: HERO-STEP, camera, WAKE-OBJECTS, MOBS-STEP. When a cell or a push block has changed: 1 MDIRTY C!
\ MOBS_BANK goes back to the bank that MOBS_HOME names, so set that when the level's data bank changes.
HEX
68D9 CONSTANT MDIRTY
68DA CONSTANT MRANDOM
VARIABLE MOBS_HOME
CODE MOBS_BANK \ A = bank for C000: first the copy that the interrupts restore, then the mapper
  sta $06CE
  sta $5116
  rts
END-CODE
CODE MOBS-INIT
  lda #$8F
  jsr MOBS_BANK
  jsr $DFFA
  lda MOBS_HOME
  jmp MOBS_BANK
END-CODE
CODE MOBS-STEP
  lda #$8F
  jsr MOBS_BANK
  jsr $DFFD
  lda MOBS_HOME
  jmp MOBS_BANK
END-CODE
DECIMAL
