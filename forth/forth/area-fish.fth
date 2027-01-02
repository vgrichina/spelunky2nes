\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-fish.fth: `fish` and `jaws` in reference/area-jungle.js: piranha, dead fish, mega mouth. Bank 44, behind area-more.fth.
\ MSTAT of all: 0 swims about, 1 at him, 2 waits. 3: a piranha at a caveman or shopkeeper, the mega mouth turns
HEX
7F6D CONSTANT ADIRX    \ where the mega mouth swims, 8.8; there is only one in a level
7F6F CONSTANT ADIRY
7F71 CONSTANT ALOOKED  \ low byte of the time when a piranha looked last whether one of the mines' people swims
7F72 CONSTANT AFOOD    \ what it saw: not 0, one does
FC CONSTANT IT_BONE
CODE ACELL \ AKIND for offsets of -16 .. 16
  pha
  sec
  lda MXL
  sbc #16
  sta MXL
  bcs x1
  dec MXH
x1: sec
  lda MYL
  sbc #16
  sta MYL
  bcs y1
  dec MYH
y1: tya
  clc
  adc #16
  tay
  pla
  clc
  adc #16
  jsr AKIND
  pha
  clc
  lda MXL
  adc #16
  sta MXL
  bcc x2
  inc MXH
x2: clc
  lda MYL
  adc #16
  sta MYL
  bcc y2
  inc MYH
y2: pla
  tay
  rts
END-CODE
CODE AWATERY \ carry set: water at A, Y
  jsr ACELL
  lda ALIQ,y
  lsr a
  rts
END-CODE
CODE AAIM \ aim at the target offset A, Y
  sta MT
  sty MT2
  .fast SWIM-AIM r3-areas-fish.fth lda MC0
  ora MC1
  cmp #1
  rts
END-CODE
CODE ATOWARDS
  .fast STEER-SWIMMER r3-areas-fish.fth rts
END-CODE
CODE AAHEAD \ A, Y = the next pixel that way, -1 .. 1
  lda OVYL,x
  asl a
  lda OVYH,x
  adc #0
  tay
  lda OVXL,x
  asl a
  lda OVXH,x
  adc #0
  rts
END-CODE
CODE ASWIMTO \ one pixel along AAIM's way, if there is water; carry set: it did
  jsr ATOWARDS
  lda OVXH,x
  asl a
  lda #1
  bcc f
  lda #0
f: sta OFACE,x
  jsr AAHEAD
  jsr AWATERY
  bcc no
  jsr AMOVE
  jsr AHALT
  sec
  rts
no: jsr AHALT
  clc
  rts
END-CODE
CODE AWAITS \ stops for 20 + roll(21)
  lda #21
  jsr MROLLN
  clc
  adc #20
  sta MTIME,x
  lda #2
  sta MSTAT,x
  rts
END-CODE
CODE ASWIMSON \ one pixel to the side it looks to, or it turns
  lda #10
  ldy OFACE,x
  bne r
  lda #$FE
r: ldy #0
  pha
  jsr AWATERY
  pla
  bcc turn
  ldy #0
  jsr ASOLID
  bcs turn
  lda #1
  jsr AFORWARD
  jsr AMOVE
  jmp AHALT
turn: jmp AFLIP
END-CODE
CODE ATHEM \ MXL .. MYH from slot Y, and is its middle in water? Carry set: yes. A, Y lost
  lda OXL,y
  sta MXL
  lda OXH,y
  sta MXH
  lda OYL,y
  sta MYL
  lda OYH,y
  sta MYH
  lda #8
  jmp ASWIMS
END-CODE
CODE ASQUARE \ MR0, MR1, MI + (A + 256 * Y) squared; Y at most 3
  sta $5205
  sta $5206
  pha
  clc
  lda $5205
  adc MR0
  sta MR0
  lda $5206
  adc MR1
  sta MR1
  lda squares,y
  adc MI
  sta MI
  pla
  sta $5205
  tya
  asl a
  sta $5206
  clc
  lda $5205
  adc MR1
  sta MR1
  lda $5206
  adc MI
  sta MI
  rts
squares: .byte 0 1 4 9
END-CODE
CODE FISH_QUARRY
  .fast FIND-QUARRY r3-areas-fish.fth rts
END-CODE
CODE AQUARRY \ MQX is the selected swimmer
  jsr FISH_QUARRY
  lda MROW
  lsr a
  rts
END-CODE
CODE AEATEN \ A step at its quarry MQX: AAIM to four pixels beside its place
  ldy MQX
  sec
  lda OXL,y
  sbc MXL
  sta MDXL
  lda OXH,y
  sbc MXH
  sta MDXH
  sec
  lda OYL,y
  sbc MYL
  sta MDYL
  lda OYH,y
  sbc MYH
  sta MDYH
                       \ p + 4 - ours
  clc
  lda MDXL
  adc #4
  sta MDXL
  bcc x1
  inc MDXH
x1: clc
  lda MDYL
  adc #4
  sta MDYL
  bcc y1
  inc MDYH
y1: lda #0
  tay
  jmp AAIM
END-CODE
CODE FISH_SEES \ AHERO, not 0: he swims nearer than 90. AAIM looks at him
  lda #0
  sta AHERO            \ not 0: he swims nearer than 90
  lda ASWIM
  beq noprey
  jsr ADX
  jsr ADY
  lda OTYPE,x
  cmp #AT_PIRANHA
  beq m4
  lda #0
  beq m
