\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-big.fth: bank 16, more creatures: caveman and what he sees, false bones, skeleton. As reference/creatures.js.
\ The first part of mobs.fth comes before it. The loop in bank 15 loads MXL .. MYH and leaves the slot in X, MFATE tells it
\ what becomes of the creature. Up to the line with === this file is also in the banks 17 and 23.
HEX
33 CONSTANT MOLD       \ 2 bytes
35 CONSTANT MOWN
MAX CONSTANT SKULL_DX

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
  .fast SKULL-ROLLS mobs-big.fth stx MOWN
  lda #MT_SKULL
  jsr MALLOC
  bcc full
  .fast SKULL-PLACEMENT mobs-big.fth full: ldx MOWN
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
  .fast LANDS mobs-motion.fth rts
END-CODE
CODE MTURN
  .fast TURN-AT-WALL mobs-motion.fth rts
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
  .fast SLOW-BODY r3-keeper-motion.fth rts
END-CODE
CODE MTHIRD \ vx * 0.3, as hero.js mul()
  .fast DAMPEN-THIRD r3-keeper-motion.fth rts
END-CODE
CODE MBOUNCE \ thrown: off the ceiling with 0.8 of the speed, off walls with 0.5; on the floor 0.5, and 0.3 sideways
  .fast BODY-BOUNCES r3-keeper-motion.fth rts
END-CODE
CODE MREACH \ of a small one: MDIST; carry set if the hero is near enough for a touch, up to 32 to a side
  jsr MDIST
  lda MDXL
  clc
  adc #32
  tay
  lda MDXH
  adc #0
  bne far
  cpy #64
  bcs far
  sec
  rts
far: clc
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
  .fast STUN-PASSES stunrest.fth rts   \ the rule: forth/stitch/stunrest.fth
END-CODE
\ === bank 16 only ===
\ --- caveman ---
CODE MPAUSE \ stands for 20 + roll(31)
  .fast CAVEMAN-PAUSE mobs-motion.fth rts
END-CODE
CODE MLOOKOUT \ his look flies 10 a step, a thing of its own without a picture
  .fast SEND-SIGHT r3-keeper-caveman.fth rts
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
  jsr MLESS
  beq dies
  bpl far
dies: inc MSTAT,x     \ 99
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
7DFC CONSTANT MNOISE   \ OLDNOISE of game-base.fth
CODE MCAVEMAN \ the rule: forth/stitch/caveman.fth
  .fast CAVEMAN caveman.fth rts
END-CODE

\ --- what he sees ---
CODE MNEARBY \ MC0, MC1 = x and MR0, MR1 = y of a caveman: carry set if 100 or more between him and the hero
  .fast CAVEMAN-DISTANCE r3-keeper-caveman.fth lda MD
  lsr a
  rts
END-CODE
CODE MALERT \ all cavemen within 100 of the hero attack, also those that sleep or are not made yet
  .fast ALERT-CAVEMEN r3-keeper-caveman.fth rts
cell_pixels: ldy #0
  sty MT2
  .rep 4
  asl a
  rol MT2
  .end
  ldy MT2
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
  .fast SIGHT-STEP r3-keeper-caveman.fth rts
seen:
  jsr MALERT
  inc MFATE
  pla
  pla
  lda #$B2
  rts
gone: inc MFATE
  rts
END-CODE

\ --- bones and skeleton. Their rules: forth/stitch/skeleton.fth ---
CODE MBONES
  .fast BONES skeleton.fth rts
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
CODE MRATTLES \ it meets the hero: stomped or struck, it falls apart. compiler/area-mobs-cut.js has another one
  jsr MTOUCH
  lda MFATE
  beq out
  jmp MSKULL
out: rts
END-CODE
CODE MSKELETON
  .fast SKELETON skeleton.fth rts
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
