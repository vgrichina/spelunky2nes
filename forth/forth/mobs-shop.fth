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
  .fast FETCH-ORIGIN mobs-position.fth rts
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
  .fast DROP-SHOTGUN r3-keeper-shop.fth rts
END-CODE
CODE MKDIES \ count the kill when he drops his gold, before the body can be stunned again
  .fast KEEPER-PAYOUT r3-keeper-shop.fth rts
END-CODE

\ --- theft and damage: he is angry ---
CODE MKRAGES \ A = his bit: he has been angry now, and nothing in the level is for sale any more
  ora MKANGRY
  sta MKANGRY
  .fast CLOSE-SHOP mobs-shop.fth rts
END-CODE
\ scrShopkeeperAnger.gml: the nearest shopkeeper, by the line between the origins, and also if he lies dead: then nobody minds.
\ One whom the engine has not made yet counts too, where the level puts him; he will be angry when he is made.
CODE MANGER \ Y = slot of what makes him angry, FF: the hero, FE: each of them for himself. X stays. MP0-5, MGO, MOLD, MOWN too
  sty MR
  .fast SHOP-ANGER r3-keeper-anger.fth rts
hero: ldy #3
copy: lda H_X,y
  sta MC0,y
  dey
  bpl copy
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
t: cmp #MT_BONES        \ nor are bones that wait: oFakeBones.gml
  beq loop
  sty MT2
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
  bcc no               \ carry is set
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
  ldy MT2              \ carry is set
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
  .fast SKULL-ROLLS mobs-shop.fth jsr MEIGHT
  .fast KEEPER-SKULL mobs-shop.fth ldx MOWN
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
CODE BLOW_FROM \ MT, MT2 = its x - where the blow comes from
  sec
  lda OXL,x
  sbc MP0
  sta MT
  lda OXH,x
  sbc MP1
  sta MT2
  rts
END-CODE
CODE BLOW_SIDE \ carry set: from the left of its x
  lda MT2
  bmi left
  ora MT
  cmp #1
  rts
left: clc
  rts
END-CODE
CODE BLOW_MIDDLE \ carry set: from the left of its middle: from < x + 8
  lda MT
  clc
  adc #7
  lda MT2
  adc #0
  eor #$80
  asl a
  rts
END-CODE
CODE BLOW_LOSES \ lives, no lower than -128
  sec
  lda OHP,x
  sbc MP2
  bvc h
  lda #$80
h: sta OHP,x
  rts
END-CODE
CODE BLOW_RISES
  ldy MP3
  lda up,y
  sta OVYH,x
  lda #0
  sta OVYL,x
  rts
up: .byte $FD $FD $FD $FA $FA $FC $FA $FA
END-CODE
CODE BLOW_KEEPER \ carry clear: this one was hit less than 10 steps ago
  jsr MKNUM
  lda MHITS,y
  bne out
  lda #10
  sta MHITS,y
  sec
  rts
out: clc
  rts
END-CODE
CODE BLOW_SOLD
  txa
  tay
  jmp MANGER
END-CODE
CODE BLOW_GEMS
  lda #16
  sta MAX
  lda #24
  sta MAY
  jsr MGIANTDIES
  lda #0
  sta MFATE
  rts
END-CODE
CODE BLOW_CAVE \ carry clear: he feels nothing. Else he lies stunned
  lda MSTAT,x   \ keep the standalone hit gate in step with FX_CAVE_BLOW
  cmp #98
  bcc cv
  lda MP3
  cmp #1               \ oCaveman.gml 4_576: a machete can cut a stunned one
  beq cv
  cmp #5
  beq cv
  cmp #6
  bne out
cv: lda #98
  sta MSTAT,x
  sta MFLY
  lda #200
  ldy MP3
  cpy #5
  bne long
  lda #20
long: sta MTIME,x
  sec
  rts
out: clc
  rts
END-CODE
CODE MBLOW \ X = slot, MP0 = where from, MP2 = how hard, MP3 = by what: 0 whip, 1 machete, 2 mattock, 3 stomp, 4 thing, 5 bullet, 6 blast, 7 teleport
  .fast BLOW blow.fth rts
END-CODE
CODE MSWEEP \ the order without those that are gone
  lda MGONE
  beq out
  ldy #0
  sty MGONE
  sty MT
loop: cpy MCOUNT
  bcs done
  ldx MORDER,y
  iny
  inc OTYPE,x          \ $FF: gone, the slot is free now
  beq loop
  dec OTYPE,x
  txa
  ldx MT
  sta MORDER,x
  inc MT
  bne loop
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
  .fast THROWN-BODIES r3-keeper-bodies.fth rts
