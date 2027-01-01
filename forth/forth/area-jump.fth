\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-jump.fth: frog, fire frog and zombie, `hopper` in reference/area-jungle.js. Bank 40.
\ The rule: forth/stitch/hopper.fth. Here is what it leaves behind.
HEX
CODE AFROGBOMB \ a fire frog is gone: a bomb, going off after 120 steps
  lda #IT_FROGBOMB
  jsr ATHING
  bcc full
  lda #120
  sta OTIMERL,x
  lda #12              \ from 6 left to 6 right, 4 above to 8 below
  sta OWIDTH,x
  sta OHEIGHT,x
  ldx AMINE
full: rts
END-CODE
CODE ASKULL \ a zombie is gone: its skull flies off
  lda AREA_NUMBER
  cmp #1
  bne skull
  lda #26
  ldy #8
  jsr AFX_AT
skull: lda #3
  jsr MROLLN
  eor #$FF             \ -(1 + n)
  sta MAY
  jsr AROLL4
  sta MAX
  jsr AROLL4
  eor #$FF
  sec
  adc MAX              \ the first - the second
  sta MAX
  lda #MT_SKULL
  jsr ATHING
  bcc full
  lda MAX
  sta OVXH,x
  lda MAY
  sta OVYH,x
  ldx AMINE
full: rts
END-CODE
CODE ASTILL \ no speed; A = 0
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  rts
END-CODE
CODE AFROG_MARK \ compiler/area-beasts.js links GB_WOKEN here; the creature test has no picture lists
  rts
  .byte 0 0 0 0 0 0
END-CODE
CODE MCOIN \ A = 0 or 1, by the top bit of a roll; X and Y stay
  jsr MROLL
  asl a
  lda #0
  rol a
  rts
END-CODE
CODE AQUENCH \ a fire frog in water: the same slot becomes a frog, made last. One that dies in this step leaves its bomb too
  jsr MCOIN
  sta OFACE,x
  ldy #0               \ MXL, MXH, MYL, MYH
keep: lda MXL,y
  pha
  iny
  cpy #4
  bne keep
  jsr AMOVE
  lda OHP,x
  beq bomb
  bmi bomb
  jsr ACRUSHED
  bcc whole
bomb: jsr AFROGBOMB
whole: pla
  sta OYH,x
  pla
  sta OYL,x
  pla
  sta OXH,x
  pla
  sta OXL,x
  lda #AT_FROG
  sta OTYPE,x
  lda #$0A
  sta OFL,x
  lda #$FF
  sta OSOURCE,x
  lda #1
  sta OHP,x
  jsr ASTILL
  sta MTIME,x
  sta APIC,x
  lda #2
  sta OSTATUS,x
  sta MFATE
  jmp AFROG_MARK       \ an item can kill it before its next picture
END-CODE
CODE AHOPPER_CONTACT \ the game links this contact to the shared queue
  jmp ATOUCH
  .rep 10
  .byte 0
  .end
END-CODE
CODE AHOPPER \ the rule: forth/stitch/hopper.fth
  .fast HOPPER hopper.fth rts
END-CODE
DECIMAL
