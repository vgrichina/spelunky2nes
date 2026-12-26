\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-big.fth: bank 16, more creatures: caveman and what he sees, false bones, skeleton. As reference/creatures.js.
\ The first part of mobs.fth comes before it. The loop in bank 15 loads MXL .. MYH and leaves the slot in X, MFATE tells it
\ what becomes of the creature. Up to the line with === this file is also in the banks 17 and 23.
HEX
33 CONSTANT MOLD       \ 2 bytes
35 CONSTANT MOWN

\ --- new things ---
CODE MALLOC \ A = type: X = a free slot, cleared; carry clear if there is none
  sta MJ
  ldx #62
loop: ldy OTYPE+1,x
  beq upper
  ldy OTYPE,x
  beq found
  dex
  dex
  bpl loop
  clc
  rts
upper: inx
found: ldy #2           \ 24 arrays of 64: the even fields, then the odd fields
clear: lda #0
  .rep 12
  sta OTYPE+I*128,x
  .end
  txa
  clc
  adc #64
  tax
  dey
  bne clear
  eor #$80
  tax
  lda MJ
  sta OTYPE,x
  lda #1
  sta OHP,x
  sta OFACE,x
  lda #2
  sta OSTATUS,x
  lda #$FF
  sta OSOURCE,x
  sec
  rts
END-CODE
CODE MSKULL \ a skeleton is gone: its skull flies off, a thing for the items' code
  jsr MROLL            \ roll(4) - roll(4)
  asl a
  rol a
  rol a
  and #3
  sta MAX
  jsr MROLL
  asl a
  rol a
  rol a
  and #3
  sta MAY
  lda #3
  jsr MROLLN
  eor #$FF             \ -(1 + n)
  sta MT2
  stx MOWN
  lda #MT_SKULL
  jsr MALLOC
  bcc full
  lda #1
  sta OFL,x
  lda #8               \ the traps look at its size before the items' code does
  sta OWIDTH,x
  sta OHEIGHT,x
  lda MAX
  sec
  sbc MAY
  sta OVXH,x
  lda MT2
  sta OVYH,x
  lda MXL
  clc
  adc #8
  sta OXL,x
  lda MXH
  adc #0
  sta OXH,x
  lda MYL
  clc
  adc #8
  sta OYL,x
  lda MYH
  adc #0
  sta OYH,x
full: ldx MOWN
  rts
END-CODE

\ --- moving ---
CODE MSTAND \ box 0: move and fall by 0.6; carry set if crushed or spiked
  lda #0
  jsr MLOAD
  jsr MSTEPS
  lda MCB              \ the usual: stands, and goes on standing
  beq falls
  lda OVYL,x
  ora OVYH,x
  bne falls
  jsr MCRUSHED
  bcc out
  lda #154             \ a dead caveman keeps it
  sta OVYL,x
out: rts
falls: lda #154
  jsr MFALL
  jmp MCENTRE
END-CODE
CODE MLANDS \ on the floor: no speed down
  lda MCB
  beq out
  lda #0
  sta OVYL,x
  sta OVYH,x
out: rts
END-CODE
CODE MTURN
  lda MCL
  ora MCR
  beq out
  lda OFACE,x
  eor #1
  sta OFACE,x
out: rts
END-CODE
CODE MSPEED \ Y, A = speed forward, high and low byte
  sta OVXL,x
  tya
  sta OVXH,x
  lda OFACE,x
  bne out
  sec
  sbc OVXL,x
  sta OVXL,x
  lda #0
  sbc OVXH,x
  sta OVXH,x
out: rts
END-CODE
CODE MSLOW \ 0.1 less, and below 0.5 nothing
  lda OVXH,x
  bmi left
  lda OVXL,x
  sec
  sbc #26
  tay
  lda OVXH,x
  sbc #0
  bmi stop
  bne keep
  cpy #128
  bcs keep
stop: lda #0
  tay
keep: sta OVXH,x
  tya
  sta OVXL,x
  rts
left: lda OVXL,x
  clc
  adc #26
  tay
  lda OVXH,x
  adc #0
  bpl stop
  cmp #$FF
  bne keep
  cpy #$81
  bcs stop
  bcc keep
END-CODE
CODE MTHIRD \ vx * 0.3, as hero.js mul()
  lda OVXH,x     \ |v| * 3 / 10
  sta MI
  bmi neg
  ldy OVXL,x
  jmp abs_
neg: sec
  lda #0
  sbc OVXL,x
  tay
  lda #0
  sbc OVXH,x
