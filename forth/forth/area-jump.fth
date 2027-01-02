\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-jump.fth: frog, fire frog and zombie, `hopper` in reference/area-jungle.js. Bank 40.
\ The rule: forth/stitch/hopper.fth. Here is what it leaves behind.
HEX
CODE AFROGBOMB \ a fire frog is gone: a bomb, going off after 120 steps
  lda #IT_FROGBOMB
  jsr ATHING
  bcc full
  .fast FIRE-FROG-BOMB areas-events.fth full: rts
END-CODE
CODE ASKULL \ a zombie is gone: its skull flies off
  .fast ZOMBIE-SKULL areas-drops.fth rts
END-CODE
CODE ASTILL \ no speed; A = 0
  .fast STILL areas-motion.fth rts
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
  .fast BECOME-FROG areas-events.fth jmp AFROG_MARK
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
