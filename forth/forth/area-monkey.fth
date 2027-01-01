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
CODE ALADDERS \ carry set: the 9 x 7 pixels at (x+4, y+8) touch something to climb
  lda #8
  jsr row
  bcs out
  lda MYL              \ the lower row only if it is another one
  and #15
  cmp #2
  bcc no
  cmp #8
  bcs no
  lda #14
row: sta MC0
  tay
  lda #4
  jsr AKIND
  tay
  lda ALADDER,y
  beq second
  bpl yes
  lda MXL              \ a vine is 13 wide, from its second column on
  clc
  adc #4
  and #15
  cmp #14
  bcc yes
second: lda MXL
  and #15
  cmp #4               \ x + 12 is in the same cell as x + 4
  bcc no
  cmp #12
  bcs no
  lda #12
  ldy MC0
  jsr AKIND
  tay
  lda ALADDER,y
  beq no
  bpl yes
  lda MXL
  and #15
  cmp #4               \ its first column only
  beq no
yes: sec
  rts
no: clc
out: rts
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
CODE ATHROWS \ every fourth step it looks for a thing that touches it, and throws it
  lda H_TIME
  stx AMINE
  eor AMINE
  and #3
  bne out
  lda #0
  sta MSGX             \ first those that the items' code has listed, in the order of its list, then new ones
loop: ldy MSGX
  cpy IG_COUNT
  bcs new
  inc MSGX
  ldx IG_ORDER,y
  lda OFL,x            \ in play, no creature
  and #3
  cmp #1
  bne loop
  beq thing
new: ldx #$40
  stx MSGX
more: dec MSGX
  bmi end
  ldx MSGX
  lda OFL,x
  and #$13
  cmp #1
  beq thing
  bne more
next: lda OFL,x
  and #16              \ listed?
  beq more
  bne loop
end: ldx AMINE
out: rts
thing: cpx IG_HELD    \ not what he holds: oMonkey.gml 360
  beq next
  ldy OTYPE,x
  beq next
  tya
  lsr a
  lsr a
  lsr a
  sta MT
  tya
  and #7
  tay
  lda MBIT,y
  ldy MT
  and AITEMS,y
  beq next
  sec                  \ x - ours: -16 .. 31
  lda OXL,x
  sbc MXL
  tay
  lda OXH,x
  sbc MXH
  beq xr
  cmp #$FF
  bne next
  cpy #$F0
  bcc next
  bcs xok
xr: cpy #32
  bcs next
xok: sty MDXL
  sec
  lda OYL,x
  sbc MYL
  tay
  lda OYH,x
  sbc MYH
  beq yr
  cmp #$FF
  bne next
  cpy #$F0
  bcc next
  bcs yok
yr: cpy #32
  bcs next
yok: sty MDYL
  jsr touches
  bcc next
  lda OTYPE,x
  cmp #IT_LOOSEROPE
  bne lifts
  lda MDXL
  ldy MDYL
  jsr ASOLID
  bcs flies
  lda MYL
  sec
  sbc #2
  sta OYL,x
  lda MYH
  sbc #0
  sta OYH,x
  jmp flies
lifts: lda MDYL
  sec
  sbc #2
  tay
  lda MDXL
  jsr ASOLID
  bcs flies
  lda OYL,x
  sec
  sbc #2
  sta OYL,x
  bcs flies
  dec OYH,x
flies: ldy AMINE
  lda #5
  sta MT
  lda OFACE,y
  bne right
  lda #$FB
  sta MT
right: lda MT
  sta OVXH,x
  lda #0
  sta OVXL,x
  sta OVYL,x
  lda #$FC
  sta OVYH,x
  lda OSTATUS,x        \ it lies no more
  and #$E2
  ora #2
  sta OSTATUS,x
  lda OTYPE,x
  cmp #$EE             \ an arrow in a wall comes loose
  bne hung
  lda #0
  sta OFRAME,x
hung:
  lda #1
  ora AFLUNG
  sta AFLUNG
  ldx AMINE
  ldy AREC
  lda AR2,y
  ora #60
  sta AR2,y
  lda #0
  sta MSTAT,x
  lda #41
  jsr MROLLN
  clc
  adc #20
  sta MTIME,x
  rts
no: clc
  rts
touches: lda OHEIGHT,x \ how much of it is above its middle: half, but some kinds have 0, 2 or 4
  cmp #$D              \ 13 and 14 high: 5 and 6
  bcc even
  cmp #$F
  bcs even
  sbc #1               \ and the borrow
even: lsr a
  sta MT
  lda OTYPE,x
  cmp #$F9             \ the fire frog's bomb
  bne kinds
  lda #4
  bne set
kinds:
  ldy #7
odd: lda oddkinds,y
  cmp OTYPE,x
  beq is
  dey
  bpl odd
  bmi top
is: lda #0
  cpy #4
  bcc set
  lda #2
set: sta MT
top: lda MDYL          \ its upper edge - ours, its lower one
  sec
  sbc MT
  sta MT2
  ldy AMINE
  lda APIC,y
  tay
  lda APY,y            \ upper edge of the picture - 7
  clc
  adc #7
  sta MT
  lda MT2              \ their upper edge < our lower one: MT2 < y + h
  sec
  sbc MT
  sec
  sbc APH,y
  sec
  sbc #2
  bpl no
  lda MT2
  clc
  adc OHEIGHT,x
  clc                  \ y < MT2 + height
  sbc MT
  bmi no
  lda OWIDTH,x
  lsr a
  sta MT
  lda MDXL
  sec
  sbc MT
  sta MT2
  sec
  sbc APX,y
  sec
  sbc APW,y
  sec
  sbc #2
  bpl no
  lda OWIDTH,x
  and #$FE
  clc
  adc MT2
  clc
  sbc APX,y
  bmi no
  sec
  rts
oddkinds: .byte $0C $1D $0B $37 $20 $1F $0D $1E
END-CODE
CODE ASITS \ its place is his place and AR0, AR1; it looks where he does. In the slot only, see AAGAIN
  ldy AREC
  clc
  lda AR0,y            \ both are negative
  adc H_X
  sta OXL,x
  lda H_X+1
  adc #$FF
  sta OXH,x
  clc
  lda AR1,y
  adc H_Y
  sta OYL,x
  lda H_Y+1
  adc #$FF
  sta OYH,x
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
  rts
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
  jsr ACONTACT_RANDOM_IN
  jsr AMONKEY_RESTORE
  jmp ACONTACT_RANDOM_OUT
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