abs_: sta MQX+1
  sty MQX
  tya
  asl a
  sta MT
  lda MQX+1
  rol a
  sta MT2
  sec                  \ (3 v + 1) / 2, and MFIFTH adds the 2 that is missing
  lda MT
  adc MQX
  sta MQX
  lda MT2
  adc MQX+1
  lsr a
  ror MQX
  sta MQX+1
  jsr MFIFTH
  lda MI
  bmi back
  lda MQX
  sta OVXL,x
  lda MQX+1
  sta OVXH,x
  rts
back: sec
  lda #0
  sbc MQX
  sta OVXL,x
  lda #0
  sbc MQX+1
  sta OVXH,x
  rts
END-CODE
CODE MBOUNCE \ thrown: off the ceiling with 0.8 of the speed, off walls with 0.5; on the floor 0.5, and 0.3 sideways
  lda MCT
  beq side
  lda OVYH,x
  bpl side
  sec                  \ -vy * 4 / 5
  lda #0
  sbc OVYL,x
  sta MQX
  lda #0
  sbc OVYH,x
  asl MQX
  rol a
  asl MQX
  rol a
  sta MQX+1
  jsr MFIFTH
  lda MQX
  sta OVYL,x
  lda MQX+1
  sta OVYH,x
side: lda MCL
  ora MCR
  beq floor
  lda OVXH,x           \ v >= 0: -(v + 1) / 2; else (1 - v) / 2: both are the lower half of (v < 0) - v
  asl a
  lda #0
  rol a
  sec
  sbc OVXL,x
  sta OVXL,x
  lda #0
  sbc OVXH,x
  cmp #$80
  ror a
  sta OVXH,x
  ror OVXL,x
floor: lda MCB
  bne lands
  rts
lands: lda OVYH,x
  bmi still
  beq still
  cmp #1
  bne up
  ldy OVYL,x
  beq still
up: sec                \ -(v + 1) / 2 is the lower half of -v
  lda #0
  sbc OVYL,x
  sta OVYL,x
  lda #0
  sbc OVYH,x
  sec
  ror a
  sta OVYH,x
  ror OVYL,x
  jmp slides
still: lda #0
  sta OVYL,x
  sta OVYH,x
slides: jsr MTHIRD
  lda OEXTRA,x
  ora #$80
  sta OEXTRA,x
  rts
END-CODE
CODE MREACH \ of a small one: MDIST; carry set if the hero is near enough for a touch
  sec
  lda H_X
  sbc MXL
  sta MDXL
  tay
  lda H_X+1
  sbc MXH
  sta MDXH
  beq right
  cmp #$FF
  bne far
  cpy #$E0
  bcs near
far: clc
  rts
right: cpy #32
  bcs far
near: sec
  lda H_Y
  sbc MYL
  sta MDYL
  lda H_Y+1
  sbc MYH
  sta MDYH
  sec
  rts
END-CODE

CODE MSTILL \ Z set: it has no speed
  lda OVXL,x
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  rts
END-CODE
CODE MSTUNNED \ lies or flies stunned: comes to on the floor, state 0; a dead one stays, state 99
  jsr MBOUNCE
  lda OHP,x
  beq body
  bmi body
  lda MCB
  beq out
  dec MTIME,x
  bne out
  lda #0
  sta MSTAT,x
out: rts
body: jsr MSTILL
  bne out
  lda #99
  sta MSTAT,x
  lda MCB
  beq out
  lda OEXTRA,x
  ora #$40
  sta OEXTRA,x
  rts
END-CODE
\ === bank 16 only ===
\ --- caveman ---
CODE MPAUSE \ stands for 20 + roll(31)
  lda #31
  jsr MROLLN
  clc
  adc #20
  sta MTIME,x
  lda #0
  sta MSTAT,x
  rts
END-CODE
CODE MLOOKOUT \ his look flies 10 a step, a thing of its own without a picture
  stx MOWN
  lda OFACE,x
  sta MT
  lda #MT_SIGHT
  jsr MALLOC
  bcc full
  lda #$0A
  ldy MT
  bne right
  lda #$F6
right: sta OVXH,x
  lda #$0A
  sta OFL,x
  lda MXL
  sta OXL,x
  lda MXH
  sta OXH,x
  lda MYL
  sta OYL,x
  lda MYH
  sta OYH,x
  lda H_TIME           \ its time of birth
  sta OTIMERL,x
  lda H_TIME+1
  sta OEXTRA,x
  txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
full: ldx MOWN
  rts
