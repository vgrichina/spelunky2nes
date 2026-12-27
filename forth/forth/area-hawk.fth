\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-hawk.fth: `hawkman` in reference/area-temple.js, the yeti's brother. Bank 50, behind area-more.fth and what it shares with area-ice.fth.
\ MSTAT: 0 stands, 1 walks, 2 runs at the hero, 3 throws him, 98 stunned, 99 dead
\ His record: AR0 steps of his pictures, AR1 steps until his next look, AR2 bit 0 has been thrown, bit 1 has touched the floor since, bit 2 his pictures run twice as fast,
\ bit 4 dead, bit 5 counted, or nobody's kill
HEX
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
CODE AHAWK_ANIMATE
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
  jsr AJOIN
  lda #0
  rts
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
CODE AHAWKMAN \ the hawkman in slot X, or a look that has met the hero: see compiler/area-mobs-cut.js. A = 0: done
  lda OTYPE,x
  cmp #AT_HAWKMAN
  beq hawk
  jsr AWAKES
  lda #0
  rts
hawk:
  jsr ASPLIT
  ldy AREC
  lda AR2,y
  lsr a
  lda #0
  bcc high
  lda #16
high: sta MBOX
  cpx MHOLDS
  bne free
  jsr APLACE
  jsr sinks
  bcs gone
  jsr ACARRIED
  jsr APLACE
  lda MBOX
  jsr MLOAD
  jmp now
free: jsr AFARTURN
  cmp #0
  beq joins
  lda MBOX
  jsr MLOAD
  lda AWET
  and #2
  beq now
  jsr middle
  jsr AHAWK_LAVA
  bcs gone
  lda AHERO
  ora #$80
  bne hasmid
gone: jsr ALETGO
  lda #32              \ a picture that GONE of game-gone.fth does not count: no blood
  sta OANIM,x
  jsr AENDS
  lda #0
  rts
joins: jsr AJOIN
  lda #0
  rts
sinks: lda AWET        \ carry set: lava has closed over him
  and #2
  clc
  beq narrow
  jsr middle
  jmp ADROWNS
middle: lda #8         \ of his pictures, some are 24 wide
  ldy APIC,x
  cpy #AP_HAWKMAN+2
  bcc narrow
  cpy #AP_HAWKMAN+4
  bcc broad
  cpy #AP_HAWKMAN+8
  bcc narrow
broad: lda #12
narrow: rts
now: jsr middle
hasmid: tay
  lda OHP,x
  sta MSGX             \ see below: he dies here
  lda #154
  jsr AWIDER
  lda AGRAV            \ spikes and lava: no weight. On spikes he is dead at once
  bne unhurt
  lda OVYL,x
  cmp #51
  bne nokill
  lda MSGX
  beq unhurt
  bmi unhurt
  lda #99
  sta MSTAT,x
nokill: ldy AREC       \ nobody's
  lda AR2,y
  ora #32
  sta AR2,y
unhurt: jsr AMOVE
  cpx MHOLDS
  beq h1
  lda AGRAV
  jsr MFALL
h1: lda MSTAT,x
  cmp #98
  ldy #12              \ who lies is crushed at another place
  bcs lies
  cpx MHOLDS
  beq m2
  ldy #8
lies: lda #8
  jsr ASOLID
  bcc m2
  lda #20              \ sndCavemanDie
  sta OLDNOISE
  jmp gone
m2: lda MSTAT,x
  cmp #98
  bcs m4
  lda OHP,x
  beq dead
  bpl m4
dead: lda #99
  sta MSTAT,x
m4: lda MSTAT,x
  cmp #98
  beq m1
  ldy MCB
  beq m1
  ldy #0
  tya
  sta OVYL,x
  sta OVYH,x
  lda MSTAT,x
m1: tay
  beq stands
  cpy #2
  bcc walk
  beq runs
  cpy #98
  bcs lying
  jmp slows            \ he throws
walk: jmp walks
lying: beq stun
  jmp still
runs: ldy AREC
  lda AR2,y
  ora #4
  sta AR2,y
  jsr turned
  lda #3
  jsr AFORWARD
  lda MCB
  beq ru
  lda #0
  ldy #$F0
  jsr ASOLID
  bcs ru
  lda #6
  jsr AUPWARD
