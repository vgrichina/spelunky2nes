\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-mantrap.fth: `manTrap` in reference/area-jungle.js. Bank 42, behind area-more.fth.
\ MSTAT: 0 stands, 1 walks, 96 sleeps, 97 eats, 98 stunned. AR1: count of its pictures, two steps each
HEX
7202 CONSTANT MKALL
720A CONSTANT MVOID
7F37 CONSTANT AFLUNG   \ as in area-monkey.fth; bit 6: a man trap with a shopkeeper in it was killed
CODE ATRAPBOX \ A = 16 * the number of its box
  ldy AREC
  lda AR2,y
  lsr a
  lda #0
  bcc high
  lda #16
high: rts
END-CODE
CODE AFX_MANTRAP \ no effect in the creature test; its doorway is filled by compiler/area-beasts.js
  rts
  .byte 0 0 0 0 0 0
END-CODE
CODE ASPITS \ it is gone, and if it has eaten a living shopkeeper he comes out in its slot, made last
  jsr AFX_MANTRAP
  ldy AREC
  lda AR2,y
  and #2
  bne out
  jmp AENDS
out: jsr AENDS
  lda #14              \ oManTrap.gml:74,155, releasing the shopkeeper
  sta OLDNOISE
  inc MFATE            \ 2
  jsr AHALT
  sta OANIM,x          \ no picture of his yet
  sta MTIME,x
  sta OFACE,x
  cpx MHOLDS           \ who carried it does not carry him
  bne free
  ldy #$FF
  sty MHOLDS
  sty MHOLDS+1
free: inx              \ a bomb that stuck to the trap does not stick to him: 255 is nobody, IG_FOLLOW_ONE of item-profile.fth
  stx MT
  dex
  ldy #63
stuck: lda OANIM,y
  cmp MT
  bne apart
  lda OTYPE,y
  cmp #$E8             \ IT_BOMB
  bne apart
  lda #$FF
  sta OANIM,y
apart: dey
  bpl stuck
  lda #0
  sta MT               \ a number that no other one in the level has: also none that sleeps yet, which
  stx MSX              \ is one with his gun that was never made
  beq first
again: ldx MSX
  lda MT
  adc #7               \ carry is set
  sta MT
first: lda MT
  lsr a
  lsr a
  lsr a
  tay
  cpy #7               \ the last one: there is no other
  bcs taken
  lda MKMADE
  eor #$FF
  and MKGUN
  and MBIT,y
  sec
  bne again
  ldy MCOUNT
loop: ldx MORDER-1,y
  lda OTYPE,x
  cmp #MT_SHOPKEEPER
  bne next
  lda OEXTRA,x
  and #$38
  cmp MT
  beq again
next: dey
  bne loop
taken: ldx MSX
  lda MT
  ora #1               \ kind of shop
  sta OEXTRA,x
  lsr a
  lsr a
  lsr a
  tay
  lda #0
  sta MHITS,y
  sta MKTURN,y
  sta MKFIRE,y
  lda MBIT,y
  ora MKMADE
  sta MKMADE
  lda MBIT,y           \ no gun
  eor #$FF
  and MKGUN
  sta MKGUN
  lda #MT_SHOPKEEPER
  sta OTYPE,x
  lda #$0A             \ awake from the next step on
  sta OFL,x
  lda #$FF
  sta OSOURCE,x
  lda #20
  sta OHP,x
  lda #2
  sta MSTAT,x
  sta OSTATUS,x
  rts
END-CODE
CODE ASTUNOVER \ A = 0: not in his hands. Carry set: the trap is gone
  sta MSGX
  ldy AREC
  lda MTIME,x
  bne less
  lda AR2,y
  and #4
  beq over
  lda AR2,y
  eor #4
  sta AR2,y
less: dec MTIME,x
no: clc
  rts
over: lda AR2,y
  and #2
  beq wakes
  jsr ASPITS
  sec
  rts
wakes: lda OHP,x
  beq no
  bmi no
  jsr APAUSES
  lda MSGX
  beq no
  jsr APLACE           \ out of the wall: the cells of where he carries it
  lda MBOX
  jsr MLOAD
  ldy #8
  lda #16
  jsr ASOLID
  lda #12
  bcs moves
  ldy #8
  lda #0
  jsr ASOLID
  lda #4
  bcc stays
moves: sta MT
  sec
  lda H_X
  sbc MT
  sta OXL,x
  lda H_X+1
  sbc #0
  sta OXH,x
stays: sec
  lda H_Y
  sbc #8
  sta OYL,x
  lda H_Y+1
  sbc #0
  sta OYH,x
  lda #2
  sta OSTATUS,x
  lda #0
  sta MQX
  sta MQX+1
  jsr MLOSE
  clc
  rts
