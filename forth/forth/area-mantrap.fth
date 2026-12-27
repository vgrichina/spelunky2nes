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
CODE ATRAPWAITS \ stands for 20 + roll(31)
  lda #0
  sta MSTAT,x
  lda #31
  jsr MROLLN
  clc
  adc #20
  sta MTIME,x
  rts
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
free: lda #0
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
  jsr ATRAPWAITS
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
CODE APREY \ every fourth step: a caveman, a damsel or a shopkeeper that touches it is eaten, in this order
  lda MSTAT,x
  cmp #97
  bcs out
  stx AMINE
  txa
  eor H_TIME
  and #3
  bne out
  lda MCOUNT
  beq out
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
  bpl eats
out: rts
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
eats: ldx MSGX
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
left: jsr AEATS
  ldx MSGY
  lda meals,x
  ora AR2,y
  sta AR2,y
  ldx MSGX
  lda #32              \ a picture that GONE of game-gone.fth does not count
  sta OANIM,x
  ldy MSGY
  cpy #2
  bne plain
  lda OHP,x
  beq dead
  bmi dead
  ldy AREC
  lda AR2,y
  ora #2
  sta AR2,y
dead: lda OEXTRA,x     \ his number
  lsr a
  lsr a
  lsr a
  and #7
  tay
  lda MBIT,y
  and MKGUN
  beq plain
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
  ldx MSGX
plain: jsr MREMOVE
  ldy MSGY             \ was that the last shopkeeper alive? Then nothing has a price any more
  cpy #2
  bne kept
  lda MKMADE
  cmp MKALL
  bne kept             \ one has never been near
  ldy MCOUNT
keepers: dey
  bmi void
  ldx MORDER,y
  lda OTYPE,x
  cmp #MT_SHOPKEEPER
  bne keepers
  lda OHP,x
  beq keepers
  bmi keepers
  bpl kept
void: inc MVOID
kept: ldx AMINE
  rts
meals: .byte 16 8 24
right: .byte 14 5 13   \ pictures of the three: x + w - 1, y + h - 1, w + 15, y
below: .byte 15 7 15
reach: .byte 29 27 27
above: .byte 0 $F8 1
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
CODE AMANTRAP \ the creature in slot X. A = 0: done
  jsr ASPLIT
  cpx MHOLDS
  bne free
  jsr ACARRIED
  jsr ATRAPBOX
  sta MBOX
  lda MSTAT,x
  cmp #98
  bne h1
  lda #1
  jsr ASTUNOVER
  bcs gone
h1: jsr AJOIN
  lda #0
  rts
free: jsr ATURN
  pha
  jsr ATRAPBOX
  jsr MLOAD
  pla
  jsr turns
  beq h1
  ldy #8
  lda APIC,x
  cmp #AP_MANTRAP+1    \ this picture is 32 wide
  bne w16
  ldy #16
w16: lda #154
  jsr AWIDER
  jsr AMOVE
  lda AGRAV
  jsr MFALL
  lda OHP,x
  beq dies
  bpl lives
dies: ldy AREC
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
d1: jsr ASPITS
  lda #0
  rts
gone: lda #0
  rts
lives: lda MSTAT,x
  cmp #98
  beq stun
  ldy MCB
  beq m1
  ldy #0
  tya
  sta OVYL,x
  sta OVYH,x
  lda MSTAT,x
m1: cmp #1
  bcc stands
  bne settles
  jmp walks
turns: cmp #2          \ A of ATURN. 2: walks one step more now, or waits one less
  bne t9
  lda MSTAT,x
  beq t8
  cmp #1
  bne t7
  jsr AMOVE
t7: lda #1
  rts
t8: lda MTIME,x
  cmp #2
  bcc t7
  dec MTIME,x
  bcs t7
t9: cmp #0
  bne t7
  lda MSTAT,x          \ 0: left out if it stands or walks
  cmp #2
  bcs t7
  lda #0
  rts
stun: lda #AP_MANTRAP+3
  sta APIC,x
  sta MFLY
  lda MCB
  beq tumbles
  lda #0
  jsr ASTUNOVER
  bcs gone
  lda MSTAT,x
  cmp #98
  bne settles
tumbles: jsr ATUMBLE
  lda #16
  sta MBOX
  jsr AAGAIN
settles: lda MCB
  beq s1
  jsr ADRAG
s1: jsr AINWALL
  bcc s2
  lda OYL,x            \ out of the ground
  sec
  sbc #2
  sta OYL,x
  bcs s3
  dec OYH,x
s3: jsr APLACE
  lda #2
  ora OSTATUS,x
  sta OSTATUS,x
s2: lda MSTAT,x
  cmp #96
  bcs touch
  lda #AP_MANTRAP
  sta APIC,x
touch: jmp touches
stands: lda MTIME,x
  beq goes
  dec MTIME,x
  bne settles
goes: jsr MROLL
  asl a
  lda #0
  rol a
  sta OFACE,x
  inc MSTAT,x
  bne settles
walks: lda MCL
  ora MCR
  beq w0
  jsr AFLIP
w0: lda MNB
  beq w1
  lda MW0              \ blocks off the grid: into the cells at its four corners
  sta MR0
  lda MW1
  sta MR1
  jsr MFEET
w1: lda MXL            \ the column of x - 1
  and #15
  beq c0
  lda #$44
  bne c1
c0: lda #$88
c1: sta MT
  ldy #0               \ MSGX: bit 0 floor to the left, bit 1 wall there; MSGY the same to the right
  and MW1
  and #$F0
  beq l1
  iny
l1: lda MT
  and MW0
  and #$0F
  beq l2
  iny
  iny
l2: sty MSGX
  ldy #0
  lda MW1
  and #$20
  beq r1
  iny
r1: lda MW0
  and #2
  beq r2
  iny
  iny
r2: sty MSGY
  lda MNB
  beq r4
  lda MR0
  sta MW0
  lda MR1
  sta MW1
r4: lda OFACE,x
  bne toright
  lda MSGX
  bne turned
  beq turns1
toright: lda MSGY
  bne turned
turns1: jsr AFLIP
turned: ldy MSGX
  dey
  beq moves            \ floor and no wall: it can go there
  ldy MSGY
  dey
  beq moves
  lda MSGX             \ neither to the left nor to the right
  lsr a
  sta OFACE,x
  lda #0
  sta OVXH,x
  sta OVXL,x
  beq rolls
moves: lda #1
  jsr AFORWARD
rolls: lda #100
  jsr MROLLN
  cmp #0
  bne r3
  sta OVXL,x
  sta OVXH,x
  jsr ATRAPWAITS
r3: jmp settles
touches: jsr AMEETS
  bcc finish
  lda MDXL
  cmp #17
  bcs finish
  jsr AJOIN
  jsr ATRAP_OFFER
  lda #0
  rts
finish: jmp ATRAP_FINISH
END-CODE
DECIMAL