m4: lda #4
m: tay
  jsr AAIM
  bcs noprey
  lda MAX
  cmp #90
  bcs noprey
  lda MAY
  cmp #90
  bcs noprey
  jsr MSQUARE
  cmp #$1F
  bcc prey
  bne noprey
  lda MT
  cmp #$A4
  bcs noprey
prey: inc AHERO
noprey: rts
END-CODE
CODE FISH_HUNGRY \ carry set: MQX = its quarry, and that one swims
  jsr AQUARRY
  bcc no
  ldy MQX
  jsr ATHEM
  php                  \ our own place again
  jsr APLACE
  plp
no: rts
END-CODE
CODE PREY_CHASED \ a pixel to its quarry; carry set: it did
  jsr AEATEN
  lda MQX              \ AMOVE keeps the rest of a long way there
  pha
  jsr ASWIMTO
  pla
  sta MQX
  rts
END-CODE
CODE PREY_NEAR \ carry set: nearer than 4 from its new place
  jsr AEATEN
  bcs no
  lda MAX
  cmp #4
  bcs no
  lda MAY
  cmp #4
  bcs no
  jsr MSQUARE
  lda MT
  cmp #16
  bcs no
  sec
  rts
no: clc
  rts
END-CODE
CODE PREY_STOPS
  ldy MQX
  lda #2
  sta MSTAT,y
  rts
END-CODE
CODE PREY_BITTEN \ a caveman dies here and now; the shopkeeper's own code sees that he is dead
  ldy MQX
  lda OHP,y
  sec
  sbc #1
  sta OHP,y
  beq dead
  bpl alive
dead: lda OTYPE,y
  cmp #MT_CAVEMAN
  bne alive
  lda #99
  sta MSTAT,y
alive: rts
END-CODE
CODE FISH_DRIES \ on the dry only a bone is left
  .fast DRY-FISH areas-events.fth rts
END-CODE
FAST-WORDS fish.fth
CODE AFISH \ piranha or dead fish
  .fast PIRANHA-TURN r3-areas-fish.fth lda #0
  rts
END-CODE

\ --- the mega mouth. Its body is too wide for the 16 cells of the others: it asks the map itself ---
CODE ARECT \ the jaws use the whole box while swimming
  sta MT
  sty MT2
  .fast JAWS-RECTANGLE r3-areas-rect.fth lda MD
  lsr a
  rts
END-CODE
CODE AFREE \ carry clear: water at A, Y (-16 .. 32), and nothing solid
  sta MSGX
  sty MSGY
  jsr AWATERY
  bcc solid
  lda #1
  sta MAX
  sta MAY
  lda MSGX
  ldy MSGY
  jmp ARECT
solid: sec
  rts
END-CODE
CODE AROOM \ carry clear: 33 x 33 pixels free beside its mouth. A = -32 or 16
  ldy #33
  sty MAX
  sty MAY
  ldy #0
  jmp ARECT
END-CODE
CODE AJAWBOX \ A = left offset, MAX = width, Y stays. AR2 low bits: right, expanded.
  sty MT
  ldy AREC
  lda AR2,y
  and #3
  tay
  lda widths,y
  sta MAX
  lda starts,y
  ldy MT
  rts
widths: .byte 48 48 64 64
starts: .byte 0 $D0 0 $D0
END-CODE
CODE ASWAM
  .fast MOVE-JAWS r3-areas-fish.fth rts
END-CODE
CODE JAWS_BACK \ straight on, to the side it looked to
  .fast JAWS-STRAIGHT areas-events.fth rts
END-CODE
FAST-WORDS jaws.fth
FAST-WORDS rare-areas-fish.fth
CODE JAWS_LEFT
  .fast TURN-JAWS-LEFT r3-areas-fish.fth rts
END-CODE
CODE JAWS_RIGHT
  .fast TURN-JAWS-RIGHT r3-areas-fish.fth rts
END-CODE
CODE JAWS_NOSE
  ldy #1
  sty MAX
  sty MAY
  lda #$FE
  ldy #16
  jmp ARECT
END-CODE
CODE JAWS_SINKS
  .fast JAWS-DROP r3-areas-fish.fth rts
END-CODE
CODE JAWS_AIMS
  .fast AIM-JAWS r3-areas-fish.fth rts
END-CODE
CODE JAWS_CHASES
  .fast CHASE-JAWS r3-areas-fish.fth rts
END-CODE
CODE JAWS_SHAPES
  .fast JAWS-SHAPES areas-fish.fth rts
END-CODE
CODE JAWS_TURNED \ the turn is over
  .fast JAWS-TURNED areas-fish.fth rts
END-CODE
CODE JAWS_CRATES
  .fast JAWS-CRATES areas-drops.fth rts
END-CODE
CODE AJAWS \ mega mouth
  .fast JAWS r3-areas-fish.fth lda #0
  rts
END-CODE
CODE ASWIMMERS \ the creature in slot X. A = 0: done
  lda OTYPE,x
  cmp #AT_JAWS
  beq big
  jmp AFISH
big: jmp AJAWS
END-CODE
DECIMAL
