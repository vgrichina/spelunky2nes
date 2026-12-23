\ gen-areas-demo.fth: how a game calls the generator of levels 5-16, and MAIN of the test ROM.
HEX
06CE CONSTANT SHADOW  \ SOUND_BANK_SHADOW of sound.fth: its NMI puts this bank back
CODE MAKE-AREA \ fill in the LEVEL HEAD and 7EE2 first, see gen-areas.fth
  lda #$A0
  sta SHADOW
  sta $5116
  jsr $DFFA
  lda #$82
  sta SHADOW
  sta $5116
  rts
END-CODE
VARIABLE TESTOP
: MAIN
  40 4017 C!  0 2000 C!  COLD
  BEGIN TESTOP @ IF MAKE-AREA 0 TESTOP ! THEN AGAIN ;
DECIMAL
