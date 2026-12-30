\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-ice.fth: `yeti` and `alien` in reference/area-ice.js. Bank 46, behind area-more.fth.
\ MSTAT: 0 stands, 1 walks, 3 throws the hero, 98 stunned, 99 dead
HEX
FAST-WORDS brothers.fth
CODE AICEWAITS \ stops, and stands for a while
  lda #0
  sta OVXL,x
  sta OVXH,x
  jmp APAUSES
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
CODE AALIEN \ the rule: forth/stitch/alien.fth
  .fast ALIEN alien.fth rts
END-CODE
\ --- yeti ---
CODE ALOOKS \ his look flies along the row every sixth step; only cavemen wake from it, so it is not sent where there is none
  stx AMINE
  stx MQX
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
CODE AYETI \ the rule: forth/stitch/yeti.fth
  .fast YETI yeti.fth rts
END-CODE
CODE AICE \ the creature in slot X. A = 0: done
  lda OTYPE,x
  cmp #AT_YETI
  bne n1
  jsr AYETI
  lda #0
  rts
n1: jsr AALIEN
  lda #0
  rts
END-CODE
DECIMAL