END-CODE
CODE MHUMAN \ touch() for a caveman; needs MDIST
  jsr MOVERLAP
  bcc far
  lda MDXL             \ at most 8 from the middle
  cmp #17
  bcs far
  lda H_STATE
  cmp #15
  beq air
  cmp #16
  bne side
air: lda MDYL
  bmi stomp
  cmp #5
  bcs side
stomp: jsr MSTOMP
  lda #98
  sta MSTAT,x
  lda #200
  sta MTIME,x
  lda #0
  sta OVXL,x
  sta OVYL,x
  lda #$FA
  sta OVYH,x
  lda #2
  ldy MDXL
  cpy #8
  bcc vx
  lda #$FE
vx: sta OVXH,x
  lda OHP,x
  sec
  sbc MT
  sta OHP,x
  beq dies
  bpl far
dies: lda #99
  sta MSTAT,x
far: rts
side: jsr MHURT
  bcc far
  lda MDYH             \ he is higher: up with him
  bpl far
  lda #$FA
  sta H_VY+1
  lda #0
  sta H_VY
  rts
END-CODE
CODE MCAVEMAN
  lda OEXTRA,x         \ dead, lies still, and nothing around has changed
  and #$40
  beq lives
  lda OSTATUS,x
  and #2
  bne lives
  jsr MSTILL
  bne lives
  rts
lives: lda OEXTRA,x
  and #$BF
  sta OEXTRA,x
  jsr MSTAND
  bcc whole
  jsr MCRUSHED
  bcc spiked
  lda MSTAT,x
  asl a                \ 98 and more?
  bmi whole            \ who lies is crushed at another place
gone: lda #20          \ CavemanDie, as COUNT_BODY of game-mobs.fth
  sta $7DFC            \ OLDNOISE of game-base.fth
  inc MFATE            \ only blood is left of him, and it is nobody's kill
  rts
spiked: lda OHP,x
  beq was
  bmi was
  lda #99
  sta MSTAT,x
was: lda #0
  sta OHP,x
  rts
whole: lda MSTAT,x
  asl a
  bpl active
  lda MFY              \ something solid at (x+8, y+12)?
  cmp #4
  lda MW0
  bcc w
  lda MW1
  lsr a
  lsr a
  lsr a
  lsr a
w: ldy MFX
  cpy #8
  bcs r
  lsr a
r: and #2
  bne gone
  lda #8
  ldy #12
  jsr MPOINT
  bcs gone
  jmp MSTUNNED
active: lda MNB
  beq noblock
  jsr MFEET
noblock: jsr MLANDS
  lda MSTAT,x
  beq idle
  cmp #1
  beq walks
  jsr MTURN            \ attacks
  lda #0
  ldy #3
  jsr MSPEED
  jmp slows
idle: lda MCB
  beq top
  ldy #$04             \ stands at a wall: jump
  lda MFX
  bne l
  ldy #$08
l: tya
  ora #$02
  and MW0
  beq top
  lda #$FA
  sta OVYH,x
  lda #0
  ldy #1
  jsr MSPEED
  lda MTIME,x
  sec
  sbc #10
  sta MTIME,x
top: lda MCT
  beq waits
  lda OVYH,x
  bpl waits
  lda #0
  sta OVYL,x
  sta OVYH,x
waits: lda MCB
  beq over
  lda MTIME,x
  beq over
  bmi over
  dec MTIME,x
over: lda MTIME,x
  beq starts
  bpl look
starts: jsr MROLL
  asl a
  lda #0
  rol a
  sta OFACE,x
  lda #1
  sta MSTAT,x
  bne look
walks: jsr MTURN
  lda OFACE,x          \ the floor in front of him
  beq ahead
  lda #$20
  bne foot
ahead: lda MFX
  beq l2
  lda #$40
  .byte $2C
l2: lda #$80
foot: and MW1
  bne goes
  jsr MPAUSE
goes: lda #$80
  ldy #1
  jsr MSPEED
  jsr MROLL            \ roll(100) = 0 below 656
  cmp #2
  bcc rest
  bne look
  lda MR
  cmp #$90
  bcs look
rest: jsr MPAUSE
  sta OVXL,x
  sta OVXH,x
look: lda OEXTRA,x
  and #7
  beq now
  dec OEXTRA,x
  jmp slows
now: jsr MLOOKOUT
  lda OEXTRA,x
  ora #5
  sta OEXTRA,x
slows: jsr MSLOW
  jsr MREACH
  bcc out
  jmp MHUMAN
out: rts
END-CODE

