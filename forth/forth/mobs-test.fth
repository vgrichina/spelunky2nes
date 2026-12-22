\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-test.fth: the creatures' steps on command from player/test/mobs.js, without picture and interrupts.
\ The test writes hero, view, push blocks and map; the creatures and their random numbers are only ever read.
HEX
VARIABLE MT-COMMAND
VARIABLE MT-DONE
CODE MT_READY
  sei
  lda #$40
  sta $4017
  lda #0
  sta $2000
  sta $2001
  sta $5204
  lda #$82
  sta $5116
  rts
END-CODE
: MT-DO
  MT-COMMAND C@ 1 = IF POOL-INIT MOBS-INIT ELSE WAKE-OBJECTS MOBS-STEP THEN
  0 MT-COMMAND C! 1 MT-DONE +! ;
: MAIN
  COLD MT_READY 82 MOBS_HOME !
  2A COLS C! 22 ROWS C! 0 MT-COMMAND C! 0 MT-DONE !
  BEGIN MT-COMMAND C@ IF MT-DO THEN AGAIN ;
DECIMAL
