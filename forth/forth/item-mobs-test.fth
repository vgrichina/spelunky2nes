\ In the headless item replay, jar creatures are inert but retain creation order.
\ Sticky overlap uses the production CREATURE_FIND entry in the real bank 23.
HEX
68D8 CONSTANT IG_TEST_MCOUNT
6830 CONSTANT IG_TEST_MORDER
VARIABLE MI_X
3C BUFFER MI_KEEP
DECIMAL
: MOBS-ITEM-SPAWN ( type x y vx vy -- slot|-1 )
  IG-NEW DUP -1 = 0= IF
    DUP IG_TEST_MCOUNT C@ IG_TEST_MORDER + C!
    IG_TEST_MCOUNT C@ 1+ IG_TEST_MCOUNT C!
  THEN ;
CODE MOBS-WHIP-BEGIN
  rts
END-CODE
CODE MOBS-WHIP-BOX
  rts
END-CODE
CODE MOBS-BLAST-BEGIN
  rts
END-CODE
CODE MOBS-BLAST-BOX
  rts
END-CODE
\ The same scratch-preserving boundary as mobs-items.fth.
CODE MI_AWAY
  stx MI_X
  ldx #59
save: lda 0,x
  sta MI_KEEP,x
  dex
  bpl save
  ldx MI_X
  rts
END-CODE
CODE MI_BACK
  ldx #59
load: lda MI_KEEP,x
  sta 0,x
  dex
  bpl load
  ldx MI_X
  rts
END-CODE
CODE CREATURE_FIND
  lda MAPPER_BANK
  pha
  lda #$97
  jsr IG_BANK
  jsr $DFFA
  pla
  jmp IG_BANK
END-CODE
