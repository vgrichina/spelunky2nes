\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-common.fth: bank 40. New creatures of levels 5-16 in their slots, blows to them, looking for creatures, and which one's
\ step it is. Entries at the bank's end, see compiler/area-mobs.js; the words that call them: area-call.fth.
HEX
CODE AREA_INIT \ a new level, after MOBS-INIT: is there water or lava?
  stx MSX
  lda #0
  sta AWET
  sta ASWIM
  ldx #$3D             \ 7F3A-7F77: the records of area-more.fth, and all that follows; 7F78-7F7F are the hero's
clear: sta $7F3A,x
  dex
  bpl clear
  dec ABODY            \ see AREA_BODIES
  sta MP
  sta MT
  tay
  lda #>KIND
  sta MP+1
  lda ROWS
  sta MJ
row: ldy #41
cell: lda (MP),y
  tax
  lda ALIQ,x
  ora MT
  sta MT
  dey
  bpl cell
  clc
  lda MP
  adc #42
  sta MP
  bcc same
  inc MP+1
same: dec MJ
  bne row
  lda MT
  and #3
  sta AWET
  ldx MSX
  rts
END-CODE
CODE AFIRST \ X = slot of a new one of ours: the values that do not depend on where it comes from
  lda OFL,x
  ora #8
  sta OFL,x
  ldy OTYPE,x
  lda ALIFE-AT_FIRST,y
  sta OHP,x
  lda APICS-AT_FIRST,y
  sta APIC,x
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
  cpy #AT_ALIEN
  beq ices
  cpy #AT_UFO
  beq ufo
  cpy #AT_YETIKING
  beq king
  cpy #AT_ALIENBOSS
  beq boss
  cpy #AT_YETI
  bne n0
  beq ices
ufo: lda OFACE,x          \ 1: to the left
  lsr a
  ror a
  sta AYB,x
  lda #1
  sta OFACE,x
  lda #0
  sta AYA,x
  rts
king: lda #4           \ to the right
  sta APIC,x
  bne ices
boss: lda #100         \ to the left, and no wave for 100 steps
  sta AYA,x
  lda #0
  sta AYB,x
  jsr fast
  dec OFACE,x
  rts
ices: lda #0
  sta AYA,x
  sta AYB,x
  beq fast
n0: cpy #AT_PIRANHA
  bne n1
  lda OFACE,x          \ of this one 1 is left
  eor #1
  sta OFACE,x
n1: cpy #AT_VAMPIRE
  beq big
  cpy #AT_MANTRAP
  beq big
  cpy #AT_HAWKMAN
  beq big
  cpy #AT_TOMBLORD
  beq big
  cpy #AT_MONKEY
  beq small
  cpy #AT_JAWS
  beq mouth
  cpy #AT_DEADFISH
  bne n2
  lda #1               \ to the right, always
  sta OFACE,x
n2: rts
mouth: lda #0          \ to the left, always
  sta OFACE,x
  sta $7F6D
  sta $7F6F
  sta $7F70
  lda #$FF
  sta $7F6E
  bne small
fast: lda #2           \ 2.5 to the right
  sta OVXH,x
  lda #128
  sta OVXL,x
  asl a
  adc #0               \ 1
  sta OFACE,x
  rts
big: jsr fast
small: ldy #15         \ a record for what the arrays have no place for; if all are in use, the first one twice
free: lda $7F5B,y      \ AR2 of area-more.fth
  beq found
  dey
  bne free
found: lda #$80
  sta $7F5B,y
  lda #0
  sta $7F3B,y
  sta $7F4B,y
  lda OTYPE,x
  cmp #AT_MONKEY
  bne record
  lda #5               \ it hangs, climbs up, and throws nothing for 60 steps
  sta MSTAT,x
  lda #252
  sta $7F5B,y
record: tya
  asl a
  asl a
  asl a
  asl a
  ora APIC,x
  sta APIC,x
  rts
END-CODE
CODE ALOWER \ A = number of its box + 128: that of one who has been thrown is another one
  and #127
  pha
  lda OTYPE,x
  cmp #AT_YETI
  bne jungle
  lda AYB,x
  jmp low
