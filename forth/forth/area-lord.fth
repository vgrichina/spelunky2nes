\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-lord.fth: `tombLord`, `spit` and `fly` in reference/area-temple.js. Bank 51, behind area-more.fth and what it shares with area-king.fth,
\ area-ufo.fth and area-hawk.fth.
\ Tomb lord: MSTAT 0 stands, 1 walks, 2 turns, 3 spits; pictures 0-3 look left, 4-7 right. His record: AR0 = steps until he may spit again, AR1 = steps of
\ his pictures, AR2 bits 0-4 = steps until he feels a blow again. AYA and AYB are the spear traps' in the temple.
\ Fly: its place is its middle, MTIME = 256ths of y, OVXH = whole pixels. In the order, but nobody finds it: no box in ABOX.
\ On level 13 he leaves the sceptre, type $FD: ASCEPTRE.
HEX
FAST-WORDS giants.fth
7AA4 CONSTANT AREA_LEVEL_NO   \ HLEVEL
0637 CONSTANT AREA_ITEM_EPOCH \ ITEM_EPOCH
\ A fly has no hitbox: here its type is asked before its place, for the crowded searches. Else as in area-finds.fth.
CODE AFINDS \ after MBOXES; Y = place in MORDER: carry set, X = the next creature that touches the box, and Y = the place after it
loop: cpy MCOUNT
  bcs none
  ldx MORDER,y
  iny
  lda OTYPE,x
  cmp #AT_FLY
  beq loop
  sec
  lda MC0
  sbc OXL,x
  sta MT
  lda MC1
  sbc OXH,x
  beq right
  cmp #$FF
  bne loop
  sta MI
  lda MT
  cmp #AB_LEFT
  bcc loop
  bcs near
right: sta MI
  lda MT
  sbc #AB_RIGHT
  bcc near
  cmp MP4
  bcs loop
near: sty MT2
  lda OTYPE,x
  tay
  lda ABOX,y           \ 0: gone in this step, or no creature
  beq no
  bpl t
  jsr ALOWER
t: tay
  clc
  lda MT
  adc FX,y
  sta MT
  lda MI
  adc #0
  bne no
  lda FW,y             \ width - 1
  clc
  adc MP4
  sbc MT               \ carry is clear: one less
  bcc no               \ carry is set
  lda MR0
  sbc OYL,x
  sta MT
  lda MR1
  sbc OYH,x
  sta MI
  clc
  lda MT
  adc FY,y
  sta MT
  lda MI
  adc #0
  bne no
  lda FH,y
  clc
  adc MP5
  sbc MT               \ carry is clear: one less
  bcc no
  ldy MT2              \ carry is set
  rts
no: ldy MT2
  bne loop
none: clc
  rts
END-CODE
CODE AFLY_SPEED \ sideways as fast as the fly in slot MSGY
  ldy MSGY
  lda OVXH,y
  sta OVXH,x
  rts
END-CODE
CODE AFLY_HELD \ Z clear: he holds it
  lda #0
  cpx MHOLDS
  bne no
  lda #1
no: cmp #0
  rts
END-CODE
CODE AFLY_HAWK \ no 256 more
  lda APIC,x
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda AR2,y
  and #$F7
  sta AR2,y
  rts
END-CODE
CODE AFLYHITS \ the fly in slot MSGY meets the creature in slot X
  .fast FLY-HITS flyhits.fth rts   \ the rule: forth/stitch/flyhits.fth
END-CODE
CODE ASEEN \ 2C-2F = the fly's place, rounded; its 256ths of y are in MTIME
  .fast SEEN-FLY r3-areas-ufo.fth rts
END-CODE
CODE AFLIES \ y by its speed
  .fast GLIDE-FLY r3-areas-ufo.fth rts
END-CODE
CODE FLY_AWAY
  .fast FLY-IN-VIEW r3-areas-lord.fth lda MROW
  lsr a
  rts
END-CODE
CODE FLY_AT_WALL \ carry set: something solid. Leaves its place for FLY_AT_HIM
  jsr ASEEN
  lda #$FC
  tay
  jsr APUT
  lda #7
  tay
  jsr AHITS
  rts
END-CODE
CODE FLY_AT_HIM
  .fast FLY-CONTACT r3-areas-lord.fth lda MROW
  lsr a
  rts
END-CODE
CODE FLY_THROWS_HIM \ the way it flies, and up; stunned for 20 steps
  .fast FLY-THROWS areas-motion.fth rts
END-CODE
CODE FLY_HITS_ANOTHER \ carry set: it has hit the first creature that it touches; a damsel only if there is no other. X stays
  stx MSGY       \ the first creature that it touches; a damsel only if there is no other
  lda #8
  tay
  jsr ASEARCH
  lda #$FF
  sta MSGX
one: jsr AFINDS
  bcc last
  lda OTYPE,x
  cmp #AT_TOMBLORD
  beq one
  cmp #$E3             \ a ghost feels nothing
  beq one
  cmp #MT_DAMSEL
  bne hit
  lda MSGX
  bpl one
  stx MSGX
  bmi one
last: ldx MSGX
  bmi miss
hit: jsr AFLYHITS
  ldx MSGY
  sec
  rts
miss: ldx MSGY
  clc
  rts
END-CODE
CODE AFLYBITES \ the fly in slot X, where it is now. The rule: forth/stitch/fly.fth
  .fast FLY-MEETS fly.fth rts
END-CODE
CODE AFLYGOES
  .fast MOVE-FLY r3-areas-lord.fth rts
END-CODE
FAST-WORDS rare-areas-lord.fth
CODE ASPITS
  .fast SPIT-FLY r3-areas-lord.fth rts
END-CODE
MSTAT CONSTANT MSTAT_ARRAY
OTYPE CONSTANT LORD_TYPES
CODE ALORDWAITS
  .fast OTHER-LORD-SPITS r3-areas-lord.fth lda MROW
  lsr a
  rts
END-CODE
CODE ALAVABELOW \ carry set: lava at (x + 16, y + 30)
  lda #16
  ldy #30
  jsr AKIND
  tay
  lda ALIQ,y
  bmi yes
  and #2
  beq no
  lda MYL
  clc
  adc #30
  and #15
  bne yes
no: clc
  rts
yes: sec
  rts
END-CODE
CODE ASCEPTRE \ on level 13 he leaves it 16 right of and below his place. X stays
  .fast DROP-SCEPTRE areas-events.fth rts
END-CODE
CODE ALORDTIMES \ how long his pictures stay
  .byte 16 24 28 56
END-CODE
CODE ALORD \ the rule: forth/stitch/lord.fth
  .fast TOMB-LORD lord.fth rts
END-CODE
CODE ALORDS \ the creature in slot X. A = 0: done
  .fast LORD-STEP areas-steps.fth rts
END-CODE
DECIMAL
