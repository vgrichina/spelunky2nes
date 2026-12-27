\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-shop.fth: bank 23: shopkeeper and bullets, and what others do to creatures: blows, finding those in a box, thrown bodies.
\ As reference/creatures.js: shop(), hit(), die(), disarm(). Before it come the first parts of mobs.fth and mobs-big.fth, and mobs-drop.fth.
HEX
31 CONSTANT MGO
7F8E CONSTANT KILLS     \ per-kind tally, as in game-base.fth
7DFC CONSTANT OLDNOISE

CODE MCOMES \ random numbers of play into the zero page
  ldy #3
r: lda MRANDOM,y
  sta MRX,y
  dey
  bpl r
  rts
END-CODE
CODE MGOES
  ldy #3
r: lda MRX,y
  sta MRANDOM,y
  dey
  bpl r
  rts
END-CODE
CODE MHERE \ MXL .. MYH from the slot
  lda OXL,x
  sta MXL
  lda OXH,x
  sta MXH
  lda OYL,x
  sta MYL
  lda OYH,x
  sta MYH
  rts
END-CODE

CODE MROLL3
  lda #3
  jmp MROLLN
END-CODE
CODE MEIGHT \ loot comes from the middle: 8, 8
  lda #8
  sta MAX
  sta MAY
  rts
END-CODE
CODE MHALT \ leaves A = 0
  lda #0
  sta OVXL,x
  sta OVXH,x
  rts
END-CODE

\ --- the shopkeepers ---
CODE MKNUM \ Y = number of the shopkeeper in slot X, A = his bit
  lda OEXTRA,x
  lsr a
  lsr a
  lsr a
  and #7
  tay
  lda MBIT,y
  rts
END-CODE
\ --- the shopkeeper's end ---
CODE MDISARM \ the shotgun falls out of his hands
  jsr MKNUM
  and MKGUN
  beq none
  eor MKGUN
  sta MKGUN
  jsr MROLL3
  clc
  adc #4
  ldy OVXH,x
  bpl right
  eor #$FF
  clc
  adc #1
right: sta MSGX
  jsr MROLL3
  clc
  adc #4
  sta MSGY
  jsr MEIGHT
  lda #MT_SHOTGUN
  jsr MLOOT
  bcc full
  lda MSGX
  sta OVXH,x
  lda MSGY
  sta OVYH,x
full: ldx MOWN
none: rts
END-CODE
CODE MKDIES \ count the kill when he drops his gold, before the body can be stunned again
  lda #99
  sta MSTAT,x
  lda OFL,x
  and #$40
  bne paid            \ a corpse can be stunned again, but pays just once
  ora #$40
  ora OFL,x
  sta OFL,x
  lda OTIMERH,x        \ CWAIT bit 7: the lava already killed him
  bmi murder
  lda KILLS+7
  cmp #$FF
  beq sound
  inc KILLS+7
sound: lda #$14          \ CavemanDie
  sta OLDNOISE
murder: lda #1
  sta MMURDER
  jsr MEIGHT
  jsr MROLL4
  clc
  adc #1
  sta MOLD
gold: jsr MROLL3
  sta MSGX
  jsr MROLL3
  sta MSGY
  lda #MT_NUGGET
  jsr MLOOT
  bcc n
  lda MSGX
  sec
  sbc MSGY
  sta OVXH,x
  lda #$FF
  sta OVYH,x
n: ldx MOWN
  dec MOLD
  bne gold
  jmp MDISARM
paid: rts
END-CODE

\ --- theft and damage: he is angry ---
CODE MKRAGES \ A = his bit: he has been angry now, and nothing in the level is for sale any more
  ora MKANGRY
  sta MKANGRY
  lda #1
  sta MVOID
  lda #0
  sta MFORSALE
  sta MCOST
  rts
END-CODE
\ scrShopkeeperAnger.gml: the nearest shopkeeper, by the line between the origins, and also if he lies dead: then nobody minds.
\ One whom the engine has not made yet counts too, where the level puts him; he will be angry when he is made.
CODE MANGER \ Y = slot of what makes him angry, FF: the hero, FE: each of them for himself. X stays. MP0-5, MGO, MOLD, MOWN too
  stx MSX
  sty MR
  lda #$FF             \ the shortest so far, its high byte, and whose
  sta MCOL
  sta MQX
  tya
  tax
  ldy #3
