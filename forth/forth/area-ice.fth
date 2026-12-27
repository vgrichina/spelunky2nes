\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-ice.fth: `yeti` and `alien` in reference/area-ice.js. Bank 46, behind area-more.fth.
\ MSTAT: 0 stands, 1 walks, 3 throws the hero, 98 stunned, 99 dead
HEX
CODE AICEWAITS \ stands for 20 + roll(31)
  lda #0
  sta MSTAT,x
  sta OVXL,x
  sta OVXH,x
  lda #31
  jsr MROLLN
  clc
  adc #20
  sta MTIME,x
  rts
END-CODE
CODE ASIDES \ MSGX: bit 0 floor under the pixel to the left of it, bit 1 wall there; MSGY the same to the right. After AMOVE
  lda MNB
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
  ldy #0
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
r4: rts
END-CODE
CODE AGOES \ looks left or right, and walks
  jsr MROLL
  asl a
  lda #0
  rol a
  sta OFACE,x
  lda #1
  sta MSTAT,x
  rts
END-CODE
CODE AFARTURN \ A = 0: not in this step. A late step makes those far away take turns; who walks then moves twice, who stands waits twice
  jsr ATURN
  cmp #1
  beq t1
  bcs two
  lda MSTAT,x          \ 0: left out if it stands or walks
  cmp #2
  lda #0
  bcc t0
t1: lda #1
t0: rts
two: lda MSTAT,x
  beq waits
  cmp #1
  bne t1
  lda MBOX
  jsr MLOAD
  jsr AMOVE
  jmp t1
waits: lda MTIME,x
  cmp #2
  bcc t1
  dec MTIME,x
  bcs t1
END-CODE
\ --- alien ---
CODE AALIEN \ the alien in slot X. A = 0: done
  lda #16
  sta MBOX
  jsr AFARTURN
  cmp #0
  bne now
  rts
now: lda #16
  jsr MLOAD
  lda #154
  jsr ACOMMON
  jsr AMOVE
  jsr ACRUSHED
  bcs dies
  lda OHP,x
  beq dies
  bpl lives
dies: inc MFATE
  lda #0
  rts
lives: lda MCB
  beq falls
  lda #0
  sta OVYL,x
  sta OVYH,x
  beq m1
falls: lda #154        \ always the full weight, also in water
  jsr MFALL
m1: lda MSTAT,x
  bne walks
  lda MTIME,x
  beq goes
  dec MTIME,x
  bne touch
goes: jsr AGOES
touch: jsr ATOUCH
  lda #0
  rts
walks: lda MCR
  beq w1
  lda #0
  sta OFACE,x
w1: lda MCL
  beq w2
  lda #1
  sta OFACE,x
w2: jsr ASIDES
  lda OFACE,x
  bne toright
  lda MSGX
  bne turned
  beq turns
toright: lda MSGY
  bne turned
turns: jsr AFLIP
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
  bne touch
  jsr AICEWAITS
  jmp touch
END-CODE
\ --- yeti ---
CODE ALOOKS \ his look flies along the row every sixth step; only cavemen wake from it, so it is not sent where there is none
  lda AYB,x
  and #$70
  beq now
  sec
  lda AYB,x
  sbc #$10
  sta AYB,x
  rts
now: lda AYB,x
  ora #$50
  sta AYB,x
  ldy MCOUNT
loop: dey
  bmi out
  lda MORDER,y
  tax
  lda OTYPE,x
  cmp #MT_CAVEMAN
  bne loop
  ldx AMINE
  lda OXL,x            \ from where he is now
  sta MSGX
  lda OXH,x
  sta MSGY
  lda OYL,x
  sta MR0
  lda OYH,x
  sta MR1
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
  lda MSGX
  sta OXL,x
  lda MSGY
  sta OXH,x
  lda MR0
  sta OYL,x
  lda MR1
  sta OYH,x
  lda H_TIME           \ its time of birth
  sta OTIMERL,x
  lda H_TIME+1
  sta OEXTRA,x
  txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
full: nop
out: ldx MQX
  stx AMINE
  rts
END-CODE
CODE ALETGO \ he falls from the hero's hands
  cpx MHOLDS
  bne no
  lda #0
  sta MQX
  sta MQX+1
  jmp MLOSE
no: rts
END-CODE
CODE AYETIAT \ yetiTouch: he lands on it, or is thrown over its head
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
  lda MSTAT,x
  cmp #98
  bcs out
  lda H_FALL           \ (fall + 15) / 16, and MSTOMP makes 1 + fall / 16
  ora H_FALL+1
  beq soft
  lda H_FALL
  bne d1
  dec H_FALL+1
d1: dec H_FALL
  jsr MSTOMP
  lda MT
  jsr ALESS
  jmp thrown
soft: jsr MSTOMP
thrown: jsr ATHROWN
  lda #200
  sta MTIME,x