jungle:   lda APIC,x
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda $7F5B,y
low: lsr a
  pla
  bcc no
  lda OTYPE,x
  cmp #AT_JAWS
  beq mouth
  lda #AB_THROWN
no: rts
mouth: lda #AB_BEHIND  \ and the mega mouth's lies behind it, on the other side
  rts
END-CODE
CODE AADOPT \ X = slot of a new thing of the kind creature: if it is ours, its first values and its place in the order
  lda OTYPE,x
  cmp #AT_FIRST
  bcc others
  cmp #AT_END          \ and those that are not built yet
  bcs others
  tay
  lda ALIFE-AT_FIRST,y
  beq others
  lda OEXTRA,x         \ 0 left, 1 right
  sta OFACE,x
  jsr AFIRST
  stx MSX
  lda OSOURCE,x
  sta MT
  ldy MCOUNT
loop: tya
  beq put
  ldx MORDER-1,y
  lda OSOURCE,x
  cmp MT
  bcc put
  txa
  sta MORDER,y
  dey
  jmp loop
put: ldx MSX
  txa
  sta MORDER,y
  inc MCOUNT
others: rts
END-CODE
CODE AREA_NEW \ before the creatures' turn, if CREATURE_EPOCH has changed. The mines' code does the same for the rest
  stx MSAVE
  jsr ANEW
  ldx MSAVE
  rts
END-CODE
CODE AJOINS \ X = slot of one made in play: into the order, and WOKEN of game-mobs.fth has to look for it: it may be killed before it has a picture
  txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
  inc AUNMARKED
  rts
END-CODE
CODE AREA_MAKE \ A = type, 7210 .. 7213 = x, y: X = slot of a new creature, without speed, FF if there is none
  pha
  jsr MCOMES
  pla
  jsr ATHING
  bcs is
  ldx #$FF
  rts
is: lda #$0B
  sta OFL,x
  jsr AFIRST
  lda OTYPE,x
  cmp #$C0             \ the alien knows, and the hawkman always looks to the right
  bcs knows
  cmp #AT_HAWKMAN
  beq knows
  jsr MROLL            \ which way it looks first
  asl a
  lda #0
  rol a
  sta OFACE,x
knows: lda AP0
  sta OXL,x
  lda AP0+1
  sta OXH,x
  lda AP0+2
  sta OYL,x
  lda AP0+3
  sta OYH,x
  jsr AJOINS
  jmp MGOES
END-CODE
CODE ALESSBY \ a blow of 7212, a bullet's 4
  lda AP0+2
  ldy AP0+3
  cpy #5
  bne n5
  lda #4
n5: jmp ALESS
END-CODE
CODE AUFOHIT \ a thing, or a body, against the UFO: it bursts at once, and one of three times its alien is thrown out
  lda OXL,x
  sta MXL
  lda OXH,x
  sta MXH
  lda OYL,x
  sta MYL
  lda OYH,x
  sta MYH
  txa
  pha
  jsr ABLAST
none: jsr MCOMES
  lda #3
  jsr MROLLN
  cmp #0
  bne out
  lda #AT_ALIENEJECT
  jsr ATHING
  bcc full
  jsr AFIRST
  lda #$0A
  sta OFL,x
  lda #$FA
  sta OVYH,x
  lda #0
  sta AYB,x
  jsr AJOINS
full: jsr MROLL        \ which way he will drift
  asl a
  lda #0
  rol a
  sta AYA,x
out: jsr MGOES
  pla
  tax
  jmp MREMOVE
END-CODE
CODE AYETIHIT \ carry set: the rest is as with any other
  ldy AP0+3
  cpy #6
  beq rest
  bcs none
  cpy #4
  beq thing
  bcs bullet
  lda AYA,x            \ whip or blade: once in 10 steps
  cmp #$10
  bcs none
  ora #$A0
  sta AYA,x
  lda #$FE             \ the whip only pushes it
  sta OVYH,x
  lda #0
  sta OVYL,x
  sta OVXL,x
  tya
  beq whip
  cpy #3
  beq whip
  jsr ALESSBY
  jsr stuns
  lda #$FD
  sta OVYH,x
  ldy #2
  bne side