hero: lda H_X,y
  sta MC0,y
  dey
  bpl hero
  cpx #$FE
  bcs from
  ldy #MC0-MAX
  jsr place
from: ldy MCOUNT
made: dey
  bmi unmade
  ldx MORDER,y
  lda OTYPE,x
  cmp #MT_SHOPKEEPER
  bne made
  sty MI
  ldy #0
  jsr place
  jsr one
  ldy MI
  bpl made
unmade: ldy #7
u: sty MI
  tya
  ora #$40
  tax                  \ more than 63: not made, and his number
  tya
  jsr MKNUM+6
  bit MKMADE
  bne u1
  and MKALL
  beq u1
  lda MKTURN,y         \ his column
  jsr cells
  sta MAX
  sty MAY
  ldy MI
  lda MKFIRE,y         \ and row
  and #$7F
  jsr cells
  sta MSGX
  sty MSGY
  jsr one
u1: ldy MI
  dey
  bpl u
  ldx MQX
  bmi back             \ all did it for themselves, or there is none
  jsr rage
back: ldx MSX
  rts
place: lda OXL,x       \ to MAX, MAY and MSGX, MSGY, or the same from MC0
  sta MAX,y
  lda OXH,x
  sta MAX+1,y
  lda OYL,x
  sta MAX+2,y
  lda OYH,x
  sta MAX+3,y
  rts
cells: ldy #0          \ A, Y = 16 * A
  sty MT
  .rep 4
  asl a
  rol MT
  .end
  ldy MT
  rts
one: lda MR            \ X = who
  cmp #$FE
  beq rage
  stx MJ
  lda #0
  sta MD
  sta MT
  sta MT2
  ldx #2
  jsr axis
  ldx #0
  jsr axis
  lda MROW             \ as near as another one: the first in the order, as in the reference
  cmp MD
  lda MBI
  sbc MT
  lda MCOL
  sbc MT2
  bcc no
  lda MD
  sta MROW
  lda MT
  sta MBI
  lda MT2
  sta MCOL
  lda MJ
  sta MQX
no: rts
axis: sec
  lda MAX,x
  sbc MC0,x
  pha
  lda MAY,x
  sbc MC1,x
  tay
  pla                  \ the square of A, Y, under 768, is added to MD, MT, MT2
  sta MR+1
  tya
  bpl pos
  lda #0
  sec
  sbc MR+1
  sta MR+1             \ carry set only if it was 0
  tya
  eor #$FF
  adc #0
pos: tay
  lda MR+1
  sta $5205
  sta $5206
  ldx #0
  jsr add
  tya
  asl a
  sta $5206
  inx
  jsr add
  clc
  lda fours,y
  adc MT2
  sta MT2
  rts
add: clc
  lda $5205
  adc MD,x
  sta MD,x
  lda $5206
  adc MT,x
  sta MT,x
  bcc a1
  inc MT2             \ only of the low bytes: the sum is under 2^20
a1: rts
fours: .byte 0 1 4
rage: cpx #64
  bcc live
  txa
  jsr MKNUM+6
  bne his
live: lda OHP,x
  beq no
  bmi no
  jsr MKNUM
his: bit MKANGRY
  bne no
  cpx #64
  bcs wanted
  pha
  lda #2
  sta MSTAT,x
  pla
wanted: pha
  lda MTHIEF
  cmp #1
  adc #2
  sta MTHIEF
  pla
  jmp MKRAGES
END-CODE

\ --- finding ---
CODE MBOXES \ from MP0 .. MP5 = x, y, width, height: MC0, MC1 = x + w - 5, MR0, MR1 = y + h - 17
  clc
  lda MP0
  adc MP4
  tay
  lda MP1
  adc #0
  sta MC1
  tya
  sec
  sbc #5
  sta MC0
  bcs n1
  dec MC1
n1: clc
  lda MP2
  adc MP5
  tay
  lda MP3
  adc #0
  sta MR1
  tya
  sec
  sbc #17
  sta MR0
  bcs n2
  dec MR1
n2: rts
END-CODE
CODE MFINDS \ after MBOXES; Y = place in MORDER: carry set, X = the next creature that touches the box, and Y = the place after it
loop: cpy MCOUNT
  bcs none
  ldx MORDER,y
  iny
  lda OTYPE,x
  beq loop             \ gone in this step
  bpl t
  cmp #MT_SIGHT        \ looks, webs and bullets are no creatures, and those that have just died are $FF
  bcs loop
  and #$3F
