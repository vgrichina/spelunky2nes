\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-giant.fth: bank 17: giant spider and its web ball, damsel, ghost, and whoever the hero carries. As reference/creatures.js.
\ Before it come the first parts of mobs.fth and mobs-big.fth, and mobs-drop.fth.
\ The giant spider's box begins 16 below its origin. MYL is 16 more than its y while it steps, then the 4x4 cells reach all round it.
HEX
2C CONSTANT MJUMP      \ giant spider: least speed of its jump. Same place as MAX
31 CONSTANT MGO        \ pixels to go when it was hit hard; how it hurts

\ --- giant spider ---
CODE MLOWER \ MYL 16 further down
  clc
  lda MYL
  adc #16
  sta MYL
  bcc out
  inc MYH
out: rts
END-CODE
CODE MRAISE \ its place from MYL
  .fast SPIDER-ORIGIN mobs-position.fth rts
END-CODE
CODE MGMOVE \ MMOVE; the cells reach 3 pixels to the right of it, so if it was hit and is faster: in pieces
  .fast SPIDER-MOVES r3-keeper-spider.fth rts
END-CODE
CODE MFASTFALL \ carry set and N clear when vy is greater than 2
  lda OVYL,x
  cmp #1
  lda OVYH,x
  bmi up
  sbc #2
  rts
up: clc
  rts
END-CODE
CODE MBLOODY \ X = the damsel or a giant spider that has met spikes: they get red, unless he has no blood. X stays, carry set. Patched by compiler/area-beasts.js
  sec
  rts
  .rep 5
  .byte 0
  .end
END-CODE
CODE MGMIDDLE \ carry set: solid at (x+16, y+24), or deadly 8 lower and faster than 2
  .fast SPIDER-MIDDLE r3-keeper-spider.fth lda MD
  lsr a
  rts
END-CODE

CODE MGCONTACT
  rts
  .rep 6
  .byte 0
  .end
END-CODE
CODE MGIANT_NEAR
  sta MBOX
  jsr MOVERLAP
  bcc out
  lda MDXL
  cmp #33
  bcs out
  sec
  rts
out: clc
  rts
END-CODE
CODE MGIANT_MEETS
  lda OTYPE,x
  cmp #MT_GIANT
  bne hangs
  jsr MLOWER
  lda #0
  beq box
hangs: lda #$30
box: sta MBOX
  jsr MDIST
  lda MBOX
  jmp MGIANT_NEAR
END-CODE
CODE MGTOUCH
  tya
  .rep 4
  asl a
  .end
  jsr MGIANT_NEAR
  bcc out
  jmp MGCONTACT
out: rts
END-CODE
CODE GIANT_LOOKS \ towards the hero. Needs MDIST
  ldy #1
  lda MDXH             \ left of x + 16?
  bmi left
  bne right
  lda MDXL
  cmp #16
  bcs right
left: dey
right: tya
  sta OFACE,x
  rts
END-CODE
CODE MGHOP \ towards the hero, up A + roll(4)
  sta MJUMP
  .fast HOP-ROLL rare-mobs-giant.fth rts
END-CODE
CODE MSPITS \ until the next web: 100 + roll(901)
  .fast SPIT-DELAY mobs-giant.fth rts
END-CODE
CODE MWEBROLLS \ its first values: -MSGY:MSGX, MGO and MJUMP
  .fast WEB-LAUNCH rare-mobs-giant.fth rts
END-CODE
CODE MPLACE_ORDER \ mark the new slot and append it, carry set
  lda #$0B
  sta OFL,x
  txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
  sec
  rts
END-CODE
CODE MWEBMADE \ carry set: X = a slot for it, in the order
  lda #MT_WEBBALL
  jsr MALLOC
  bcc full
  .fast WEB-FIELDS rare-mobs-giant.fth jmp MPLACE_ORDER
full: rts
END-CODE
CODE MWEBOUT \ a web ball flies from its middle
  stx MOWN
  jsr MWEBROLLS
  jsr MWEBMADE
  bcc full
  .fast WEB-ORIGIN rare-mobs-giant.fth full: ldx MOWN
  rts
END-CODE
CODE MSTOPS
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  rts
END-CODE
CODE GIANT_DIES
  ldy #8               \ on into the next word; its header changes A, not Y
