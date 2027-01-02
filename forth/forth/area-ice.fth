\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-ice.fth: `yeti` and `alien` in reference/area-ice.js. Bank 46, behind area-more.fth.
\ MSTAT: 0 stands, 1 walks, 3 throws the hero, 98 stunned, 99 dead
HEX
FAST-WORDS brothers.fth
\ --- alien ---
CODE AALIEN \ the rule: forth/stitch/alien.fth
  .fast ALIEN alien.fth rts
END-CODE
\ --- yeti ---
OTYPE CONSTANT SIGHT_TYPES
CODE ALOOKS
  .fast YETI-LOOK r3-areas-brothers.fth rts
END-CODE
FAST-WORDS rare-areas-ice.fth
CODE AYETIAT
  .fast YETI-CONTACT r3-areas-brothers.fth rts
END-CODE
CODE AYETI_ANIMATE
  lda AYA,x            \ his pictures: when he has thrown the hero he stands again
  and #15
  clc
  adc #1
  ldy APIC,x
  cmp lengths-AP_YETI,y
  bcc counts
  sbc lengths-AP_YETI,y
  cpy #AP_YETI+2
  bne counts
  pha
  lda #0
  sta MSTAT,x
  sta APIC,x
  pla
counts: sta MT
  lda AYA,x
  and #$F0
  ora MT
  sta AYA,x
  lda #0
  rts
lengths: .byte 2 8 14 10 2 2 2 2 2 10 2
END-CODE
CODE AYETI_RESTORE
  jsr APLACE
  lda AYB,x
  lsr a
  lda #0
  bcc load
  lda #16
load: jsr MLOAD
  jsr AYETIAT
  jmp AYETI_ANIMATE
END-CODE
CODE AYETI_OFFER
  jmp AYETI_RESTORE
  .rep 4
  .byte 0
  .end
END-CODE
CODE AYETI \ the rule: forth/stitch/yeti.fth
  .fast YETI yeti.fth rts
END-CODE
CODE AICE \ the creature in slot X. A = 0: done
  .fast ICE-STEP areas-steps.fth rts
END-CODE
DECIMAL