t: sty MT2
  tay
  sec
  lda MC0
  sbc OXL,x
  sta MT
  lda MC1
  sbc OXH,x
  sta MI
  clc
  lda MT
  adc FX,y
  sta MT
  lda MI
  adc #0
  bne no
  lda FW,y             \ width - 1
  clc
  adc MP4
  sbc MT               \ carry is clear: one less
  bcc no
  sec
  lda MR0
  sbc OYL,x
  sta MT
  lda MR1
  sbc OYH,x
  sta MI
  clc
  lda MT
  adc FY,y
  sta MT
  lda MI
  adc #0
  bne no
  lda FH,y
  clc
  adc MP5
  sbc MT               \ carry is clear: one less
  bcc no
  ldy MT2
  sec
  rts
no: ldy MT2
  bne loop
none: clc
  rts
END-CODE
CODE MOBS_FIND \ for the items' code: MP0 .. MP5, Y = 0 or what the last call left. Uses MC0, MC1, MR0, MR1, MT, MT2, MI
  sty MT2
  jsr MBOXES
  ldy MT2
  jmp MFINDS
END-CODE

\ --- blows ---
CODE MSKULL \ a skeleton is gone: its skull flies off
  jsr MROLL4
  sta MSGX
  jsr MROLL4
  sta MSGY
  jsr MROLL3
  eor #$FF             \ -(1 + n)
  sta MOLD
  jsr MEIGHT
  lda #MT_SKULL
  jsr MLOOT
  bcc full
  lda MSGX
  sec
  sbc MSGY
  sta OVXH,x
  lda MOLD
  sta OVYH,x
full: ldx MOWN
  rts
END-CODE
CODE MREMOVE \ gone in the middle of a step: $FF keeps the slot until the order is put right
  lda #$FF
  sta OTYPE,x
  cpx MHOLDS
  bne n
  sta MHOLDS
  sta MHOLDS+1
n: lda #0
  sta OFL,x
  lda #1
  sta MGONE
  rts
END-CODE
CODE MBLOW \ X = slot, MP0 = where from, MP2 = how hard, MP3 = by what: 0 whip, 1 machete, 2 mattock, 3 stomp, 4 thing, 5 bullet, 6 blast, 7 teleport
  jsr MHERE
  lda OFL,x
  lsr a
  bcs wakes
  inc TDIRTY           \ asleep, and now it may have a speed: the traps look again
wakes: lda OHP,x
  sta MGO
  sec                  \ carry set after this: it comes from the left
  lda OXL,x
  sbc MP0
  sta MT
  lda OXH,x
  sbc MP1
  sta MT2
  lda OTYPE,x
  cmp #MT_SHOPKEEPER
  bne k
  jmp keeper
k: cmp #MT_DAMSEL
  bne d
  jmp damsel
d: cmp #MT_CAVEMAN
  bne c
  jmp caveman
c: cmp #MT_GIANT
  beq giant
  cmp #MT_GHOST        \ $E3 ghost, $E4 look, $E5 web ball, $E6 bullet feel nothing
  bcs none
  cmp #MT_BONES
  bne hurts
none: lda #2           \ but bones that a bullet pushes must look again
  sta OSTATUS,x
  rts
giant: lda MP3
  cmp #3
  bcs hurts
  lda MHITG
  bne none
  lda #10
  sta MHITG
hurts: sec
  lda OHP,x
  sbc MP2
  bvc h
  lda #$80             \ no lower than -128
h: sta OHP,x
  beq dies
  bpl none
dies: lda MGO          \ was dead before
  beq none
  bmi none
  lda OTYPE,x
  cmp #MT_CAVEMAN
  beq body
  cmp #MT_DAMSEL
  beq out              \ oDamsel: a lethal hit counts when she hits the floor or web
  cmp #MT_SHOPKEEPER
  bne s
  jmp MKDIES
s: cmp #MT_SKELETON
  bne g
  jsr MSKULL
  jmp MREMOVE
g: cmp #MT_GIANT
  beq gems
  cmp #MT_GIANTHANG
  bne away
gems: lda #16
  sta MAX
  lda #24
  sta MAY
  jsr MGIANTDIES
  lda #0
  sta MFATE
away: jmp MREMOVE
body: lda #99
  sta MSTAT,x
out: rts
caveman: lda MSTAT,x   \ keep the standalone hit gate in step with FX_CAVE_BLOW
  cmp #98
  bcc cv
  lda MP3
  cmp #1               \ oCaveman.gml 4_576: a machete can cut a stunned one
  beq cv
  cmp #5
  beq cv
  cmp #6
  bne out
