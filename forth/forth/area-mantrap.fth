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
  .fast RELEASE-SHOPKEEPER areas-events.fth rts
END-CODE
CODE ASTUNOVER \ A = 1 when carried
  sta MSGX
  .fast TRAP-WAKES r3-areas-mantrap.fth lda MROW
  lsr a
  rts
END-CODE
CODE AEATS
  sta OFACE,x
  .fast TRAP-EATS r3-areas-mantrap.fth rts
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
CODE TRAP_PREY_RIGHT
  .byte 14 5 13
END-CODE
CODE TRAP_PREY_BOTTOM
  .byte 15 7 15
END-CODE
CODE TRAP_PREY_WIDTH
  .byte 29 27 27
END-CODE
CODE TRAP_PREY_TOP
  .byte 0 $F8 1
END-CODE
CODE PREY_FOUND
  .fast CHOOSE-MEAL r3-areas-mantrap.fth lda MSGY
  cmp #255
  bcc found
  clc
  rts
found: sec
  rts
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
  .fast DISARM-MEAL r3-areas-mantrap.fth rts
END-CODE
CODE PREY_GONE
  ldx MSGX
  jsr MREMOVE
  ldx AMINE
  rts
END-CODE
MORDER CONSTANT DISARM_ORDER
OTYPE CONSTANT DISARM_TYPES
OHP CONSTANT DISARM_LIVES
CODE PREY_LAST \ carry set: that was the last shopkeeper alive
  .fast OTHER-KEEPERS r3-areas-mantrap.fth lda MROW
  lsr a
  rts
END-CODE
CODE APREY \ the rule: forth/stitch/prey.fth
  .fast EATS-PREY prey.fth rts
END-CODE
CODE ATRAP_GONE
  .fast HERO-SWALLOWED r3-areas-mantrap.fth rts
END-CODE
CODE ATRAP_OVER \ one step more of this picture. Carry set: that was its last
  ldy AREC
  lda AR1,y
  clc
  adc #1
  ldy APIC,x
  cmp lengths-AP_MANTRAP,y
  bcc c
  sbc lengths-AP_MANTRAP,y
c: ldy AREC
  sta AR1,y
  rts
lengths: .byte 8 28 32 10
END-CODE
CODE ATRAP_RULE
  .fast TRAP-ENDS trapends.fth rts   \ the rule: forth/stitch/trapends.fth
END-CODE
CODE ATRAP_FINISH \ hero contact, then prey and animation
  jsr ATRAP_RULE
  lda #0
  rts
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
  .fast TRAP-LATE areas-steps.fth rts
END-CODE
CODE ATRAPDIES
  .fast TRAP-DIES r3-areas-mantrap.fth rts
END-CODE
CODE AMANTRAP
  .fast MAN-TRAP mantrap.fth lda #0
  rts
END-CODE
DECIMAL
