\ Native blast impulses. The order of RNG draws follows world.blast.
DECIMAL
CODE IG_BLAST_IMPULSE_REG \ X=hit slot
  lda #3
  jsr IG_ROLL_REG
  clc
  adc #4
  sta IG_CONTACT
  ldy IG_SLOT
  lda OXL,x
  cmp OXL,y
  lda OXH,x
  sbc OXH,y
  bcc left
  lda OVXH,x
  clc
  adc IG_CONTACT
  jmp save
left: lda OVXH,x
  sec
  sbc IG_CONTACT
save: sta OVXH,x
  lda OYL,x
  cmp OYL,y
  lda OYH,x
  sbc OYH,y
  bcc up
  lda OVYH,x
  clc
  adc #6
  jmp savey
up: lda OVYH,x
  sec
  sbc #6
savey: sta OVYH,x
  rts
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
  jsr IG_DETACH_ONE
  lda #5
  jsr IG_ROLL_REG
  clc
  adc #4
  sta OTIMERL,x
  lda #0
  sta OTIMERH,x
  lda OSTATUS,x        \ one that slept out of sight burns from now on: DOZES in item-rest.fth
  and #$FB
  sta OSTATUS,x
  ldy IG_SLOT
  lda OYL,x
  cmp OYL,y
  lda OYH,x
  sbc OYH,y
  bcs horizontal
  lda #3
  jsr IG_ROLL_REG
  clc
  adc #2
  eor #255
  clc
  adc #1
  sta OVYH,x
  lda #0
  sta OVYL,x
horizontal: lda #3
  jsr IG_ROLL_REG
  clc
  adc #2
  sta IG_CONTACT
  ldy IG_SLOT
  lda OXL,x
  cmp OXL,y
  lda OXH,x
  sbc OXH,y
  bcc left
  lda IG_CONTACT
  bne save
left: lda #0
  sec
  sbc IG_CONTACT
save: sta OVXH,x
  lda #0
  sta OVXL,x
  ldx IG_TMP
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