END-CODE
CODE AEATS \ A = 1: to the right
  sta OFACE,x
  lda #0
  sta OVXL,x
  sta OVXH,x
  lda #97
  sta MSTAT,x
  lda #AP_MANTRAP+1
  sta APIC,x
  ldy AREC             \ bits 3 and 4: whom, for its picture. 0 him, 1 a damsel, 2 a caveman, 3 a shopkeeper
  lda AR2,y
  and #$E7
  sta AR2,y
  rts
END-CODE
CODE PREY_TURN \ carry set: it looks for prey in this step, every fourth
  stx AMINE
  txa
  eor H_TIME
  and #3
  bne no
  lda MCOUNT
  beq no
  sec
  rts
no: clc
  rts
END-CODE
CODE PREY_FOUND \ carry set: MSGX = a caveman, a damsel or a shopkeeper that touches it, in this order; MSGY = which of them
  lda #255
  sta MSGY             \ the best kind so far
  ldy #0
loop: ldx MORDER,y
  iny
  sty MR0
  lda OTYPE,x
  ldy #0
  cmp #MT_CAVEMAN
  beq prey
  iny
  cmp #MT_DAMSEL
  beq prey
  iny
  cmp #MT_SHOPKEEPER
  beq prey
next: ldy MR0
  cpy MCOUNT
  bcc loop
  ldx AMINE
  lda MSGY
  bpl found
  clc
  rts
found: sec
  rts
prey: cpy MSGY
  bcs next
  sty MR1
  sec                  \ x - ours: from -24 to 24 matters
  lda OXL,x
  sbc MXL
  sta MDXL
  lda OXH,x
  sbc MXH
  sta MDXH
  lda MDXL
  clc
  adc #32
  sta MT
  lda MDXH
  adc #0
  bne next
  lda MT
  cmp #64
  bcs next
  sec
  lda OYL,x
  sbc MYL
  sta MDYL
  lda OYH,x
  sbc MYH
  sta MDYH
  lda MDYL
  clc
  adc #32
  sta MT2
  lda MDYH
  adc #0
  bne next
  lda MT2
  cmp #64
  bcs next
  stx MSX
  ldx AMINE
  lda APIC,x
  tax                  \ our picture: 16 wide; its upper edge is APY+7, its lower one 16
  lda MT               \ 0 <= x + dx + w - 1 - ours, and that < 16 + w - 1
  clc
  adc right,y
  sec
  sbc #32
  bmi nope
  cmp reach,y
  bcs nope
  lda MT2
  clc
  adc below,y          \ lowest line - ours
  sec
  sbc #39
  sec
  sbc APY,x
  bmi nope
  lda MT2
  clc
  adc above,y
  cmp #48              \ 32 + 16
  bcs nope
  lda MSX
  sta MSGX
  sty MSGY
  tya
  beq best
nope: ldx MSX
  jmp next
best: ldx AMINE
  sec
  rts
right: .byte 14 5 13   \ pictures of the three: x + w - 1, y + h - 1, w + 15, y
below: .byte 15 7 15
reach: .byte 29 27 27
above: .byte 0 $F8 1
END-CODE
CODE PREY_EATEN \ it turns to its prey and eats; the picture of who is GONE in game-gone.fth does not count
  ldx MSGX
  lda #32
  sta OANIM,x
  lda OXL,x            \ its x > ours
  sta MT
  lda OXH,x
  sta MT2
  ldx AMINE
  lda MXL
  cmp MT
  lda MXH
  sbc MT2
  lda #0
  bcs left
  lda #1
left: jmp AEATS
END-CODE
CODE PREY_LIVES \ carry set: it was alive
  ldy MSGX
  lda OHP,y
  beq no
  bmi no
  sec
  rts
no: clc
  rts
END-CODE
CODE PREY_DISARM \ a shopkeeper's gun flies out of it
  ldx MSGX
  lda OEXTRA,x     \ his number
  lsr a
  lsr a
  lsr a
  and #7
  tay
  lda MBIT,y
  and MKGUN
  beq none
  eor MKGUN
  sta MKGUN
  lda #3
  jsr MROLLN
  clc
  adc #4
  sta MSGY
  lda #3
  jsr MROLLN
  clc
  adc #4
  ldy OVXH,x
  bpl ahead
  eor #$FF
  clc
  adc #1
ahead: sta MR1
  jsr MHERE
  ldy AMINE
  sty MR0
  lda #MT_SHOTGUN
  jsr ATHING           \ from his middle. AMINE is he now
  bcc full
  lda MR1
  sta OVXH,x
  lda MSGY
  sta OVYH,x
