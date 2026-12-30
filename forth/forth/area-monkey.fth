\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-monkey.fth: `monkey` in reference/area-jungle.js. Bank 41, behind area-more.fth.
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
CODE ARESTS \ MTIME = 10 + roll(31)
  lda #31
  jsr MROLLN
  clc
  adc #10
  sta MTIME,x
  rts
END-CODE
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
CODE ASTEAL \ what he gets from it
  jsr AROLL4
  bne money
  lda H_FACE+1         \ he is thrown forward, stunned, and lets go
  bmi left
  lda #3
  bne thrown
left: lda #$FD
thrown: sta H_VX+1
  lda #8               \ oMonkey.gml:278, the trip
  sta OLDNOISE
  lda #0
  sta H_VX
  sta H_VY
  sta H_STIMER+1
  sta H_STUN+1
  sta MQX
  sta MQX+1
  lda #$FD
  sta H_VY+1
  lda #40
  sta H_STIMER
  lda #1
  sta H_STUN
  jmp MLOSE
money: lda IG_MONEY    \ 625 = $0271, as the level's treasures are worth
  sec
  sbc #$71
  sta MSGX
  lda IG_MONEY+1
  sbc #2
  sta MSGY
  lda IG_MONEY_HI
  sbc #0
  bcc poor
  sta MAY
  lda #10
  jsr MROLLN
  cmp #8
  bcs poor
  lda MSGX
  sta IG_MONEY
  lda MSGY
  sta IG_MONEY+1
  lda MAY
  sta IG_MONEY_HI
  lda #$80
  ora AFLUNG
  sta AFLUNG
  lda #MT_NUGGET
  jmp throws
poor: jsr MROLL
  bmi bombs
  lda IG_ROPES
  beq bombs
  dec IG_ROPES
  lda #IT_LOOSEROPE
  jmp throws
bombs: lda IG_BOMBS
  beq none
  dec IG_BOMBS
  lda #4               \ oMonkey.gml:323
  sta OLDNOISE
  lda #10              \ one in ten burns
  jsr MROLLN
  pha
  jsr throwsroll
  pla
  sta MAY
  lda #IT_BOMB
  jsr made
  bcc none
  lda MAY
  bne nofuse
  lda #40
  sta OTIMERL,x
nofuse: ldx AMINE
none: rts
throws: pha
  lda #4               \ oMonkey.gml:292,304
  sta OLDNOISE
  jsr throwsroll
  pla
  jsr made
  bcc none
  lda OTYPE,x
  cmp #MT_NUGGET
  bne nowait
  lda #20              \ steps until he can take it
  sta OEXTRA,x
nowait: ldx AMINE
  rts
throwsroll: lda #3
  jsr MROLLN
  sta MSGX
  lda #3
  jsr MROLLN
  sta MSGY
  lda MSGX
  sec
  sbc MSGY
  sta MSGX
  jsr MROLL
  asl a                \ -(3 + roll(2))
  lda #3
  adc #0
  eor #$FF
  clc
  adc #1
  sta MSGY
  rts
made: jsr ALOOT
  bcc none
  lda MSGX
  sta OVXH,x
  lda MSGY
  sta OVYH,x
  sec
  rts
END-CODE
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
thing: ldy OTYPE,x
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
CODE AMONKEY_HERO
  jsr AMEETS
  bcc tout
  lda MSTAT,x
  cmp #7
  beq tout
  lda MDXL             \ at most 4 from its middle
  cmp #4
  bcc tout
  cmp #13
  bcs tout
  lda #2
  jsr ASTOMPED
  bcc side
  jsr MSTOMP
  dec OHP,x
  lda #8               \ oMonkey.gml:398
  sta OLDNOISE
tout: rts
side: lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne tout
  ldy AREC
  lda AR0,y
  bne tout
  lda MDXL             \ x - his, y - his
  eor #$FF
  clc
  adc #1
  sta AR0,y
  lda MDYL
  bmi highest
  cmp #6
  bcs s6
  lda #6
s6: cmp #11
  bcc s10
  lda #10
