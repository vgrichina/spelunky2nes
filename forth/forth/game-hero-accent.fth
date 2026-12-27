\ The stage knows the complete body before the accent is considered optional.
\ Front OAM has priority over its fallbacks. Hide the whole accent if any
\ of its scanlines would overflow, preserving every other sprite's order.
  jmp candidates
  jmp front
candidates:
  lda HERO_ACCENT_OAM
  cmp HERO_ACCENT_OAM+1
  beq done
  lda OAMNEXT
  beq band
  cmp #36
  bcc done
band:
  ldx HERO_ACCENT_OAM
  lda OAM,x
  sta GX
  sta GY
bounds:
  inx
  inx
  inx
  inx
  cpx HERO_ACCENT_OAM+1
  beq range
  lda OAM,x
  cmp GX
  bcs high
  sta GX
high:
  cmp GY
  bcc bounds
  sta GY
  bcs bounds
range:
  lda GY
  clc
  adc #16
  sta GY
  lda GX
  sec
  sbc #15
  sta GX+1
  ldx #0
  ldy #9
check:
  lda OAM,x
  cmp GX+1
  bcc next
  cmp GY
  bcs next
  dey
  beq exact
next:
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  bne check
done: clc
  rts

\ Nine sprites intersect the band, possibly on different lines. A count
\ can only increase when a sprite starts, so test those lines in the band.
exact:
  lda #0
  sta GI
probe:
  ldx GI
  lda OAM,x
  cmp GX
  bcc advance
  cmp GY
  bcs advance
  sta GPX
  ldx HERO_ACCENT_OAM
over:
  lda GPX
  sec
  sbc OAM,x
  cmp #16
  bcc count
  inx
  inx
  inx
  inx
  cpx HERO_ACCENT_OAM+1
  bne over
  beq advance
count:
  ldx #0
  ldy #9
one:
  lda GPX
  sec
  sbc OAM,x
  cmp #16
  bcs more
  dey
  beq hide
more:
  inx
  inx
  inx
  inx
  cpx OAMNEXT
  bne one
advance:
  lda GI
  clc
  adc #4
  sta GI
  cmp OAMNEXT
  bne probe
  clc
  rts
hide:
  ldx HERO_ACCENT_OAM
  lda #$F8
erase:
  sta OAM,x
  inx
  inx
  inx
  inx
  cpx HERO_ACCENT_OAM+1
  bne erase
  sec
  rts

\ The start of front gear is packed into bits 4–6 of the layer state.
\ It ends where the accents begin. Restore the accent span after checking.
front:
  lda HERO_LAYER_BUDGET
  and #6
  beq noFront
  lda HERO_ACCENT_OAM+1
  pha
  lda HERO_ACCENT_OAM
  pha
  sta HERO_ACCENT_OAM+1
  lda HERO_LAYER_BUDGET
  and #$70
  lsr a
  lsr a
  sta HERO_ACCENT_OAM
  jsr candidates
  pla
  sta HERO_ACCENT_OAM
  pla
  sta HERO_ACCENT_OAM+1
noFront: rts
