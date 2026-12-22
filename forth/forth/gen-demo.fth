\ gen-demo.fth: how a game calls the generator, and MAIN of the test ROM: it makes a level when TESTOP is set.
HEX
06CE CONSTANT SHADOW  \ SOUND_BANK_SHADOW of sound.fth: its NMI puts this bank back
CODE MAKE-LEVEL \ fill in the LEVEL HEAD first, see gen.fth
  lda #$89
  sta SHADOW
  sta $5116
  jsr $DFFA          \ way through the rooms
  lda #$8A
  sta SHADOW
  sta $5116
  jsr $DFFD          \ rooms
  lda #$89
  sta SHADOW
  sta $5116
  jsr $DFFD          \ inhabitants, edges
  lda #$82
  sta SHADOW
  sta $5116
  rts
END-CODE
VARIABLE TESTOP
: MAIN
  40 4017 C!  0 2000 C!  COLD
  BEGIN TESTOP @ IF MAKE-LEVEL 0 TESTOP ! THEN AGAIN ;
DECIMAL