cv: jsr stuns
  ldy #200
  lda MP3
  cmp #5
  bne ct
  ldy #20
ct: tya
  sta MTIME,x
  jsr middle
  lda #2
  bcs cx
  lda #$FE
cx: sta OVXH,x
  jsr rises
  sta OVXL,x
  beq h2
damsel: ldy MSTAT,x
  cpy #4
  beq out
  lda MP3
  cmp #3
  bcs dthrown
  cmp #1
  beq cuts
  cpy #2               \ thrown or dead: only a machete hurts her
  beq kout
  cpy #99
  beq kout
cuts: lda MHITD
  bne kout
  lda #10
  sta MHITD
  lda MP3
  cmp #1
  bne dwhip
  jsr hurts
  lda OHP,x            \ he minds when she is dead
  beq sold
  bpl kout
  bmi sold
dwhip: jsr dup
sold: lda MFORSALE
  beq kout
  txa
  tay
  jmp MANGER
dup: lda #$FE
  sta OVYH,x
  lda #0
  sta OVYL,x
  rts
dthrown: lda #2
  sta MSTAT,x
  sta MFLY
  lda #120
  sta MTIME,x
  jsr sold
h2: jmp hurts
keeper: lda MP3
  cmp #3
  bcs kblow
  jsr MKNUM
  lda MHITS,y
  bne kout
  lda #10
  sta MHITS,y
  ldy #1               \ away from x < his x
  lda MT
  ora MT2
  beq kl
  lda MT2
  bpl kr
kl: ldy #$FF
kr: tya
  sta OVXH,x
  jsr dup
  sta OVXL,x
  jsr stuns
  lda OHP,x            \ a dead one only hops
  beq kd
  bmi kd
  lda #2
  sta MSTAT,x
kd: lda MP3
  cmp #1
  beq h2
kout: rts
kblow: cmp #4
  bne kstun
  lda MSTAT,x
  cmp #98
  bcs kout
  lda #2
  sta MSTAT,x
  jsr rises
  beq h2
kstun: jsr rises
  jsr stuns
  lda #5
  cpy #5
  bne kt
  lda #20
kt: sta MTIME,x
  jsr middle
  bcs kpush
  dec OVXH,x
  bcc kgun
kpush: inc OVXH,x
kgun: jsr MDISARM
  jmp hurts
middle: lda MT         \ carry set: the blow comes from the left of his middle: from < x + 8, so x - from > -8
  clc
  adc #7
  lda MT2
  adc #0
  eor #$80
  asl a
  rts
stuns: lda #98
  sta MSTAT,x
  sta MFLY
  rts
rises: ldy MP3         \ A = 0 after it
  lda up,y
  sta OVYH,x
  lda #0
  sta OVYL,x
  rts
up: .byte $FD $FD $FD $FA $FA $FC $FA $FA
END-CODE
CODE MSWEEP \ the order without those that are gone
  lda MGONE
  beq out
  lda #0
  sta MGONE
  sta MT
  tay
loop: cpy MCOUNT
  bcs done
  ldx MORDER,y
  iny
  lda OTYPE,x
  cmp #$FF
  beq gone
  txa
  ldx MT
  sta MORDER,x
  inc MT
  bne loop
gone: lda #0
  sta OTYPE,x
  beq loop
done: lda MT
  sta MCOUNT
out: rts
END-CODE
CODE MOBS_HIT \ for the items' code, between the creatures' steps. X stays
  txa
  pha
  jsr MCOMES
  jsr MBLOW
  jsr MSWEEP
  jsr MGOES
  pla
  tax
  rts
END-CODE
CODE MBODIES \ at the end of a step: a stunned one that flies faster than 2 hits whom it touches
  jsr MCOMES
  ldy #0
loop: cpy MCOUNT
  bcs over
  ldx MORDER,y
  iny
  sty MOLD+1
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
body: lda OVXL,x       \ those that are gone never have these states
  ldy OVXH,x
  jsr quick
  bcs fast
  lda OVYL,x
  ldy OVYH,x
  jsr quick
  bcs fast
next: ldy MOLD+1
  jmp loop
over: jsr MSWEEP
  jmp MGOES