full: ldx MR0
  stx AMINE
  lda #2
  sta MSGY
  jsr MHERE
none: ldx AMINE
  rts
END-CODE
CODE PREY_GONE
  ldx MSGX
  jsr MREMOVE
  ldx AMINE
  rts
END-CODE
CODE PREY_LAST \ carry set: that was the last shopkeeper alive
  lda MKMADE
  cmp MKALL
  bne more             \ one has never been near
  ldy MCOUNT
keepers: dey
  bmi none
  ldx MORDER,y
  lda OTYPE,x
  cmp #MT_SHOPKEEPER
  bne keepers
  lda OHP,x
  beq keepers
  bmi keepers
more: ldx AMINE
  clc
  rts
none: ldx AMINE
  sec
  rts
END-CODE
CODE APREY \ the rule: forth/stitch/prey.fth
  .fast EATS-PREY prey.fth rts
END-CODE
CODE ATRAP_FINISH \ hero contact, then prey and animation
  jsr AMEETS
  bcc prey
  lda MDXL             \ at most 8 from its middle
  bmi prey
  cmp #17
  bcs prey
  lda MSPIKES
  bne feet
  lda MSTAT,x
  cmp #97
  bne side
feet: lda H_STUN
  bne side
  lda #5
  jsr ASTOMPED
  bcc side
  jsr ASTOMP_CREDIT
  lda MT
  jsr ALESS
  jsr ATHROWN
  lda #200
  jsr stunned
  jmp anim
prey: jsr APREY
  jmp anim
side: lda AHIDDEN
  ora H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne prey
  lda MSTAT,x
  cmp #97
  bcs prey
  lda MDXL             \ he is eaten
  cmp #9
  lda #0
  rol a
  jsr AEATS
  lda #<9999
  sta H_INVINCIBLE
  lda #>9999
  sta H_INVINCIBLE+1
  lda #1
  sta AHIDDEN
  sta H_BOUNCED
  sta H_DEAD
  lda #0
  sta H_BOUNCED+1
  sta H_DEAD+1
  sta H_HP
  sta H_HP+1
  ldy OFACE,x
  lda ways,y
  sta MQX
  lda #$FC
  sta MQX+1
  jsr MLOSE
anim: ldy AREC
  lda AR1,y
  clc
  adc #1
  ldy APIC,x
  cmp lengths-AP_MANTRAP,y
  bcc counts
  sbc lengths-AP_MANTRAP,y
  ldy AREC
  sta AR1,y
  lda MSTAT,x
  cmp #97
  bne a1
  dec MSTAT,x          \ it falls asleep
  lda #AP_MANTRAP+2
  sta APIC,x
  bne joins
a1: lda APIC,x
  cmp #AP_MANTRAP+2
  bne joins
  lda #98              \ and wakes, stunned for 400 steps
  sta MSTAT,x
  sta MFLY
  inc APIC,x
  lda #144
  jsr stunned
  ora #4
  sta AR2,y
joins: jsr AJOIN
  lda #0
  rts
counts: ldy AREC
  sta AR1,y
  jsr AJOIN
  lda #0
  rts
stunned: sta MTIME,x
  ldy AREC
  lda AR2,y
  and #$FB
  sta AR2,y
  rts
lengths: .byte 8 28 32 10
ways: .byte $FE 2
END-CODE
CODE ATRAP_RESTORE
  jsr ASPLIT
  jsr APLACE
  jmp ATRAP_FINISH
END-CODE
CODE ATRAP_OFFER
  jmp ATRAP_RESTORE
  .rep 4
  .byte 0
  .end
END-CODE
CODE ATRAP_LATE
  jsr ACONTACT_RANDOM_IN
  jsr ATRAP_RESTORE
  jmp ACONTACT_RANDOM_OUT
END-CODE
CODE ATRAPDIES \ who was in it comes out
  ldy AREC
  lda AR2,y
  and #2
  beq d1
  lda OSTATUS,x
  and #$40
  bne d1
  lda OFRAME,x         \ his slot is not empty then: this kill is counted by GB_AFTER. FF: spikes or lava did it
  cmp #$FF
  beq d1
  lda #$40
  ora AFLUNG
  sta AFLUNG
d1: jmp ASPITS
END-CODE
CODE ATRAP \ the rule: forth/stitch/mantrap.fth
  .fast MAN-TRAP mantrap.fth rts
END-CODE
CODE AMANTRAP \ the creature in slot X. A = 0: done
  jsr ATRAP
  lda #0
  rts
END-CODE
DECIMAL