ru: jmp slows
stands: lda MCB
  beq s1
  jsr ASIDES
  lda MSGX
  ora MSGY
  and #2
  beq s1
  lda #6               \ a wall beside him: he jumps
  jsr AUPWARD
  lda #1
  jsr AFORWARD
  sec
  lda MTIME,x
  sbc #10
  sta MTIME,x
s1: lda OVYH,x
  bpl s2
  lda MCT
  beq s2
  lda #0
  sta OVYL,x
  sta OVYH,x
s2: lda MTIME,x
  beq goes
  cmp #246             \ below 0 after a jump
  bcs goes
  lda MCB
  beq looks
  dec MTIME,x
  bne looks
goes: lda #0
  sta MTIME,x
  jsr AGOES
looks: jsr AHLOOKS
  jmp slows
walks: jsr turned
  lda #128             \ 1.5
  sta OVXL,x
  ldy OFACE,x
  lda ways,y
  sta OVXH,x
  jsr ASIDES
  ldy OFACE,x
  lda MSGX,y
  lsr a
  bcs w1
  jsr AICEWAITS        \ an edge, also in the air
w1: lda #100
  jsr MROLLN
  cmp #0
  bne looks
  jsr AICEWAITS
  jmp looks
turned: lda MCL
  ora MCR
  beq w0
  jmp AFLIP
w0: rts
stun: ldy #AP_HAWKMAN+3 \ his picture: he lies stunned, falls, or slides
  lda OVXL,x
  ora OVXH,x
  beq p1
  ldy #AP_HAWKMAN+6
  bne p2
p1: lda OHP,x
  beq p0
  bpl p4
p0: ldy #AP_HAWKMAN+7
p2: sty MT
  ldy AREC
  lda AR2,y
  ldy MT
  and #2
  beq p4
  ldy #AP_HAWKMAN+4
  lda OVYH,x
  bmi p4
  iny
p4: tya
  sta APIC,x
  lda MCB
  beq r1
  ldy AREC
  lda AR2,y
  ora #2
  sta AR2,y
  bne r2
r1: cpx MHOLDS
  bne tumbles
r2: lda MTIME,x
  beq r3
  dec MTIME,x
  jmp tumbles
r3: ldy AREC
  lda AR2,y
  and #8               \ 256 more: only for one of Olmec's worshippers, see ARISES
  beq r4
  eor AR2,y
  sta AR2,y
  dec MTIME,x
  jmp tumbles
r4: lda OHP,x
  beq tumbles
  bmi tumbles
  lda #0
  sta MSTAT,x
  jsr ALETGO
  jmp slows
still: ldy AREC       \ dead: game-beasts.fth counts him once
  lda AR2,y
  and #16
  bne counted
  lda #20              \ sndCavemanDie
  sta OLDNOISE
counted: lda AR2,y
  ora #16
  sta AR2,y
  lda #AP_HAWKMAN+8
  sta APIC,x
  lda OVXL,x
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  beq tumbles
  lda #98
  sta MSTAT,x
tumbles: jsr ATUMBLE
  lda OHP,x
  beq t1
  bpl t2
t1: lda OVXL,x
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  bne t2
  lda #99
  sta MSTAT,x
t2: lda #16
  sta MBOX
  jsr AAGAIN
slows: jsr MSLOW
  lda MSTAT,x
  cmp #98
  beq flies
  bcs held
  cmp #3
  beq held
  lda OVXL,x
  ora OVXH,x
  beq l1
  lda #1
l1: clc
  adc #AP_HAWKMAN
  sta APIC,x
  bpl held
flies: sta MFLY
held: cpx MHOLDS
  bne touches
  ldy #AP_HAWKMAN+9
  lda OHP,x
  beq h2
  bpl h3
h2: iny
h3: tya
  sta APIC,x
touches: lda MSTAT,x
  cmp #98
  bcs animate
  jsr AMEETS
  bcc animate
  lda MDXL
  cmp #17
  bcs animate
  jsr AJOIN
  jsr AHAWK_OFFER
  lda #0
  rts
animate: jmp AHAWK_ANIMATE
ways: .byte $FE 1
END-CODE
DECIMAL