s10: eor #$FF
  clc
  adc #1
  bne sety
highest: lda #$FA
sety: sta AR1,y
  jsr AHALT
  lda #7
  sta MSTAT,x
  jsr ASITS
  lda #41
  jsr MROLLN
  clc
  adc #40
  sta MTIME,x
  rts
END-CODE
CODE AMONKEY_ITEMS
  ldy AREC
  lda AR2,y
  and #63
  bne joins
  lda MSTAT,x
  cmp #7
  beq joins
  jsr ATHROWS
joins: jsr AJOIN
  lda #0
  rts
END-CODE
CODE AMONKEY_RESTORE
  jsr ASPLIT
  jsr APLACE
  lda #0
  jsr MLOAD
  jsr AMONKEY_HERO
  jmp AMONKEY_ITEMS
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
CODE AMONKEY \ the creature in slot X. A = 0: done
  jsr ASPLIT
  jsr ATURN
  pha
  lda #0
  jsr MLOAD
  pla
  jsr turns
  bne begins
  beq joins
begins: lda #154
  jsr ACOMMON
  jsr AMOVE
  lda MSTAT,x
  cmp #5
  bcs holds
  lda AGRAV
  jsr MFALL
holds: jsr ACRUSHED
  bcs dies
  lda OHP,x
  beq dies
  bpl lives
dies: jsr AENDS
  lda #0
  rts
lives: lda AWET
  lsr a
  bcc waterDone
  lda AGRAV            \ ACOMMON already sampled the water before moving
  cmp #51
  bne dry
  lda OFL,x
  and #$40             \ a live monkey's water contact
  bne waterDone
  lda OFL,x
  ora #$40
  sta OFL,x
  lda #40              \ oMonkey.gml:66-77
  sta OLDNOISE
  ldy #0
  lda #20
  jsr AFX_AT
  jmp waterDone
dry: lda OFL,x
  and #$BF
  sta OFL,x
waterDone: lda MCR
  beq nr
  lda #$FF
  jsr aside
nr: lda MCL
  beq nl
  lda #1
  jsr aside
nl: ldy AREC
  lda AR2,y            \ its three counters
  and #63
  beq t1
  lda AR2,y
  sec
  sbc #1
  sta AR2,y
t1: lda MSTAT,x
  cmp #7
  beq t3               \ then two of them say where it sits
  lda AR0,y
  beq t2
  sec
  sbc #1
  sta AR0,y
t2: lda AR1,y
  beq t3
  sec
  sbc #1
  sta AR1,y
t3: ldy MSTAT,x
  lda low,y
  sta MP
  lda high,y
  sta MP+1
  jmp (MP)
low: .byte <stands <jumps <falls <walks <over <hangs <climbs <sits
high: .byte >stands >jumps >falls >walks >over >hangs >climbs >sits
aside: sta OVXH,x
  lda #0
  sta OVXL,x
  rts
turns: cmp #2          \ A of ATURN. 2: walks one step more now, or waits one less
  bne t9
  lda MSTAT,x
  cmp #3
  beq t8
  cmp #5
  bne t7
  lda MTIME,x
  cmp #2
  bcc t7
  dec MTIME,x
t7: lda #1
  rts
t8: jsr AMOVE
  lda #1
  rts
t9: cmp #0
  bne t7
  lda MSTAT,x
  cmp #3
  beq t0
  cmp #5
  bne t7
t0: lda #0
  rts
halted: jsr AHALT
  jsr ARESTS
  jmp over
stands: lda #0
  sta OVXL,x
  sta OVXH,x
  lda MTIME,x
  beq goes
  dec MTIME,x
  jmp s1
goes: lda #3
  sta MSTAT,x
s1: lda #16            \ 64 pixels
  jsr ACLOSER
  bcs over
  lda #1
  sta MSTAT,x
over: lda MSTAT,x
  cmp #7
  beq picture
  lda MCT
  beq picture
  lda #0
  sta OVYL,x
  lda #1
  sta OVYH,x
picture: lda MSTAT,x
  ldy #1
  cmp #5
  beq shows
  iny
  cmp #6
  bcs shows
  iny
  ldy MCB
  bne down
  ldy #3
  bne shows
