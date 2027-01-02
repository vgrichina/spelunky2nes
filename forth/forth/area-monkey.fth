\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-monkey.fth: what the monkey's rules use, forth/stitch/monkey.fth. Bank 41, behind area-more.fth.
\ MSTAT: 0 stands, 1 jumps, 2 falls, 3 walks, 5 hangs, 6 climbs, 7 sits on the hero
HEX
71D4 CONSTANT IG_BOMBS
71D6 CONSTANT IG_ROPES
71DC CONSTANT IG_MONEY_HI
71E0 CONSTANT IG_MONEY
E8 CONSTANT IT_BOMB
7190 CONSTANT IG_ORDER
71DA CONSTANT IG_COUNT
F8 CONSTANT IT_LOOSEROPE \ a rope that nobody threw: it lies there. For the items' code
7F37 CONSTANT AFLUNG   \ for GB_AFTER of game-beasts.fth: bit 0 a thing was thrown, bit 7 money was stolen
CODE ALADDERS_RULE
  .fast FIND-CLIMBABLE r3-areas-monkey.fth rts
END-CODE
CODE ALADDERS
  jsr ALADDERS_RULE
  lda MR1
  lsr a
  rts
END-CODE
CODE AVINE \ carry set: a vine at (x + 8, y + A), which is 13 wide, from the second column of its cell on
  tay
  lda #8
  jsr AKIND
  tay
  lda ALADDER,y
  bpl no
  lda MXL
  clc
  adc #7
  and #15
  cmp #13
  bcs no
  sec
  rts
no: clc
  rts
END-CODE
CODE AROPES \ carry set: they touch a rope that hangs, his or another: one piece from OYL + 3 up, 8 for each count in OFRAME. X stays
  lda $7D0D            \ H_ROPECOUNT
  beq no
  ldy #63
l: lda OTYPE,y
  cmp #$ED             \ H_ROPETYPE, H_ROPEEXTEND
  beq rope
  cmp #$EB
  bne next
rope: lda OSTATUS,y
  bmi next
  sec
  lda OXL,y
  sbc MXL
  sta MC0
  lda OXH,y
  sbc MXH
  bne next
  lda MC0              \ 3 .. 14
  sbc #3               \ carry is set
  cmp #12
  bcs next
  lda OYL,y
  sec
  sbc MYL
  sta MC0
  lda OYH,y
  sbc MYH
  bne next
  lda MC0
  cmp #5
  bcc next
  lda OFRAME,y
  beq next
  asl a
  asl a
  asl a
  adc #10
  cmp MC0
  bcs yes
next: dey
  bpl l
no: clc
yes: rts
END-CODE
71D8 CONSTANT IG_HELD \ as in item-rules.fth; low byte $FF: nothing
CODE THROW_TURN \ carry set: it looks for a thing in this step, every fourth
  stx AMINE
  txa
  eor H_TIME
  and #3
  cmp #1               \ carry clear: 0
  bcc yes
  clc
  rts
yes: sec
  rts
END-CODE
APIC CONSTANT MONKEY_PICTURES
CODE THROW_FINDS_RULE
  .fast FIND-THROWABLE r3-areas-monkey.fth rts
END-CODE
CODE THROW_FINDS
  jsr THROW_FINDS_RULE
  lda MROW
  lsr a
  rts
END-CODE
CODE ASITS \ its place is his place and AR0, AR1; it looks where he does. In the slot only, see AAGAIN
  .fast MONKEY-RIDES r3-areas-monkey.fth rts
END-CODE
CODE ATOSSES \ A = kind: a thing at its place, with the speed MSGX, MSGY. Carry set: X = the thing, until AITSELF
  jsr ALOOT
  bcc none
  lda MSGX
  sta OVXH,x
  lda MSGY
  sta OVYH,x
  sec
none: rts
END-CODE
CODE AITSELF
  ldx AMINE
  rts
END-CODE
CODE ATHROWS \ every fourth step it looks for a thing that touches it, and throws it
  .fast THROWS monkey.fth rts
END-CODE
CODE AMONKEY_TOUCH
  .fast MONKEY-TOUCH monkey.fth rts
END-CODE
CODE AMONKEY_RESTORE
  jsr ASPLIT
  jsr APLACE
  lda #0
  jsr MLOAD
  jmp AMONKEY_TOUCH
END-CODE
CODE AMONKEY_OFFER
  jmp AMONKEY_RESTORE
  .rep 4
  .byte 0
  .end
END-CODE
CODE AMONKEY_LATE
  .fast MONKEY-LATE areas-steps.fth rts
END-CODE
CODE AMONKEY_STEP
  .fast MONKEY monkey.fth rts
END-CODE
CODE AMONKEY \ the creature in slot X. A = 0: done
  jsr AMONKEY_STEP
  lda #0
  rts
END-CODE
DECIMAL