fast: lda OTYPE,x      \ what MBOXES would make of his box: his place + width - 1 - FX, and the same for y
  and #$3F
  tay
  clc
  lda OXL,x
  adc FW,y
  sta MC0
  lda OXH,x
  adc #0
  sta MC1
  sec
  lda MC0
  sbc FX,y
  sta MC0
  bcs p1
  dec MC1
p1: clc
  lda OYL,x
  adc FH,y
  sta MR0
  lda OYH,x
  adc #0
  sta MR1
  sec
  lda MR0
  sbc FY,y
  sta MR0
  bcs p2
  dec MR1
p2: lda FW,y
  sta MP4
  inc MP4
  lda FH,y
  sta MP5
  inc MP5
  stx MSGX
  ldy #0
who: jsr MFINDS
  bcc next
  cpx MSGX
  beq who
  lda MSTAT,x
  cmp #98
  bcs who
  txa
  pha
  ldx MSGX
  lda OXL,x
  sta MP0
  lda OXH,x
  sta MP1
  jsr MTHIRD
  lda #1
  sta MP2
  lda #4
  sta MP3
  pla
  tax
  lda MOLD+1           \ gems use it
  pha
  jsr MBLOW
  pla
  sta MOLD+1
  jmp next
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
END-CODE

\ --- bullet ---
CODE MAWAY \ the rest of this creature's step is in bank 24, mobs-far.fth. Only in place of an rts to MOBS_ONE
  pla
  pla
  lda #$98
  rts
END-CODE
CODE MINHERO \ carry set: the box MP0 .. MP5 touches the hero, dead or not
  ldy H_HALF           \ MC0, MC1 = how far he reaches left and up, MR0, MR1 = right and down
  sty MC0
  sty MR0
  ldy H_TOP
  sty MC1
  ldy #8
  sty MR1
  stx MOWN
  ldx #2
axis: txa              \ 0 < corner + size + reach - his place < size + both reaches
  lsr a
  tay
  clc
  lda MP0,x
  adc MP4,y
  sta MT
  lda MP1,x
  adc #0
  sta MT2
  clc
  lda MT
  adc MC0,y
  sta MT
  bcc n1
  inc MT2
n1: sec
  lda MT
  sbc H_X,x
  sta MT
  lda MT2
  sbc H_X+1,x
  bne no
  lda MT
  beq no
  clc
  lda MC0,y
  adc MR0,y
  adc MP4,y
  sbc MT               \ carry is clear: one less
  bcc no
  dex
  dex
  bpl axis
  ldx MOWN
  sec
  rts
no: ldx MOWN
  clc
  rts
END-CODE
CODE MFIND_LADY \ A keeper's bullet only hits damsels among creatures. Keep creation order.
  ldy #0
loop: cpy MCOUNT
  bcs none
  ldx MORDER,y
  lda OTYPE,x
  cmp #MT_DAMSEL
  beq lady
  iny
  bne loop
lady: jsr MFINDS         \ she, or the next one that is touched
  bcc none
  lda OTYPE,x
  cmp #MT_DAMSEL
  bne loop
  rts                  \ carry is set
none: clc
  rts
END-CODE
CODE MBULLET
  lda #$10
  jsr MLOAD
  lda MXL
  sta MP0
  lda MYL
  sta MP2
  jsr MMOVE
  inc MTIME,x
  inc MFATE            \ most ways lead to its end
  stx MOWN
  ldx #2               \ the box that it swept, y then x: from 1 before the lower end, 2 + distance
axis: sec
  lda MXL,x
  sbc MP0,x
  bmi back
  sta MT
  sec
  lda MXL,x
  sbc MT
  sta MP0,x
  lda MXH,x
  sbc #0
  sta MP1,x
  jmp size
back: eor #$FF
  clc
  adc #1
  sta MT
  lda MXL,x
  sta MP0,x
  lda MXH,x
  sta MP1,x
size: lda MP0,x
  bne p
  dec MP1,x
p: dec MP0,x
  lda MT
  clc
  adc #2
  pha
  dex
  dex
  bpl axis
  pla
  sta MP4
  pla
  sta MP5
  ldx MOWN
  jsr MINHERO
  bcc him
  jmp MAWAY
him: jsr MBOXES
  stx MOWN
  lda OEXTRA,x
  bpl any
  jsr MFIND_LADY
  bcs hits
  bcc nobody
any: ldy #0
  jsr MFINDS
  bcs hits
nobody: ldx MOWN
  lda MCL
  ora MCR
  ora MCT
  ora MCB
  bne out
  lda MTIME,x
  cmp #101
  bcs out
  dec MFATE