END-CODE
CODE GDIES_AT \ Y = how low its middle is
  sty MAY
  lda #16
  sta MAX
  jmp MGIANTDIES
END-CODE
CODE GIANT_SEES \ carry set: less than 120 between it and the hero. Needs MDIST
  ldy #0
  jsr MGAPS
  ldy #120             \ on into the next word; its header changes A, not Y and carry
END-CODE
CODE GNEAR_IN \ after MGAPS, with its carry: carry set if the gap is less than Y
  tya
  bcc near
  clc
  rts
near: jmp MWITHIN
END-CODE
CODE GIANT_RESTS \ 5 + roll(16) steps
  jsr MROLL
  lsr a
  lsr a
  lsr a
  lsr a
  clc
  adc #5
  sta MTIME,x
  rts
END-CODE
CODE MGIANTSTEP
  .fast GIANT giant.fth rts
END-CODE
CODE GHANG_DIES
  ldy #24
  jmp GDIES_AT
END-CODE
CODE GHANG_NEAR \ carry set: the hero is nearer than 90
  ldy #3
  jsr MGAPS
  ldy #90
  jmp GNEAR_IN
END-CODE
CODE GHANG_BORN \ the same slot becomes a giant spider, made in this step
  .fast SPIDER-HATCHES rare-mobs-giant.fth rts
END-CODE
CODE MGIANTHANGS
  .fast GIANT-HANGS gianthang.fth rts   \ the rule: forth/stitch/gianthang.fth
END-CODE

\ --- web ball ---
CODE WEB_LANDS
  .fast WEB-SETTLES r3-keeper-web.fth rts
END-CODE
CODE MWEBFLIES
  .fast WEB-FLIES web.fth rts   \ the rule: forth/stitch/web.fth
END-CODE

\ --- damsel: her origin is her middle ---
7F8E CONSTANT KILLS     \ per-kind tally, as in game-base.fth
7DFC CONSTANT OLDNOISE
CODE MINWEB \ carry set: a web touches the box (x-4, y-6, 8, 14)
  .fast WEB-CONTACT r3-keeper-web.fth lda MD
  lsr a
  rts
END-CODE
67FD CONSTANT MEXIT2     \ as EXIT2_C of game-beasts.fth: column and row of the second way out, + 2: 2 = the open door of the black market
CODE MATEXIT2 \ carry set: she is in the cell of the black market's open door. X stays
  .fast LADY-AT-BLACK-MARKET r3-keeper-damsel.fth lda MD
  lsr a
  rts
END-CODE
CODE MATEXIT \ carry set: she is at the exit, from 8 before its middle to 7 after it: oDamsel.gml, collision_point
  .fast LADY-AT-EXIT r3-keeper-damsel.fth lda MD
  lsr a
  rts
END-CODE
CODE MLADY_SPEAR \ the game linker installs the area call
  clc
  rts
  .rep 5
  .byte 0
  .end
END-CODE
CODE MBECOMES \ Y = its state, A = for how many steps
  sta MTIME,x
  tya
  sta MSTAT,x
  rts
END-CODE
CODE LADY_SPIKES \ carry set: spikes 6 below her middle
  jsr MCORNER
  ldy #43
  lda MYL
  and #15
  cmp #10
  bcc r
  ldy #85
r: lda (MP),y
  tay
  lda MLETHAL,y
  cmp #1
  rts
END-CODE
CODE LADY_TALLY \ a dead damsel more
  inc KILLS+6
  bne out
  dec KILLS+6
out: rts
END-CODE
CODE LADY_DOOR \ into the middle of the cell that she is in
  .fast LADY-CELL-CENTRE mobs-giant.fth rts
END-CODE
CODE LADY_EXIT
  .fast LADY-EXIT-CENTRE mobs-giant.fth rts
END-CODE
CODE MDAMSEL
  .fast DAMSEL damsel.fth rts
END-CODE

\ --- ghost ---
CODE GHOST_GEM_WAY
  jmp (MGEMWAY)
END-CODE
CODE MGREEDY \ scan live gem slots in descending order
  stx MOWN
  ldx #63
loop:
  .fast GHOST-GEM r3-mobs-ghost.fth jmp next
next: dex
  bpl loop
  ldx MOWN
  lda MGEMWAY+1
  beq done
  jmp GHOST_GEM_WAY
