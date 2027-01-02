\ In the headless item replay, jar creatures are inert but retain creation order.
\ With IG_TEST_ARMS they and the bullets are as CREATURE_MAKE leaves them, and blows go to the production code in bank 23.
\ Sticky overlap uses the production CREATURE_FIND entry in the real bank 23.
HEX
70D8 CONSTANT IG_TEST_MCOUNT
7030 CONSTANT IG_TEST_MORDER
VARIABLE MI_X
VARIABLE MI_PLACE
VARIABLE MI_FROM
VARIABLE MI_BY
3C BUFFER MI_KEEP
DECIMAL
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
CODE KEEPER_ANGER
  lda MAPPER_BANK
  pha
  lda #$97
  jsr IG_BANK
  jsr $DFF1
  pla
  jmp IG_BANK
END-CODE
CODE MT_ANGER_FAR \ bank 23 asks bank 24 which shopkeeper gets angry; in the game IG_FAR does it
  lda #$98
  jsr IG_BANK
  jsr $DFEE
  lda #$97
  jmp IG_BANK
END-CODE
CODE CREATURE_MAKE \ bullets and web balls come from the production code in bank 17
  tay
  lda MAPPER_BANK
  pha
  lda #$91
  jsr IG_BANK
  tya
  jsr $DFFA
  pla
  jmp IG_BANK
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
VARIABLE IG_TEST_X
VARIABLE IG_TEST_Y
VARIABLE IG_TEST_RESULT
DECIMAL
CODE IG-TEST-GHOST \ the ghost of bank 17 stands at IG_TEST_X, IG_TEST_Y: MGREEDY of mobs-giant.fth, its address in IG_TEST_RESULT
  txa
  pha
  .rep 2
  lda IG_TEST_X+I
  sta I
  lda IG_TEST_Y+I
  sta 2+I
  .end
  lda #$91
  jsr IG_BANK
  ldx #63              \ its slot, empty here: the game also asks for the gems of the level there
  jsr go
  jsr SELECT_DATA
  pla
  tax
  rts
go: jmp (IG_TEST_RESULT)
END-CODE
CODE CREATURE_HIT
  lda MAPPER_BANK
  pha
  lda #$97
  jsr IG_BANK
  jsr $DFF7
  pla
  jmp IG_BANK
END-CODE
VARIABLE IG_TEST_ARMS \ 1: creatures have the fields that the creatures' code wants; bullets and web balls always do
: IG-TEST-FLYER ( type x y vx vy -- slot|-1 ) \ what CREATURE_MAKE gives it, and the same draws
  IG_ALLOC_NATIVE DUP -1 = IF EXIT THEN
  11 OVER OFL + C! 1 OVER OHP + C! 0 OVER OXF + C! 0 OVER OSTATUS + C! 0 OVER OTIMERL + C! 0 OVER OEXTRA + C!
  DUP OTYPE + C@ 227 = IF 1 OVER OXF + C! THEN
  DUP OTYPE + C@ 229 = IF 768 IG-ROLL DROP 3 IG-ROLL DROP 2 IG-ROLL DROP 81 IG-ROLL 20 + OVER OTIMERL + C! THEN ;
: MOBS-ITEM-SPAWN ( type x y vx vy -- slot|-1 )
  IG_TEST_ARMS C@ IF IG-TEST-FLYER ELSE IG-NEW THEN DUP -1 = 0= IF
    DUP IG_TEST_MCOUNT C@ IG_TEST_MORDER + C!
    IG_TEST_MCOUNT C@ 1+ IG_TEST_MCOUNT C!
  THEN ;