whip: ldy #1
side: sty MT
  clc                  \ from left of its middle: to the right
  lda OXL,x
  adc #7
  tay
  lda OXH,x
  adc #0
  cpy AP0
  sbc AP0+1
  lda MT
  bcs away
  eor #$FF
  adc #1
away: sta OVXH,x
none: clc
  rts
thing: lda MSTAT,x
  cmp #98
  beq rest             \ who lies stunned loses nothing: see AREA_HIT
  jsr ALESSBY
  jsr stuns
  lda #0
  sta OVYL,x
  lda #$FA
  sta OVYH,x
rest: sec
  rts
bullet: lda MSTAT,x
  cmp #99
  beq rest
  lda #20
  jsr s2
  sec
  rts
stuns: lda #200
s2: sta MTIME,x
  lda #98
  sta MSTAT,x
  sta MFLY
  rts
END-CODE
CODE AKINGHIT \ yeti king, tomb lord and boss of the aliens. Carry set: the rest is as with any other
  ldy AP0+3
  cmp #AT_ALIENBOSS
  beq boss
  cpy #5
  beq bullet
  cpy #6
  beq rest
  cpy #4
  bne blow
  cmp #AT_TOMBLORD
  bne rest
  jsr feeling          \ a thing: not again within 20 steps
  bne feels
  lda #$80+20
  sta $7F5B,y
  jsr ALESSBY
feels: ldy #$FF        \ only its speed then
  clc
  rts
feeling: lda APIC,x    \ the tomb lord's record: not 0, he still feels the last one
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda $7F5B,y
  and #31
  rts
blow: cmp #AT_TOMBLORD \ whip or blade: once in 10 steps, and only at his upper part
  bne king
  jsr feeling
  bne none
  beq below
king: lda APIC,x
  cmp #$10
  bcs none
below:  sec                  \ hero's y - his: below 12
  lda H_Y
  sbc OYL,x
  tay
  lda H_Y+1
  sbc OYH,x
  bmi upper
  bne none
  cpy #12
  bcs none
upper: lda OTYPE,x
  cmp #AT_TOMBLORD
  bne k2
  jsr feeling
  lda #$80+10
  sta $7F5B,y
  bne hurts
k2: lda APIC,x
  ora #$A0
  sta APIC,x
  ldy AP0+3            \ the whip does not hurt the king
  beq none
  cpy #3
  beq none
hurts: jsr ALESSBY
none: ldy #0
  clc
  rts
bullet: jsr ALESSBY    \ half its speed, rounded away from 0, and up by 2
  lda AP0+4
  ldy AP0+5
  bmi neg
  clc
  adc #1
  bcc neg
  iny
neg: sta OVXL,x
  tya
  cmp #$80
  ror a
  sta OVXH,x
  ror OVXL,x
  lda #0
  sta OVYL,x
  lda #$FE
  sta OVYH,x
  bne none
boss: cpy #4
  bne rest
  lda MSTAT,x          \ a thing: not again while it still hurts, nor when he is dead
  cmp #99
  beq feels
  lda APIC,x
  cmp #AP_BOSS+1
  beq feels
  jsr ALESSBY
  lda #AP_BOSS+1
  sta APIC,x
  jmp feels
rest: ldy #0
  sec
  rts
END-CODE
CODE AREA_HIT \ X = slot, 7210, 7211 = x from where, 7212 = how hard, 7213 = by what, see CREATURE_HIT; 7214, 7215 = speed sideways of a thing or bullet. X stays
\ One that it kills goes in its own next step
  lda OFL,x
  lsr a
  bcs wakes
  inc TDIRTY           \ asleep, and now it may have a speed: the traps look again
wakes: lda #2
  ora OSTATUS,x
  sta OSTATUS,x
  lda OTYPE,x
  cmp #AT_VAMPIRE
  beq big
  cmp #AT_MANTRAP
  beq big
  cmp #AT_HAWKMAN
  beq big
  cmp #AT_UFO
  bne noufo
  ldy AP0+3
  cpy #4
  bne usual
  jmp AUFOHIT