done: rts
END-CODE
7FD4 CONSTANT MG_BLINK  \ BLINK in game-base.fth: bit 7 hides a hero the ghost killed
CODE MGHOST_HIT \ the ghost has touched the hero
  .fast GHOST-STRIKE r3-mobs-ghost.fth rts
END-CODE
CODE GHOST_FLIES \ a step of speed 1 towards the hero, in one of the directions of MUXL ..
  .fast GHOST-FLIGHT r3-keeper-ghost.fth rts
divide: ldy #8         \ eight bits go into MT, nothing of the old ones stays
bit: asl MR0
  rol MR1
  sec
  lda MR0
  sbc MC0
  sta MT2
  lda MR1
  sbc MC1
  bcc less
  sta MR1
  lda MT2
  sta MR0
less: rol MT
  dey
  bne bit
  ldy MT
  lda MOCT,y
  tay
  rts
vector: lda MGO          \ the fields of y are those of x + $80: X + $80 = the other axis
  beq flat
  txa
  ora #$80             \ steep: the larger part goes to y
  tax
flat: lda MUXL,y
  sta OVXL,x
  lda MUXH,y
  sta OVXH,x
  txa
  eor #$80
  tax
  lda MUYL,y
  sta OVXL,x
  lda MUYH,y
  sta OVXH,x
  txa
  and #$7F
  tax
  bit MSGX
  bpl sy
  jsr back
sy: txa
  ora #$80
  tax
  bit MSGY
  bpl vector_done
  jsr back
vector_done: rts
advance: ldy #1
  jsr moves
  sta MYH
  lda MT
  sta MYL
  txa
  and #$7F
  tax
  ldy #0
  jsr moves
  sta MXH
  lda MT
  sta MXL
  rts
back: sec              \ the other way
  lda #0
  sbc OVXL,x
  sta OVXL,x
  lda #0
  sbc OVXH,x
  sta OVXH,x
  rts
moves: lda #0          \ Y = 0: across, 1: down. Its new place in MT and A
  sta MT2
  lda OVXH,x
  bpl ahead
  dec MT2
ahead: clc
  lda MRESTX,y
  adc OVXL,x
  sta MRESTX,y
  lda OXL,x
  adc OVXH,x
  sta OXL,x
  sta MT
  lda OXH,x
  adc MT2
  sta OXH,x
  rts
END-CODE
CODE MGHOST_MEETS \ carry set: it touches him
  jsr MDIST
  lda #$40
  sta MBOX
  jmp MOVERLAP
END-CODE
CODE GHOST_CATCHES
  jmp MGCONTACT
END-CODE
CODE MGHOST
  .fast GHOST ghost.fth rts
END-CODE

\ --- carried ---
H_VX CONSTANT HE_VXL  H_VX 1 + CONSTANT HE_VXH  H_FACE 1 + CONSTANT HE_FACES
CODE HELD_X \ runs on into HELD_PUT
  ldy #0
END-CODE
CODE HELD_PUT \ MD = pixels from the hero, -128 .. 127; Y = 0: across, 2: down with X + $80
  clc
  lda MD
  adc H_X,y
  sta OXL,x
  lda MD
  and #$80             \ the carry stays
  beq p
  lda #$FF
p: adc H_X+1,y
  sta OXH,x
  rts
END-CODE
CODE HELD_Y
  txa
  ora #$80             \ OYL = OXL + $80
  tax
  ldy #2
  jsr HELD_PUT
  txa
  and #$7F
  tax
  rts
END-CODE
CODE MCARRIED \ caveman, shopkeeper or damsel in the hero's hands. They come to: then he lets go
  .fast IS-CARRIED held.fth rts   \ the rule: forth/stitch/held.fth
END-CODE
CODE MOBS_MAKE \ for the items' code: A = type, MP0 .. MP3 = place: X = slot of the new creature, FF if there is none
  sta MJ
  ldy #3
r: lda MRANDOM,y
  sta MRX,y
  dey
  bpl r
  .fast SPAWN-CREATURE r3-keeper-spawn.fth rts
rng_out: ldy #3
w: lda MRX,y
  sta MRANDOM,y
  dey
  bpl w
  rts
END-CODE
CODE MOBS_ONE \ the creature in slot X. A = 0: done
  jsr one
  lda #0
  rts
one:
  .fast GIANT-BANK-STEP r3-keeper-spawn.fth rts
END-CODE
DECIMAL
