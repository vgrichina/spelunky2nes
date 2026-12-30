\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-hawk.fth: `hawkman` in reference/area-temple.js, the yeti's brother. Its rule: forth/stitch/hawkman.fth. Bank 50, behind area-more.fth and what it shares with area-ice.fth.
\ MSTAT: 0 stands, 1 walks, 2 runs at the hero, 3 throws him, 98 stunned, 99 dead
\ His record: AR0 steps of his pictures, AR1 steps until his next look, AR2 bit 0 has been thrown, bit 1 has touched the floor since, bit 2 his pictures run twice as fast,
\ bit 4 dead, bit 5 counted, or nobody's kill
HEX
FAST-WORDS brothers.fth
CODE AHLOOKS \ his look flies along the row every sixth step
  ldy AREC
  lda AR1,y
  beq now
  sec
  sbc #1
  sta AR1,y
  rts
now: lda #5
  sta AR1,y
  lda OFACE,x
  sta MT2
  lda #MT_SIGHT
  jsr ATHING
  bcc full
  lda #$0A
  ldy MT2
  bne right
  lda #$F6
right: sta OVXH,x
  lda #$0A
  sta OFL,x
  lda MXL
  sta OXL,x
  lda MXH
  sta OXH,x
  lda MYL
  sta OYL,x
  lda MYH
  sta OYH,x
  lda H_TIME           \ its time of birth
  sta OTIMERL,x
  lda H_TIME+1
  sta OEXTRA,x
  txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
  ldx AMINE
full: rts
END-CODE
CODE ADROWNS \ carry set: the line above his picture is in lava. A = its middle
  ldy #15              \ one row more: y - 1 may be above the map
  jsr AKIND
  lda MCOL
  clc
  adc #1               \ the cell above the one AKIND looks at
  tay
  lda (MP),y
  tay
  lda ALIQ,y
  bmi yes
  and #2
  beq no
  lda MYL              \ the surface begins one line lower
  and #15
  cmp #1
  bne yes
no: clc
  rts
yes: sec
  rts
END-CODE
CODE AHAWK_LAVA \ A = middle. Carry set if covered; MC1 is the kind at (middle, y+14)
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
CODE AHAWKAT \ hawkTouch: he lands on it, or is thrown over its head
  lda MSTAT,x
  cmp #98
  bcs out
  jsr AMEETS
  bcc out
  lda MDXL             \ at most 8 from its middle
  bmi out
  cmp #17
  bcs out
  lda H_STUN
  bne side
  lda #5
  jsr ASTOMPED
  bcc side
  jsr ASTOMP_CREDIT
  lda MT
  jsr ALESS
  jsr ATHROWN
  lda #200
  sta MTIME,x
  ldy AREC
  lda AR2,y
  and #$FB
  sta AR2,y
out: rts
side: lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne out
  lda #8
  ldy #$FC
  jsr ASOLID
  bcs bites            \ no room to throw him
  lda MSTAT,x
  cmp #3
  beq out
  lda #3
  sta MSTAT,x
  lda #2
  sta APIC,x
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta H_VX
  sta H_VY
  sta H_BOUNCED
  sta H_BOUNCED+1
  sta H_STUN+1
  sta H_WALLHURT+1
  lda MDXL
  cmp #9
  lda #0
  rol a
  sta OFACE,x
  tay
  clc
  lda OXL,x
  adc beside,y
  sta H_X
  lda OXH,x
  adc #0
  sta H_X+1
  lda OYL,x
  sta H_Y
  lda OYH,x
  sta H_Y+1
  lda flung,y
  sta H_VX+1
  sta MQX
  lda #$FA
  sta H_VY+1
  sta MOBVY            \ without a sound
  sta MQX+1
  lda #1
  sta H_STUN
  sta H_WALLHURT
  jmp MLOSE
bites: jmp ABITE
beside: .byte 16 0
flung: .byte $FA 6
END-CODE
CODE ARISES \ X = slot of a hawkman just made: he has knelt before Olmec, and is thrown off, stunned for 300 steps. X stays
  lda APIC,x
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda AR2,y
  ora #8
  sta AR2,y
  lda #44
  sta MTIME,x
  lda #98
  sta MSTAT,x
  lda #1
  sta OHP,x
  lda #0
  sta OVXL,x
  sta OVYL,x
  lda #$FD             \ -3
  sta OVXH,x
  lda #$FB             \ -5
  sta OVYH,x
  rts
END-CODE
CODE AWAKES \ a look has met the hero: all hawkmen whose picture is less than 100 from his run at him. X stays
  txa                  \ not into MSAVE: the whole step keeps the stack pointer there
  pha
  ldy MCOUNT
loop: dey
  bmi out
  sty MJ
  ldx MORDER,y
  lda OTYPE,x
  cmp #AT_HAWKMAN
  bne next
  lda MSTAT,x
  cmp #98
  bcs next
  jsr APLACE
  jsr ADX
  jsr ADY
  jsr AHEROBOX
  lda APIC,x
  and #15
  tay
  lda MDXH
  beq right
  cmp #$FF
  bne next
  lda MDXL
  bpl next
  ldy AHERO            \ he is to the left: his right edge - ours
  clc
  adc AHR,y
  sta MAX
  jsr picture
  lda MAX
  sec
  sbc APX,y
  jsr below
  jmp setx
right: lda MDXL
  bmi next
  sec
  sbc APW,y
  sec
  sbc APX,y
  ldy AHERO
  clc
  adc AHR,y
  sec
  sbc AHW,y
  jsr above
setx: sta MAX
  jsr picture
  lda MDYH
  beq under
  cmp #$FF
  bne next
  lda MDYL
  bpl next
  sec
  sbc APY,y
  jsr below
  jmp sety
under: lda MDYL
  bmi next
  sec
  sbc APH,y
  sec
  sbc APY,y
  ldy AHERO
  sec
  sbc AHH,y
  jsr above
sety: sta MAY
  jsr MSQUARE
  cmp #$27
  bcc wakes
  bne next
  lda MT
  cmp #$10
  bcs next
wakes: lda #2
  sta MSTAT,x
next: ldy MJ
  jmp loop
out: pla
  tax
  rts
picture: lda APIC,x
  and #15
  tay
  rts
below: bpl none        \ how far below 0
  eor #$FF
  clc
  adc #1
  rts
above: bpl some
none: lda #0
some: rts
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
  jsr AHAWKAT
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