\ --- what he sees ---
CODE MNEARBY \ MC0, MC1 = x and MR0, MR1 = y of a caveman: carry set if 100 or more between him and the hero
  lda #0
  sta MAX
  sta MAY
  sec
  lda H_X
  sbc MC0
  tay
  lda H_X+1
  sbc MC1
  bmi xm
  bne far
  tya                  \ d - half - 13
  sec
  sbc #13
  bcc rows
  sbc H_HALF
  bcc rows
  sta MAX
  jmp rows
xm: cmp #$FF
  bne far
  tya                  \ 3 - d - half
  eor #$FF
  clc
  adc #4
  bcs far
  sec
  sbc H_HALF
  bcc rows
  sta MAX
rows: sec
  lda H_Y
  sbc MR0
  tay
  lda H_Y+1
  sbc MR1
  bmi ym
  bne far
  tya                  \ d - top - 15
  sec
  sbc #15
  bcc sum
  sbc H_TOP
  bcc sum
  sta MAY
  jmp sum
ym: cmp #$FF
  bne far
  tya                  \ -d - 7
  eor #$FF
  sec
  sbc #6
  bcc sum
  sta MAY
sum: lda MAX
  cmp #100
  bcs out
  lda MAY
  cmp #100
  bcs out
  jsr MSQUARE
  cmp #$27
  bcc out
  bne far
  lda MT
  cmp #$10
out: rts
far: sec
  rts
END-CODE
CODE MALERT \ all cavemen within 100 of the hero attack, also those that sleep or are not made yet
  stx MOWN
  lda MCOUNT
  sta MI
loop: dec MI
  bmi unmade
  ldy MI
  ldx MORDER,y
  lda OTYPE,x
  cmp #MT_CAVEMAN
  bne loop
  lda MSTAT,x
  cmp #98
  bcs loop
  lda OXL,x
  sta MC0
  lda OXH,x
  sta MC1
  lda OYL,x
  sta MR0
  lda OYH,x
  sta MR1
  jsr MNEARBY
  bcs loop
  lda #2
  sta MSTAT,x
  bne loop
unmade: lda MCAVES
  sta MI
next: dec MI
  bmi out
  ldy MI
  lda #0
  sta MC1
  sta MR1
  sta MP+1
  lda MCAVE,y          \ THINGS + 4 * number: type, column, row, extra
  asl a
  rol MP+1
  asl a
  rol MP+1
  adc #<THINGS
  sta MP
  lda MP+1
  adc #>THINGS
  sta MP+1
  ldy #3
  lda (MP),y
  bmi next
  dey
  lda (MP),y
  .rep 4
  asl a
  rol MR1
  .end
  sta MR0
  dey
  lda (MP),y
  .rep 4
  asl a
  rol MC1
  .end
  sta MC0
  jsr MNEARBY
  bcs next
  ldy #3
  lda (MP),y
  ora #$40
  sta (MP),y
  bne next
out: ldx MOWN
  rts
END-CODE
CODE MOLDER \ carry set: more than 12 steps old
  sec
  lda H_TIME
  sbc OTIMERL,x
  tay
  lda H_TIME+1
  sbc OEXTRA,x
  bne yes
  cpy #13
  rts
yes: sec
  rts
END-CODE
CODE MBEAM \ MOLD = left end, MD = how far it came: carry set if the hero is in the beam
  sec
  lda H_X
  sbc MOLD
  tay
  lda H_X+1
  sbc MOLD+1
  beq right
  cmp #$FF
  bne no
  tya
  clc
  adc H_HALF
  bcc no
  beq no
  bne vertical
right: lda H_HALF
  bne wide
  cpy #0
  beq no
wide: clc
  adc #4
  adc MD
  sta MT
  cpy MT
  bcs no
vertical: sec
  lda H_Y
  sbc MYL
  tay
  lda H_Y+1
  sbc MYH
  beq below
  cmp #$FF
  bne no
  cpy #$FF
  beq yes
  bne no
below: lda H_TOP
  clc
  adc #10
  sta MT
  cpy MT
  bcc yes
no: clc
  rts
yes: sec
  rts
END-CODE
CODE MSIGHT
  lda MXL
  sta MOLD
  lda MXH
  sta MOLD+1
  jsr MOLDER
  php                  \ its birth and the clock stay put during this turn
  bcc flies
  lda #10              \ too old, for it slept outside the view: gone, unless the hero is within the longest beam
  sta MD
  lda OVXH,x
  bpl longest
  lda MXL
  sec
  sbc #10
  sta MOLD
  lda MXH
  sbc #0
  sta MOLD+1
