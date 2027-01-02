\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Included behind MADOPT, of which the mines and the areas have one each: mobs-loop.fth, area-common.fth.
CODE MNEW \ find what WAKE-OBJECTS has made: a creature's flags are then 3
  ldx #56
group: lda OFL,x
  cmp #3
  beq some
  lda OFL+1,x
  cmp #3
  beq some
  lda OFL+2,x
  cmp #3
  beq some
  lda OFL+3,x
  cmp #3
  beq some
  lda OFL+4,x
  cmp #3
  beq some
  lda OFL+5,x
  cmp #3
  beq some
  lda OFL+6,x
  cmp #3
  beq some
  lda OFL+7,x
  cmp #3
  beq some
next: txa
  sec
  sbc #8
  tax
  bpl group
  rts
some: stx MI
  lda #8
  sta MJ
one: lda OFL,x
  cmp #3
  bne not
  lda OTYPE,x
  beq free
  jsr MADOPT
  jmp not
free: sta OFL,x
not: inx
  dec MJ
  bne one
  ldx MI
  jmp next
END-CODE