noufo: cmp #AT_YETIKING
  beq kings
  cmp #AT_TOMBLORD
  beq kings
  cmp #AT_ALIENBOSS
  beq kings
  cmp #AT_YETI
  bne usual
  jsr AYETIHIT
  bcs yeti
  rts
kings: jsr AKINGHIT
  bcs usual
  iny
  beq thing2
  rts
thing2: jmp thing
yeti: ldy AP0+3
  cpy #4
  beq thing2
usual: ldy AP0+3
  cpy #3
  bcs lessby
  jsr credit
lessby: jsr ALESSBY
  lda OTYPE,x
  cmp #AT_JAWS
  bne n6
  lda AP0+3            \ no mega mouth survives a blast
  cmp #6
  bne n6
  lda #0
  sta OHP,x
n6: ldy AP0+3
  cpy #4
  bcc out
  beq thing
  cpy #6
  beq blast
  bcs out
  lda AP0+4            \ a bullet: its own speed, and up by 4
  sta OVXL,x
  lda AP0+5
  sta OVXH,x
  lda #$FC
  bne up
blast: lda AP0         \ 5 away from it, and up by 6
  cmp OXL,x
  lda AP0+1
  sbc OXH,x           \ signed positions: an alien may be to the left of x = 0
  bvc sign
  eor #$80
sign: bmi right
  lda #$FB
  bne push
right: lda #5
push: sta OVXH,x
  lda #0
  sta OVXL,x
  lda #$FA
up: sta OVYH,x
  lda #0
  sta OVYL,x
out: rts
big: ldy AP0+3         \ whip, blade or thing: these are thrown by it, stunned
  cpy #5
  bcc hands
  bne usual1
  cmp #AT_HAWKMAN      \ and he by a bullet, for 20 steps
  bne usual1
  lda MSTAT,x
  cmp #99
  beq usual1
  lda #98
  sta MSTAT,x
  sta MFLY
  lda #20
  sta MTIME,x
  jsr number
  lda $7F5B,y
  and #$F7
  sta $7F5B,y
usual1: jmp usual
number: lda APIC,x     \ of its record
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  rts
hands:
  cpy #4
  bne blade
  lda MSTAT,x
  cmp #98
  beq thing
  lda AP0+2
  jsr stuns
  lda #$FA
  sta OVYH,x
  bne thing
blade: ldy MSTAT,x     \ one that lies feels nothing, but a machete cuts the vampire
  cpy #98
  bcc feels
  cmp #AT_MANTRAP
  beq out
  lda AP0+3
  cmp #1
  bne out
feels: pha
  jsr credit
  pla
  cmp #AT_MANTRAP \ the trap feels it twice
  bne once
  lda AP0+3
  cmp #1
  bne once
  lda AP0+2
  asl a
  bne twice
once: lda AP0+2
twice: jsr stuns
  lda #$FD
  sta OVYH,x
  lda #0
  sta OVXL,x
  clc                  \ from left of its middle: to the right
  lda OXL,x
  adc #7
  tay
  lda OXH,x
  adc #0
  cpy AP0
  sbc AP0+1
  lda #2
  bcs away
  lda #$FE
away: sta OVXH,x
  rts
stuns: jsr ALESS
  lda #98
  sta MSTAT,x
  sta MFLY
  lda #200
  ldy OTYPE,x
  cpy #AT_VAMPIRE
  bne long
  lda #60
long: sta MTIME,x
  lda #0
  sta OVYL,x
  jsr number
  lda OTYPE,x          \ what only throws the hawkman leaves him as fast as he was
  cmp #AT_HAWKMAN
  bne less
  lda AP0+3
  cmp #4
  bne less
  lda $7F5B,y
  and #$F7
  bne puts
less: lda $7F5B,y      \ AR2: no 256 more
  and #$F3
puts: sta $7F5B,y
  rts
thing: lda AP0+4       \ 0.3 of its speed
  sta OVXL,x
  lda AP0+5
  sta OVXH,x
  ldy OTYPE,x
  cpy #AT_YETI         \ those of the ice take over the whole speed of a body that flies into them
  bcc third
  lda ABODY
  bpl out