longest: jsr MBEAM
  bcc expired
  lda MXL
  sta MOLD
  lda MXH
  sta MOLD+1
flies: lda #$20
  jsr MLOAD
  lda OVYL,x
  ora OVYH,x
  bne fullmove
  jsr MSLIDE           \ a look only uses the distance travelled, never floor or wall contacts
  jmp beam
fullmove: jsr MMOVE
beam: sec
  lda MXL
  sbc MOLD
  bpl right
  eor #$FF
  clc
  adc #1
  ldy MXL
  sty MOLD
  ldy MXH
  sty MOLD+1
right: sta MD
  jsr MBEAM
  bcc unseen
  plp
  jsr MALERT
gone: inc MFATE
  rts
unseen: plp
  bcs gone
  lda MD
  cmp #10
  bcc gone
  rts
expired: plp
  jmp gone
END-CODE

\ --- bones ---
CODE MBONES \ until the hero is near
  lda MSTAT,x
  bne wakes
  jsr MDIST
  lda MDYH
  bne lies
  ldy MDYL             \ 1 .. 15
  dey
  cpy #15
  bcs lies
  lda MDXL             \ -55 .. 71
  clc
  adc #55
  tay
  lda MDXH
  adc #0
  bne lies
  cpy #127
  bcs lies
  inc MSTAT,x
  lda #20
  sta MTIME,x
wakes: dec MTIME,x
  bne lies
  jsr MDIST
  ldy #0               \ left of x + 8?
  lda MDXH
  bmi face
  bne r
  lda MDXL
  cmp #8
  bcc face
r: iny
face: tya
  sta OFACE,x
  lda #MT_SKELETON
  sta OTYPE,x
  lda #$0A
  sta OFL,x
  lda #$FF
  sta OSOURCE,x
  lda #20
  sta MTIME,x
  lda #0
  sta MSTAT,x
  sta OEXTRA,x
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  lda #2
  sta MFATE
  rts
lies: lda OEXTRA,x     \ on the floor, and nothing around has changed
  beq falls
  lda OSTATUS,x
  and #2
  bne falls
  rts
falls: lda #$10
  jsr MLOAD
  jsr MMOVE
  lda #51
  jsr MFALL
  jsr MLANDS
  lda OVXL,x           \ a bullet can push them, then they do not stop
  ora OVXH,x
  beq still
  lda #0
  beq rests
still: lda MCB
rests: sta OEXTRA,x
  rts
END-CODE
CODE MSTRIP \ A = column's offset: carry set if a near block off the grid covers it beside the body
  clc
  adc MXL
  sta MT
  ldy MNB
  beq no
loop: lda MT
  sec
  sbc MNBX-1,y
  cmp #16
  bcs next
  lda MYL
  clc
  adc #15
  sec
  sbc MNBY-1,y
  cmp #31
  bcc yes
next: dey
  bne loop
no: clc
  rts
yes: sec
  rts
END-CODE
CODE MSKELETON
  jsr MSTAND
  bcs dead
  lda OHP,x            \ a ray or a wave takes lives and no more: he dies here
  beq dead
  bpl whole
dead: inc MFATE
  jmp MSKULL
whole: jsr MLANDS
  lda MSTAT,x
  bne walks
  dec MTIME,x
  bne touch
  inc MSTAT,x
  bne touch
walks: lda MCL
  ora MCR
  beq goes
  ldy #$44             \ shut in on both sides, at x - 2 and x + 17: no turn
  lda MFX
  cmp #2
  bcs l
  ldy #$88
l: tya
  and MB
  bne lefthit
  lda #$FE
  jsr MSTRIP
  bcc turns
lefthit: ldy #$22
  lda MFX
  cmp #15
  bcc r
  ldy #$11
r: tya
  and MB
  bne goes
  lda #17
  jsr MSTRIP
  bcs goes
turns: jsr MTURN
goes: lda #0
  ldy #1
  jsr MSPEED
touch: jsr MREACH
  bcc out
  jsr MTOUCH
  lda MFATE
  beq out
  jmp MSKULL
out: rts
END-CODE
CODE MOBS_ONE \ the creature in slot X. A = 0: done
  jsr one
  lda #0
  rts
one: lda OTYPE,x
  cmp #MT_CAVEMAN
  bne n1
  jmp MCAVEMAN
n1: cmp #MT_SIGHT
  bne n2
  jmp MSIGHT
n2: cmp #MT_BONES
  bne n3
  jmp MBONES
n3: jmp MSKELETON
END-CODE
DECIMAL