out: rts
hits: lda MXL
  sta MP0
  lda MXH
  sta MP1
  lda #4
  sta MP2
  lda #5
  sta MP3
  lda MOWN
  pha
  jsr MBLOW
  pla
  sta MOWN
  tay
  lda OHP,x            \ for his blood: FX_SPILL of game-particles.fth
  sta OHP,y
  lda OTYPE,x
  sta OSTATUS,y
  cmp #$FF
  beq done
  lda OVXL,y
  sta OVXL,x
  lda OVXH,y
  sta OVXH,x
  lda #0
  sta OVYL,x
  lda OTYPE,x
  cmp #MT_DAMSEL
  bne other
  jsr MTHIRD
  lda #$FA
  bne vy
other: lda #$FC
vy: sta OVYH,x
done: ldx MOWN
  lda #1
  sta MFATE
  rts
END-CODE

\ --- shopkeeper ---
CODE MSHOOTS \ six bullets
  stx MOWN
  lda #6
  sta MOLD
shot: jsr MROLL3
  clc
  adc #6
  ldy OFACE,x
  bne r
  eor #$FF
  clc
  adc #1
r: clc
  adc OVXH,x
  sta MSGX
  jsr MROLL            \ roll(256) - roll(256)
  sta MC0
  jsr MROLL
  sta MT
  sec
  lda MC0
  sbc MT
  sta MC0
  lda #0
  sbc #0
  sta MC1
  ldy #12
  lda OFACE,x
  bne g
  ldy #4
g: sty MSGY
  lda #MT_BULLET
  jsr MALLOC
  bcc full
  lda #$0B             \ awake from the start: it moves, and traps see that
  sta OFL,x
  lda #$80
  sta OEXTRA,x
  lda MSGX
  sta OVXH,x
  lda MC0
  sta OVYL,x
  lda MC1
  sta OVYH,x
  ldy MOWN
  lda OVXL,y
  sta OVXL,x
  clc
  lda MXL
  adc MSGY
  sta OXL,x
  lda MXH
  adc #0
  sta OXH,x
  lda MYL
  adc #8
  sta OYL,x
  lda MYH
  adc #0
  sta OYH,x
  ldy MCOUNT
  txa
  sta MORDER,y
  inc MCOUNT
full: ldx MOWN
  dec MOLD
  bne shot
  jsr MKNUM
  lda #30
  sta MKFIRE,y
  dec OVYH,x
  ldy OFACE,x
  lda OVXH,x
  clc
  adc back,y
  sta OVXH,x
  rts
back: .byte 3 $FD
END-CODE
CODE MKAIM
  ldy #1
  lda MDXH
  bmi left
  bne set
  lda MDXL
  cmp #8
  bcs set
left: dey
set: tya
  sta OFACE,x
  rts
END-CODE
CODE MKTURNS \ A = pause: every so often he turns towards the hero, if that one is at his height and not too near
  sta MGO
  jsr MKNUM
  lda MKTURN,y
  beq t
  sec
  sbc #1
  sta MKTURN,y
out: rts
t: lda MDYH
  bne out
  ldy MDYL             \ 1 .. 15
  dey
  cpy #15
  bcs out
  lda MCB
  beq out
  lda #17
  jsr MWITHIN
  bcs out
  jsr MKNUM
  lda MGO
  sta MKTURN,y
  jmp MKAIM
END-CODE
CODE MKPACES \ stops for 20 + roll(31)
  lda #31
  jsr MROLLN
  clc
  adc #20
  sta MTIME,x
  lda #4
  sta MSTAT,x
  rts
END-CODE
CODE MKTOUCH
  lda MSTAT,x
  beq out
  cmp #5
  beq out
  cmp #98
  bcs out
  lda H_STUN
  bne out
  lda #0
  sta MBOX
  jsr MOVERLAP
  bcc out
  lda MDXL
  cmp #17
  bcs out
  lda H_STATE
  cmp #15
  beq air
  cmp #16
  bne side
air: lda MDYL
  bmi stomp
  cmp #5
  bcs side
stomp: lda H_FALL      \ (fall + 15) / 16
  bne f
  dec H_FALL+1
f: dec H_FALL
  jsr MSTOMP
  lda MT
  sta MP2
  lda #3
  sta MP3
  lda H_X
  sta MP0
  lda H_X+1
  sta MP1
  jmp MBLOW