box: lda OTYPE,x      \ what MBOXES would make of his box: his place + width - 1 - FX, and the same for y
  and #$3F
  tay
  clc                  \ in two steps: the damsel's FX is more than her FW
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
  rts
quick: cpy #0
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
  .fast BULLET-HERO r3-keeper-bullet.fth lda MD
  lsr a
  rts
hero_axis: txa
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
  bcc high
  inc MT2
high: sec
  lda MT
  sbc H_X,x
  sta MT
  lda MT2
  sbc H_X+1,x
  bne miss
  lda MT
  beq miss
  clc
  lda MC0,y
  adc MR0,y
  adc MP4,y
  sbc MT
  rts
miss: clc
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
CODE BULLET_SWEEPS \ moves it; MP0 .. MP5 = the box that it swept
  .fast SWEEP-BULLET r3-keeper-bullet.fth rts
sweep_axis: sec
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
  jmp corner
back: eor #$FF
  clc
  adc #1
  sta MT
  lda MXL,x
  sta MP0,x
  lda MXH,x
corner: sta MP1,x
  lda MP0,x
  bne low
  dec MP1,x
low: dec MP0,x
  rts
END-CODE
CODE BULLET_MEETS \ carry set: it hit a creature
him: jsr MBOXES
  stx MOWN
  lda OEXTRA,x
  bpl any
  jsr MFIND_LADY
  jmp found
any: ldy #0
  jsr MFINDS
found: bcs hits
nobody: ldx MOWN        \ carry is clear
  rts
hits:
  .fast HIT-CREATURE r3-keeper-bullet.fth jmp done
done:
  .fast BULLET-EXIT r3-keeper-bullet.fth sec
  rts
END-CODE
CODE BULLET_STOPS \ at a wall
  rts
END-CODE
CODE MBULLET \ the rule: forth/stitch/bullet.fth
  jsr BULLET_SWEEPS
  jsr MINHERO
  bcc him
  jmp MAWAY
him:
  .fast BULLET bullet.fth rts
END-CODE

\ --- shopkeeper ---
CODE MSHOOTS \ six bullets
  .fast KEEPER-SHOOTS r3-keeper-shop.fth rts
END-CODE
CODE MKAIM
  .fast KEEPER-AIMS r3-keeper-shop.fth rts
END-CODE
CODE MKTURNS \ A = pause: every so often he turns towards the hero, if that one is at his height and not too near
  sta MGO
  .fast KEEPER-TURNS r3-keeper-shop.fth rts
END-CODE
CODE MKPACES \ stops for 20 + roll(31)
  .fast KEEPER-PAUSES r3-keeper-shop.fth rts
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
  .fast PICK-UP-GUN r3-keeper-shop.fth rts
END-CODE
CODE MKAHEAD \ A = 0 beside him, 16 below that. Carry set: solid there, on the side he looks to
  sta MGO
  ldy OFACE,x
  asl a                \ is it 0? A is not wanted any more
  bne low
  lda MW0
  and row0,y
  bpl cells            \ always
low: lda MW1
  and row1,y
cells: bne yes
  lda offs,y
  ldy MGO
  jmp MPOINT
yes: sec
  rts
row0: .byte 8 1
row1: .byte $80 $10
offs: .byte $F0 32
END-CODE
CODE MKFRONT \ carry set: the hero is on the side he looks to, not just at his own place
  lda OFACE,x
  eor #1
  lsr a                \ carry clear if he looks right: one more goes off
  lda MDXL
  sbc #8
  lda MDXH
  sbc #0
  asl a                \ carry set: the hero is to his left
  lda OFACE,x
  adc #0               \ 1 if one of the two is so, not both
  lsr a
  rts
END-CODE
CODE MKREADY \ carry clear: he may fire. Carry set: it counts down
  jsr MKNUM
  lda MKFIRE,y
  cmp #1
  bcc yes
  sbc #1
  sta MKFIRE,y         \ carry is set
yes: rts
END-CODE
CODE MKSTANDS \ MSTAND, and he falls no faster than 8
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
  rts
END-CODE
CODE MKFOLLOWS
  .fast FOLLOWS-CUSTOMER r3-keeper-shop.fth rts
END-CODE
CODE MKNEAR \ carry set: near. The bat's MWITHIN in mobs.fth answers the other way round
  jmp MWITHIN
END-CODE
CODE MKGAPS \ MGAPS, and a gap over 255 is 255
  ldy #0
  jsr MGAPS
  bcc g
  lda #$FF
  sta MAX
  sta MAY
g: rts
END-CODE
CODE MKBESIDE
  lda OFACE,x          \ carry set: solid at the pixel before his feet, at his head's height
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
CODE MSHOPKEEPER \ the rule: forth/stitch/keeper.fth
  .fast KEEPER keeper.fth rts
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