out: rts
side: lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne out
  lda MSTAT,x
  cmp #98
  bcs out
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
CODE AYETI \ the yeti in slot X. A = 0: done
  lda AYB,x
  lsr a
  lda #0
  bcc high
  lda #16
high: sta MBOX
  cpx MHOLDS
  bne free
  jsr ACARRIED
  jsr APLACE
  jmp now
free: jsr AFARTURN
  cmp #0
  bne now
  rts
now: lda AYA,x
  cmp #$10
  bcc felt
  sbc #$10
  sta AYA,x
felt: lda MBOX
  jsr MLOAD
  lda OHP,x
  sta MSGX             \ see below: it dies here
  lda #154
  jsr ACOMMON
  lda AGRAV            \ spikes and lava: no weight. On spikes he is dead at once
  bne unhurt
  lda OVYL,x
  cmp #51
  bne unhurt
  lda MSGX
  beq unhurt
  bmi unhurt
  lda #99
  sta MSTAT,x
unhurt: jsr AMOVE
  cpx MHOLDS
  beq h1
  lda AGRAV
  jsr MFALL
h1: lda MSTAT,x
  cmp #98
  beq m1
  ldy MCB
  beq m1
  lda #0
  sta OVYL,x
  sta OVYH,x
m1: lda MSTAT,x
  cmp #98
  ldy #12              \ who lies is crushed at another place
  bcs lies
  lda OHP,x
  beq dead
  bpl alive
dead: lda #99
  sta MSTAT,x
  ldy #12
  bne lies
alive: cpx MHOLDS
  beq m2
  ldy #8
lies: lda #8
  jsr ASOLID
  bcc m2
  jsr ALETGO
  lda #20              \ sndCavemanDie
  sta OLDNOISE
  inc MFATE
  lda #0
  rts
m2: lda MSTAT,x
  beq stands
  cmp #1
  beq walk
  cmp #98
  bcs lying
  jmp slows            \ he throws
walk: jmp walks
lying: beq stun
  jmp still
stands: lda AYB,x
  and #$FD
  sta AYB,x
  lda MCB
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
  cmp #246             \ below 0 after a jump. It may be 200: hit just as its throw ended
  bcs goes
  lda MCB
  beq looks
  dec MTIME,x
  bne looks
goes: lda #0           \ after a jump it is below 0
  sta MTIME,x
  jsr AGOES
looks: stx AMINE
  stx MQX
  jsr ALOOKS
  jmp slows
walks: lda MCL
  ora MCR
  beq w0
  jsr AFLIP
w0: lda MCB
  beq looks
  jsr ASIDES
  lda #100
  jsr MROLLN
  cmp #0
  beq rests
  lda #128             \ 1.5
  sta OVXL,x
  ldy OFACE,x
  lda ways,y
  sta OVXH,x
  lda MSGX,y
  lsr a
  bcs looks
rests: jsr AICEWAITS
  jmp looks
stun: ldy #3           \ his picture: he lies stunned, falls, or slides
  lda OVXL,x
  ora OVXH,x
  beq p1
  ldy #6
  bne p2
p1: lda OHP,x
  beq p0
  bpl p4
p0: ldy #7
p2: lda AYB,x
  and #2
  beq p4
  ldy #4
  lda OVYH,x
  bmi p4
  iny
p4: tya
  sta APIC,x
  lda MCB
  beq r1
  lda AYB,x
  ora #2
  sta AYB,x
  bne r2
r1: cpx MHOLDS
  bne tumbles
r2: lda MTIME,x
  beq r3
  dec MTIME,x
  jmp tumbles
r3: lda OHP,x
  beq tumbles
  bmi tumbles
  lda #0
  sta MSTAT,x
  jsr ALETGO
  jmp slows
still: lda AYB,x      \ dead: game-beasts.fth counts him once
  and #8
  bne counted
  lda #20              \ sndCavemanDie
  sta OLDNOISE
counted: lda AYB,x
  ora #8
  sta AYB,x
  lda #8
  sta APIC,x
  lda OVXH,x
  bmi v1
  ora OVXL,x
  bne moved
v1: lda OVYH,x
  bmi tumbles
  ora OVYL,x
  beq tumbles
moved: lda #98
  sta MSTAT,x
tumbles: lda AYB,x
  ora #1
  sta AYB,x
  ldy #0               \ ATUMBLE keeps its sign for the lower box in a record of the jungle: that one is not in use here
  sty AREC
  jsr ATUMBLE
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
l1: sta APIC,x
  bpl held
flies: sta MFLY
held: cpx MHOLDS
  bne touches
  ldy #9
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
  jsr AYETI_OFFER
  lda #0
  rts
animate: jmp AYETI_ANIMATE
ways: .byte $FE 1
END-CODE
CODE AICE \ the creature in slot X. A = 0: done
  lda OTYPE,x
  cmp #AT_YETI
  bne n1
  jmp AYETI
n1: jmp AALIEN
END-CODE
DECIMAL