out: rts
side: jmp MAWAY        \ grabs or hurts him
END-CODE
CODE MGETGUN \ a shotgun that he touches is his again: the oldest one, by the items' list. One that fell in this step is not in it yet, so all slots come after it
  stx MOWN
  ldy #$FF
  sty MQX
next: inc MQX
  ldy MQX
  ldx $7190,y          \ IG_ORDER
  cpy $71DA            \ IG_COUNT
  bcc test
  tya
  sbc $71DA
  tax
  cpx #64
  bcs out
test: lda OSTATUS,x    \ bit 7: one that lay still and was taken in this step
  bmi next
  lda OTYPE,x
  cmp #MT_SHOTGUN
  bne next             \ carry is set. Its middle: x - 2 .. x + 17, y - 3 .. y + 19
  lda OXL,x
  sbc MXL
  tay
  lda OXH,x
  sbc MXH
  cpy #$FF             \ -1 .. 17: the one that is less than 0
  adc #0
  bne next
  iny
  cpy #19
  bcs next             \ carry is clear: one less
  lda OYL,x
  sbc MYL
  tay
  lda OYH,x
  sbc MYH
  cpy #$FC             \ -4 .. 18
  adc #0
  bne next
  tya
  clc
  adc #4
  cmp #23
  bcs next
  lda OFL,x
  and #4               \ it lies still as a part of the background: IG-CLEAN takes it out of there and frees its slot
  beq free
  lda #$80
  sta OSTATUS,x
  bne gone
free: sta OTYPE,x
  sta OFL,x
gone: inc $71E6            \ IG_REMOVED: its slot must leave the items' list before something else gets it, see GUN-BACK of game-step.fth
  cpx MHOLDS
  bne mine
  lda #$FF
  sta MHOLDS
  sta MHOLDS+1
mine: ldx MOWN
  jsr MKNUM
  ora MKGUN
  sta MKGUN
out: ldx MOWN
  rts
END-CODE
CODE MATTACKS
  jsr MKNUM
  bit MKANGRY
  bne angry
  jsr MKRAGES
angry: lda #20
  jsr MKTURNS
  jsr MTURN
  lda #0
  ldy #3
  jsr MSPEED
  jsr MKNUM
  bit MKGUN
  beq nogun
  lda MKFIRE,y
  beq ready
  sec
  sbc #1
  sta MKFIRE,y
  bcs j1               \ always
ready: clc             \ -23 .. 39
  lda MDYL
  adc #23
  tay
  lda MDYH
  adc #0
  bne j1
  cpy #63
  bcs j1
  lda MDXH             \ in front of him
  bmi isleft
  bne isright
  lda MDXL
  cmp #8
  beq j1
  bcs isright
isleft: lda OFACE,x
  beq shoot
  bne j1
isright: lda OFACE,x
  beq j1
shoot: lda #96
  jsr MWITHIN
  bcc j1
  jsr MSHOOTS
j1: jmp jumps
nogun: jsr MGETGUN
jumps: lda MCB
  beq flies
  lda MCT
  bne chases
  lda MDYH             \ the hero is below and nearer than 64: no jump
  bmi go
  ora MDYL
  beq go
  clc
  lda MDXL
  adc #55
  tay
  lda MDXH
  adc #0
  bne go
  cpy #127
  bcc chases
go: ldy OFACE,x
  lda MW0
  and row0,y
  bne jump
  lda offs,y
  ldy #0
  jsr MPOINT
  bcs jump
  lda MDYH             \ a gap, and he is not lower than 16
  bmi gap
  bne chases
  lda MDYL
  cmp #17
  bcs chases
gap: ldy OFACE,x
  lda MW1
  and row1,y
  bne chases
  lda offs,y
  ldy #16
  jsr MPOINT
  bcs chases
jump: jsr MROLL
  lda #$F9             \ up 7, or 8
  bit MR+1
  bpl u
  lda #$F8
u: sta OVYH,x
  lda #0
  sta OVYL,x
  beq chases
row0: .byte 8 1
row1: .byte $80 $10
offs: .byte $F0 32
flies: lda MDYH
  bmi chases
  bne fast
  lda MDYL
  cmp #9
  bcc chases
fast: lda #$80
  ldy #1
  jsr MSPEED
chases: lda H_DEAD
  beq out
  lda #1
  sta MSTAT,x