down: ldy #0
  cmp #3
  bne shows
  ldy #4
shows: tya
  sta APIC,x
  jsr AMEETS
  bcc items
  lda MDXL
  sec
  sbc #4
  cmp #9
  bcs items
  lda MSTAT,x
  cmp #7
  beq items
  jsr AJOIN
  jsr AMONKEY_OFFER
  lda #0
  rts
items: jmp AMONKEY_ITEMS
joins: jsr AJOIN
  lda #0
  rts
walks: lda MCL
  ora MCR
  beq w1
  jsr AFLIP
w1: lda #2
  jsr AFORWARD
  lda #100
  jsr MROLLN
  cmp #0
  bne over
  sta MSTAT,x
  sta OVXH,x
  lda #31
  jsr MROLLN
  clc
  adc #20
  sta MTIME,x
  jmp over
falls: lda MCB
  beq air
  lda #0
  sta MSTAT,x
  jmp halted
air: ldy AREC
  lda AR1,y
  bne over2
  jsr ALADDERS
  bcs holdson
  jsr AROPES
  bcc over2
holdson: lda #5
  sta MSTAT,x
  jmp halted
over2: jmp over
jumps: lda MCB
  bne leaps
  inc MSTAT,x
  lda OLDNOISE
  bne over2
  lda #44              \ oMonkey.gml:182, on leaving the ground
  sta OLDNOISE
  bne over2
leaps: jsr MROLL
  asl a
  lda #4
  adc #0
  jsr AUPWARD
  lda #8
  jsr AFACES
  lda #2
  jsr AFORWARD
  jmp over
hangs: jsr AHALT
  lda MTIME,x
  beq h1
  dec MTIME,x
  jmp over
h1: inc MSTAT,x
  jmp over
climbs: jsr AHALT
  ldy AREC
  lda AR2,y
  and #64
  beq cdown
  lda #$FF
  sta OVYH,x
  ldy #0
  beq c1
cdown: lda #1
  sta OVYH,x
  ldy #22
c1: lda #8
  jsr AKIND            \ a vine at (x+8, y or y+22)?
  tay
  lda ALADDER,y
  bpl ends
  lda MXL
  clc
  adc #7               \ x + 8 in its columns 1 .. 13
  and #15
  cmp #13
  bcc c2
ends: ldy AREC
  lda AR2,y
  eor #64
  sta AR2,y
  dec MSTAT,x
  jsr ARESTS
c2: lda H_Y            \ he is below it and near
  sec
  sbc MYL
  sta MT
  lda H_Y+1
  sbc MYH
  bcc over3
  ora MT
  beq over3
  lda #16
  jsr ACLOSER
  bcs over3
  lda #30
  jsr jumpsoff
  lda #0
  jsr AFACES
  lda #3
  jsr AFORWARD
over3: jmp over
jumpsoff: ldy AREC     \ A = steps without a vine
  sta AR1,y
  lda #1
  sta MSTAT,x
  lda #3
  jsr MROLLN
  clc
  adc #2
  jmp AUPWARD
sits: jsr AHALT
  jsr ASITS
  jsr APLACE
  lda #0
  bit H_FACE+1
  bmi s7
  lda #1
s7: sta OFACE,x
  lda MTIME,x
  beq acts
  dec MTIME,x
  jmp over
acts: jsr ASTEAL
  lda #20
  jsr jumpsoff
  ldy AREC
  lda #60
  sta AR0,y
  lda #8               \ away from him: x + 8 < his x is left
  jsr AFACES
  lda MT
  cmp H_X
  bne a1
  lda MT2
  cmp H_X+1
  beq a2               \ just above him: to the right
a1: jsr AFLIP
a2: lda MCB
  pha
  lda OVYH,x
  pha
  jsr AHALT
  jsr AAGAIN
  jsr AMOVE            \ no speed: only what touches it there
  pla
  sta OVYH,x
  pla
  sta MCB
  lda #3
  jsr AFORWARD
  jmp over
END-CODE
DECIMAL
