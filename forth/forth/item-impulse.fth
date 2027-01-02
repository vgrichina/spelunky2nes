\ Native blast impulses. The order of RNG draws follows world.blast.
DECIMAL
CODE IG_BLAST_RIGHT \ X = hit slot; carry set at or to the right
  ldy IG_SLOT
  lda OXL,x
  cmp OXL,y
  lda OXH,x
  sbc OXH,y
  rts
END-CODE
CODE IG_BLAST_BELOW \ X = hit slot; carry set at or below
  ldy IG_SLOT
  lda OYL,x
  cmp OYL,y
  lda OYH,x
  sbc OYH,y
  rts
END-CODE
CODE IG_BLAST_IMPULSE_REG \ X = hit slot
  .fast BLAST-IMPULSE items-blast.fth rts
END-CODE
CODE IG-BLAST-IMPULSE ( slot -- )
  stx IG_TMP
  lda 0,x
  tax
  jsr IG_BLAST_IMPULSE_REG
  ldx IG_TMP
  inx
  inx
  rts
END-CODE
CODE IG-BLAST-BOMB ( slot -- )
  stx IG_TMP
  lda 0,x
  tax
  .fast BLAST-BOMB items-blast.fth ldx IG_TMP
  inx
  inx
  rts
END-CODE
\ Find the next hit in creation order. BOX2/SIZE2 are the blast frame.
FAST-WORDS item-walk.fth
PRIM IG_BLAST_IMPULSE_REG -
FAST: HAS-RULE? ( -- f ) \ for a blast: IG-BLAST-OTHER. The others only fly
  IT_ARROW IT?  IT_SKULL IT? OR  IT_JAR IT? OR  IT_BOMB IT? OR  IG_HELD C@ IS? OR  OFL C@ 4 AND 0<> OR ;
FAST: LOOSE? ( -- f ) \ treasure stays where it is: oExplosion.gml has no event for it
  OTYPE C@ 0<>  IT_EXPLOSION IT? 0= AND  IT_ARROW IT? TREASURE? 0= OR  AND  $80 MARKED? 0= AND  $08 MARKED? 0= IT_ARROW IT? OR  AND ;
FAST: BLASTED
  BEGIN IG_LOOT C@ MORE? WHILE TAKE
    IG_SLOT C@ IS? 0= IF  LOOSE? IF  OHP C@ IG_BLAST_BIT C@ AND 0= IF  TOUCHES? IF
      OHP C@ IG_BLAST_BIT C@ OR OHP C!                       \ each blast hits once
      IT_SNAKE IT? IT_SPIDER IT? OR 0= IF
        HAS-RULE? IF EXIT THEN
        OSTATUS C@ 238 AND OSTATUS C!  IG_BLAST_IMPULSE_REG  \ wakes, and keeps the mark for a centre in solid
    THEN THEN THEN THEN THEN
  REPEAT NOTHING ;
FAST: IG-NEXT-BLAST ( -- slot|-1 ) WALK BLASTED GIVE ;