out: rts
END-CODE
CODE MSHOPKEEPER
  jsr MSTAND
  php
  lda OVYH,x           \ falls no faster than 8
  bmi v
  cmp #8
  bcc v
  lda #8
  sta OVYH,x
  lda #0
  sta OVYL,x
v: plp
  bcc whole
  lda OHP,x
  pha
  lda #0
  sta OHP,x
  pla
  beq was
  bmi was
  jmp MKDIES
was: rts
whole: lda MSTAT,x
  cmp #98
  bcc lives
  bne body
  jsr MSTUNNED
  lda MSTAT,x
  cmp #99
  bne stays
  jmp MKDIES          \ if a stunned keeper dies, release his gold once he comes to rest
body: jmp MSTUNNED
stays: cmp #0
  bne was
  lda #2
  sta MSTAT,x
  rts
lives: jsr MLANDS
  jsr MDIST
  ldy #0
  jsr MGAPS
  bcc g
  lda #$FF
  sta MAX
  sta MAY
g: lda MSTAT,x
  beq waits
  cmp #5
  beq follows
  cmp #4
  bne n4
  jmp pauses
n4: cmp #1
  bne n1
  jmp paces
n1: cmp #3
  beq thrown
  jsr MATTACKS
a1: jmp after
thrown: dec MTIME,x
  bne a1
  dec MSTAT,x          \ 3, now 2
  bne a1
waits: jsr MKAIM
  lda #4
  ldy MTHIEF
  bne w
  ldy MMURDER
  bne w
  jsr MKNUM
  and MKSHOP           \ in this one's shop, and it is not the dice house
  beq a1
  lda #5
w: sta MSTAT,x
  bne a1
follows: jsr MTURN
  lda #10
  jsr MKTURNS
  lda MDYH
  bmi stop
  lda #12
  jsr MWITHIN
  bcs stop
  lda #32              \ 24 times the distance, at most 3
  jsr MWITHIN
  bcc full
  jsr MSQUARE
  sta MT2              \ its root: take off 1, 3, 5
  ldy #0
  sty MGO
root: lda MGO
  asl a
  sta MC0
  sec
  lda MT
  sbc MC0
  sta MT
  lda MT2
  sbc #0
  sta MT2
  bcc rooted
  lda MT
  sbc #1
  sta MT
  lda MT2
  sbc #0
  sta MT2
  bcc rooted
  inc MGO
  bne root
rooted: lda MGO
  sta $5205
  lda #24
  sta $5206
  lda $5205
  ldy $5206
  jmp go
full: lda #0
  ldy #3
go: jsr MSPEED
  jmp cost
stop: jsr MHALT
cost: lda MCOST
  bne a2
  sta MSTAT,x
a2: jmp after
pauses: lda MCB
  beq p
  lda MTIME,x
  beq p
  dec MTIME,x
p: lda MTIME,x
  bne a2
  jsr MROLL
  asl a
  lda #0
  rol a
  sta OFACE,x
  lda #1
  sta MSTAT,x
  bne after
paces: jsr MTURN
  jsr beside
  bcs floor
  jsr MKPACES
floor: lda #$80
  ldy #1
  jsr MSPEED
  lda #100
  jsr MROLLN
  bne after
  jsr MKPACES
  jsr MHALT
after: lda MSTAT,x
  cmp #4
  beq calm
  cmp #1
  bne ends
calm: lda H_DEAD
  bne near
  lda MDYH             \ not lower than 23
  bmi b
  bne near
  lda MDYL
  cmp #24
  bcs near
b: lda #64
  jsr MWITHIN
  bcs attack
near: lda MDXH         \ 5 .. 11
  bne ends
  lda MDXL
  sec
  sbc #5
  cmp #7
  bcs ends
attack: lda #2
  sta MSTAT,x
ends: jsr MSLOW
  jmp MKTOUCH
beside: lda OFACE,x    \ carry set: solid at the pixel before his feet, at his head's height
  beq left
  lda MW0
  and #2
  bne yes
  lda #16
  bne off
left: ldy MFX
  beq l0
  lda #4
  bne l1
l0: lda #8
l1: and MW0
  bne yes
  lda #$FF
off: ldy #0
  jmp MPOINT
yes: sec
  rts
END-CODE
CODE MOBS_ONE \ the creature in slot X. A = 0: done
  lda OTYPE,x
  cmp #MT_SHOPKEEPER
  bne b
  jsr MSHOPKEEPER
  lda #0
  rts
b: jsr MBULLET
  lda #0
  rts
END-CODE
DECIMAL