third: jmp MTHIRD
credit: lda OSTATUS,x   \ the accepted melee event owns any later kill
  and #$BF
  sta OSTATUS,x
  rts
END-CODE
CODE AREA_FIND \ MOBS_FIND, for all creatures of the later levels
  sty MT2
  jsr MBOXES
  ldy MT2
  jmp AFINDS
END-CODE
CODE AREA_BODIES \ after the last creature: 7F6C = FF, or as it was left: carry set, X = one whom a stunned one hits that flies faster than 2, 7210 .. for the blow
  jsr MSWEEP
  ldy #0
  lda ABODY
  bmi loop
find: cmp MORDER,y     \ on with the one behind that one
  beq is
  iny
  cpy MCOUNT
  bcc find
is: iny
loop: cpy MCOUNT
  bcs over
  ldx MORDER,y
  iny
  sty AHERO
  cpx MHOLDS
  beq next
  lda MSTAT,x
  cmp #98
  beq body
  cmp #2
  bne next
  lda OTYPE,x
  cmp #MT_DAMSEL
  bne next
body: lda OVXL,x
  ldy OVXH,x
  jsr quick
  bcs fast
  lda OVYL,x
  ldy OVYH,x
  jsr quick
  bcs fast
next: ldy AHERO
  jmp loop
over: lda #$FF         \ from here on a blow is a thing's again, not a body's
  sta ABODY
  clc
  rts
quick: cpy #0          \ |v| > 512
  bmi neg
  cpy #2
  bcc no
  bne yes
  cmp #1
no: rts
neg: cpy #$FE
  bcc yes
  clc
  rts
yes: sec
  rts
fast: ldy OTYPE,x
  lda ABOX,y
  bpl b
  jsr ALOWER
b: tay
  lda #6               \ the box from what AFINDS wants to know of it
  sec
  sbc FX,y
  jsr wide
  adc OXL,x
  sta AP0
  lda MT
  adc OXH,x
  sta AP0+1
  lda #16
  sec
  sbc FY,y
  jsr wide
  adc OYL,x
  sta AP0+2
  lda MT
  adc OYH,x
  sta AP0+3
  lda FW,y
  clc
  adc #1
  sta AP0+4
  lda FH,y
  clc
  adc #1
  sta AP0+5
  stx ABODY
  jsr MBOXES
  ldy #0
who: jsr AFINDS
  bcc next
  cpx ABODY
  beq who
  lda MSTAT,x
  cmp #98
  bcs who
  txa
  pha
  ldx ABODY
  lda OXL,x
  sta AP0
  lda OXH,x
  sta AP0+1
  lda OVXL,x
  sta AP0+4
  lda OVXH,x
  sta AP0+5
  lda #1
  sta AP0+2
  lda #4
  sta AP0+3
  jsr MTHIRD
  pla
  tax
  sec
  rts
wide: ldx #0           \ A with its sign in MT, carry clear
  stx MT
  cmp #0
  bpl w1
  dec MT
w1: ldx AHERO
  dex
  pha
  lda MORDER,x
  tax
  pla
  clc
  rts
END-CODE
CODE ARATE \ after a late step those far from the hero take turns, as MRATE does it for the mines: carry set = not in this step
\ Only who waits on the floor, where nothing changes but the time that is left; that then counts twice
  lda MUNAL
  bne usual
  lda MSTAT,x
  bne usual
  lda OSTATUS,x        \ the map around it has changed
  and #2
  bne usual
  lda APIC,x           \ its picture in the air: it may be falling
  lsr a
  bcs usual
  jsr engine           \ 0 not now, 1 as usual, 2 for two steps
  cmp #1
  bcc skip
  beq usual
  lda MTIME,x
  cmp #2
  bcc usual
  dec MTIME,x
usual: clc
  rts
skip: sec
  rts
engine: jmp (MRATEAT)
END-CODE
CODE AREA_ONE \ the creature in slot X. A = 0: done. Else the bank that has its step
  ldy OTYPE,x
  lda AWHERE-AT_FIRST,y
  bne other
  lda MSLOWED
  beq all
  jsr ARATE
  bcs left
all: jsr AHOPPER
left: lda #0
other: rts
END-CODE
DECIMAL
