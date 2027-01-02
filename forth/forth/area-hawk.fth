\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-hawk.fth: `hawkman` in reference/area-temple.js, the yeti's brother. Its rule: forth/stitch/hawkman.fth. Bank 50, behind area-more.fth and what it shares with area-ice.fth.
\ MSTAT: 0 stands, 1 walks, 2 runs at the hero, 3 throws him, 98 stunned, 99 dead
\ His record: AR0 steps of his pictures, AR1 steps until his next look, AR2 bit 0 has been thrown, bit 1 has touched the floor since, bit 2 his pictures run twice as fast,
\ bit 4 dead, bit 5 counted, or nobody's kill
HEX
FAST-WORDS brothers.fth
CODE AHLOOKS
  .fast HAWK-LOOK r3-areas-brothers.fth rts
END-CODE
CODE ADROWNS \ A = middle. Carry set if covered; MC1 is the kind at (middle, y+14)
  sta AHERO
  ldy #15
  jsr AKIND
  sta MC1
  ldy MCOL
  iny
  lda (MP),y
  tay
  lda MYL
  and #15
  cmp #1
  bne above
  sty MC1              \ y+14 is one row earlier than y+15 only here
above: lda ALIQ,y
  bmi yes
  and #2
  beq no
  lda MYL
  and #15
  cmp #1
  bne yes
no: clc
  rts
yes: sec
  rts
END-CODE
CODE AHAWK_TOUCH
  .fast HAWKMAN-TOUCH hawkman.fth rts
END-CODE
CODE ARISES \ X = slot of a hawkman just made: he has knelt before Olmec, and is thrown off, stunned for 300 steps. X stays
  .fast RISES areas-hawk.fth rts
END-CODE
CODE HAWK_DISTANCE
  .fast MEASURE-HAWK r3-areas-brothers.fth rts
END-CODE
THINGS CONSTANT HAWK_THINGS
CODE AWAKES
  .fast WAKE-HAWKS r3-areas-brothers.fth rts
END-CODE
CODE AHAWK_ANIMATE \ the last thing in its step
  ldy AREC             \ his pictures: when he has thrown the hero he stands again
  lda AR2,y
  and #4
  cmp #4               \ two steps at once if he has run
  lda AR0,y
  adc #1
  ldy APIC,x
  cmp lengths-AP_HAWKMAN,y
  bcc counts
  sbc lengths-AP_HAWKMAN,y
  cpy #AP_HAWKMAN+2
  bne counts
  pha
  lda #0
  sta MSTAT,x
  lda #AP_HAWKMAN
  sta APIC,x
  pla
counts: ldy AREC
  sta AR0,y
  jmp AJOIN
lengths: .byte 2 8 14 10 2 2 2 2 2 10 2
END-CODE
CODE AHAWK_RESTORE
  jsr ASPLIT
  jsr APLACE
  ldy AREC
  lda AR2,y
  lsr a
  lda #0
  bcc load
  lda #16
load: jsr MLOAD
  jsr AHAWK_TOUCH
  jmp AHAWK_ANIMATE
END-CODE
CODE AHAWK_OFFER
  jmp AHAWK_RESTORE
  .rep 4
  .byte 0
  .end
END-CODE
CODE AHAWK_STEP
  .fast HAWKMAN hawkman.fth rts
END-CODE
CODE AHAWKMAN \ the hawkman in slot X, or a look that has met the hero: see compiler/area-mobs-cut.js. A = 0: done
  lda OTYPE,x
  cmp #AT_HAWKMAN
  beq hawk
  jsr AWAKES
  jmp done
hawk: jsr AHAWK_STEP
done: lda #0
  rts
END-CODE
DECIMAL
