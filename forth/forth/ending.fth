\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ ending.fth: Olmec's exit (rEnd: oEnd, oPDummy, oBigTreasure, oLavaSpray, oBurn), the volcano (rEnd2), the desert with what the game was worth (rEnd3),
\ until he goes on; the credits (credits.fth) come next. 30 steps a second. The rules are createEnding in reference/front.js,
\ player/test/ending.js compares. A bank of its own, 86, compiled after the game: forth/title.sh. forth/tools/ending-pack.js makes the pictures.
\ ENDING-MAIN, door at DFFD. The caller has called CURTAIN. START_BANK is mapped again at the end.
\ The level's time, kills and damsels are added to the game's, MONEY has 50000 more: 3 SCORES comes next
HEX
HIDE
\ --- the interrupt ---
CODE EN_STRIPOUT \ runs at EN_STRIPS: A strips
  sta EN_STRIPN
  lda #2
  sta $5104
  ldy #0
s: lda EN_BUF,y
  sta $2006
  lda EN_BUF+1,y
  sta $2006
  sta EN_STRIPS+$2B
  lda EN_BUF+2,y
  sta EN_STRIPS+$2C
  ldx #0
l: lda EN_BUF+3,y
  sta $2007
  lda EN_BUF+13,y
  sta $5C00,x          \ this place is written above
  iny
  inx
  cpx #10
  bne l
  tya
  clc
  adc #13
  tay
  dec EN_STRIPN
  bne s
  lda #1
  sta $5104
  rts
END-CODE
CODE EN_COLOUT \ runs at EN_COLS: EN_COL into column EN_COLAT
  ldy EN_COLAT
  lda #$A4
  sta $2000
  lda #$20
  sta $2006
  sty $2006
  ldx #0
  stx EN_COLGO
l: lda EN_COL,x
  sta $2007
  inx
  cpx #30
  bne l
  lda #2
  sta $5104
END-CODE
CODE EN_COLREST
  lda #1
  sta $5104
  rts
END-CODE
CODE EN_COPIES
  ldy #$24
c: lda EN_COLOUT,y
  sta EN_COLS,y
  dey
  bpl c
  stx TL_X             \ 30 times lda EN_COL+30+n, sta 5C00+32*n,y
  ldx #0
  stx EN_T
  lda #$5C
  sta EN_T+1
  ldy #$7E             \ its low byte
m: lda #$AD
  jsr byte
  tya
  jsr byte
  lda #>EN_COL
  jsr byte
  lda #$99
  jsr byte
  lda EN_T
  jsr byte
  clc
  adc #32
  sta EN_T
  lda EN_T+1
  jsr byte
  adc #0
  sta EN_T+1
  iny
  cpx #180
  bne m
  ldy #5
r: lda EN_COLREST,y
  sta EN_COLS+$25+180,y
  dey
  bpl r
  ldx TL_X
  ldy #$7F
h: lda EN_STRIPOUT,y
  sta EN_STRIPS,y
  dey
  bpl h
  jmp EN_HOOKCOPY
byte: sta EN_COLS+$25,x
  inx
  rts
END-CODE

\ --- small ones. In a step X is free: TL_X keeps the place on the stack ---
CODE EN_CRY \ A = effect
  stx EN_KX
  ldx TL_X
  dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  jsr EFFECT
  ldx EN_KX
  rts
END-CODE
CODE EN_MOVE \ X = a thing: one step
  ldy #0
  clc
  lda EN_O+6,x
  adc EN_O,x
  sta EN_O,x
  lda EN_O+7,x
  bpl p
  dey
p: adc EN_O+1,x
  sta EN_O+1,x
  tya
  adc EN_O+2,x
  sta EN_O+2,x
  ldy #0
  clc
  lda EN_O+8,x
  adc EN_O+3,x
  sta EN_O+3,x
  lda EN_O+9,x
  bpl q
  dey
q: adc EN_O+4,x
  sta EN_O+4,x
  tya
  adc EN_O+5,x
  sta EN_O+5,x
  rts
END-CODE
CODE EN_ROUND \ X = a thing, or 3 more for its y -> EN_RL, EN_RH and A, whole pixels
  lda EN_O,x
  asl a
  lda EN_O+1,x
  adc #0
  sta EN_RL
  lda EN_O+2,x
  adc #0
  sta EN_RH
  lda EN_RL
  rts
END-CODE
CODE EN_FALLS \ A = how much faster, Y = from how many pixels a step on no more
  sty EN_N
  ldy EN_O+9,x
  bmi add
  cpy EN_N
  bcs no
add: clc
  adc EN_O+8,x
  sta EN_O+8,x
  bcc no
  inc EN_O+9,x
no: rts
END-CODE
CODE EN_POOF \ A right of the thing X, Y below it; EN_T+4: 1 it flies to the right
  sta EN_T
  sty EN_T+1
  ldy #0
  cmp #$80
  bcc p
  dey
p: sty EN_T+2
  stx EN_KX
  ldy #5
l: lda EN_PAGE,y
  beq free
  dey
  bpl l
  rts
free: lda #1
  sta EN_PAGE,y
  lda places,y
  tay
  lda EN_O,x
  sta EN_O,y
  lda EN_O+3,x
  sta EN_O+3,y
  clc
  lda EN_O+1,x
  adc EN_T
  sta EN_O+1,y
  lda EN_O+2,x
  adc EN_T+2
  sta EN_O+2,y
  clc
  lda EN_O+4,x
  adc EN_T+1
  sta EN_O+4,y
  lda EN_O+5,x
  adc #0
  sta EN_O+5,y
  lda #0
  sta EN_O+8,y
  sta EN_O+9,y
  ldx #$66             \ 0.4
  lda EN_T+4
  bne right
  ldx #$9A
  lda #$FF
  bne set
right: lda #0
set: sta EN_O+7,y
  txa
  sta EN_O+6,y
  ldx EN_KX
  rts
places: .byte $8C $96 $A0 $AA $B4 $BE
END-CODE
CODE EN_POOFSTEP \ 15 steps each
  ldy #5
l: lda EN_PAGE,y
  beq next
  clc
  adc #1
  cmp #16
  bcc on
  lda #0
on: sta EN_PAGE,y
  sty EN_KX
  ldx places,y
  jsr EN_MOVE
  ldy EN_KX
next: dey
  bpl l
  rts
places: .byte $8C $96 $A0 $AA $B4 $BE
END-CODE
CODE EN_NEGHALF \ X = a thing: what x changes by turns round and halves
  lda EN_O+7,x
  cmp #$80
  ror a
  tay
  lda EN_O+6,x
  ror a
  eor #$FF
  clc
  adc #1
  sta EN_O+6,x
  tya
  eor #$FF
  adc #0
  sta EN_O+7,x
  rts
END-CODE
CODE EN_THIRD \ and 0.3 of that; less than 0.1 is nothing
  lda EN_O+6,x
  sta EN_T
  lda EN_O+7,x
  sta EN_T+1
  bpl plus
  sec
  lda #0
  sbc EN_T
  sta EN_T
  lda #0
  sbc EN_T+1
  sta EN_T+1
plus: ldy #0
  lda EN_T+1
  bne more
  lda EN_T
  cmp #26
  bcs more
  tya
  sta EN_O+6,x
  sta EN_O+7,x
  rts
more: lda EN_T         \ 3 * that + 5, or + 4 for the way to the left
  asl a
  sta EN_T+2
  lda EN_T+1
  rol a
  sta EN_T+3
  ldy #5
  lda EN_O+7,x
  bpl put
  dey
put: tya
  ldy #0
  clc
  adc EN_T
  sta EN_T
  bcc c
  inc EN_T+1
c: clc
  lda EN_T
  adc EN_T+2
  sta EN_T
  lda EN_T+1
  adc EN_T+3
  sta EN_T+1
l: sec                 \ / 10
  lda EN_T
  sbc #10
  sta EN_T
  lda EN_T+1
  sbc #0
  bcc done
  sta EN_T+1
  iny
  bne l
done: lda EN_O+7,x
  bmi left
  tya
  sta EN_O+6,x
  lda #0
  sta EN_O+7,x
  rts
left: tya
  eor #$FF
  clc
  adc #1
  sta EN_O+6,x
  lda #$FF
  sta EN_O+7,x
  rts
END-CODE
CODE EN_UP \ the thing X, A pixels up
  sta EN_N
  sec
  lda EN_O+4,x
  sbc EN_N
  sta EN_O+4,x
  bcs c
  dec EN_O+5,x
c: rts
END-CODE
CODE EN_GOLDSTEP \ oBigTreasure: nothing is in its way but what it falls on
  ldx #GOLD
  jsr EN_MOVE
  lda EN_GRAVITY
  ldy #6
  jsr EN_FALLS
  ldx #GOLD+3
  jsr EN_ROUND
  ldx #GOLD
  clc                  \ EN_T = how deep it is in the floor
  adc #32
  sta EN_T
  lda EN_RH
  adc #0
  sta EN_T+1
  sec
  lda EN_T
  sbc EN_FLOOR
  sta EN_T
  lda EN_T+1
  sbc EN_FLOOR+1
  bmi apart
  bne apart            \ the platform is 16 high: in the end it leaves the treasure below
  lda EN_T
  sta EN_T+5
  cmp #16
  beq edge
  bcc touches
apart: rts
touches: tay
  beq land
  jsr EN_NEGHALF
land: lda EN_O+9,x
  bmi stops
  cmp #5
  bcc soft
  bne hard
  lda EN_O+8,x
  beq soft
hard: lda #0
  sta EN_T+4
  lda #12
  ldy #30
  jsr EN_POOF
  lda #1
  sta EN_T+4
  lda #20
  ldy #30
  jsr EN_POOF
  lda #33              \ thump
  jsr EN_CRY
soft: lda EN_O+9,x
  beq stops
  cmp #2
  bcs up
  lda EN_O+8,x
  beq stops
up: lsr EN_O+9,x       \ half of it back
  ror EN_O+8,x
  sec
  lda #0
  sbc EN_O+8,x
  sta EN_O+8,x
  lda #0
  sbc EN_O+9,x
  sta EN_O+9,x
  jmp slower
stops: lda #0
  sta EN_O+8,x
  sta EN_O+9,x
slower: jsr EN_THIRD
edge: lda EN_T+5
  beq out
  lda EN_O+9,x
  beq lies
  cmp #$FF
  bne out
  lda EN_O+8,x
  beq out
lies: lda #0
  sta EN_O+8,x
  sta EN_O+9,x
  lda #1
  jmp EN_UP
out: rts
END-CODE
CODE EN_KEYS \ zero set: neither B nor START
  lda NEWDOWN
  and #$50
  rts
END-CODE

\ --- the temple ---
CODE EN_LAVASTEP \ oLavaSpray: it lifts the platform with him and the treasure
  ldx #SPRAY
  jsr EN_MOVE
  lda EN_ACC
  beq steady
  lda EN_O+SPRAY+9     \ faster up, to 6 pixels
  bpl more
  cmp #$FA
  bcc steady
  bne more
  lda EN_O+SPRAY+8
  beq steady
more: sec
  lda EN_O+SPRAY+8
  sbc #26
  sta EN_O+SPRAY+8
  bcs steady
  dec EN_O+SPRAY+9
steady: ldx #SPRAY+3
  jsr EN_ROUND
  clc                  \ its place, less one, in the platform?
  sbc EN_FLOOR
  tay
  lda EN_RH
  sbc EN_FLOOR+1
  bne apart
  cpy #16
  bcs apart
  lda EN_O+SPRAY+8
  sta EN_O+PLAT+8
  sta EN_O+MAN+8
  sta EN_O+GOLD+8
  lda EN_O+SPRAY+9
  sta EN_O+PLAT+9
  sta EN_O+MAN+9
  sta EN_O+GOLD+9
  lda #0
  sta EN_GRAVITY
apart: lda EN_LAVAEND
  bne picture
  lda EN_O+SPRAY+5     \ above -16
  bpl picture
  lda EN_O+SPRAY+4
  cmp #$F0
  bcs picture
  lda #0
  sta EN_O+SPRAY+8
  sta EN_O+SPRAY+9
  sta EN_ACC
  lda #40
  sta EN_ALARMS+5
  lda #1
  sta EN_LAVAEND
picture: ldy EN_LAVAIMAGE
  iny
  cpy #3
  bcc p
  ldy #0
p: sty EN_LAVAIMAGE
  lda SACTIVE          \ whenever it has ended
  ora SREQ
  bne out
  lda #41              \ flame
  jmp EN_CRY
out: rts
END-CODE
CODE EN_COLUMN \ A = column: into EN_COL
  sta EN_T
  and #31
  sta EN_COLAT
  jsr EN_DATA
  ldy EN_T
  lda EN_COLUMNS-EN_FIRST,y
  sta EN_T
  lda #0               \ * 60
  sta EN_T+1
  .rep 2
  asl EN_T
  rol EN_T+1
  .end
  lda EN_T
  sta EN_T+2
  lda EN_T+1
  sta EN_T+3
  .rep 4
  asl EN_T
  rol EN_T+1
  .end
  sec
  lda EN_T
  sbc EN_T+2
  sta PTR
  lda EN_T+1
  sbc EN_T+3
  sta PTR+1
  clc
  lda PTR
  adc #<EN_KINDS
  sta PTR
  lda PTR+1
  adc #>EN_KINDS
  sta PTR+1
  ldy #59
l: lda (PTR),y
  sta EN_COL,y
  dey
  bpl l
  jmp EN_BACK
END-CODE
CODE EN_TEMPLESTEP
  stx TL_X
  ldy #0
  jsr EN_DUE
  bcc a1
  lda #100
  sta EN_ALARMS+1
a1: ldy #1
  jsr EN_DUE
  bcc a2
  lda #6               \ the chest opens
  sta EN_OPEN
  lda #1
  sta EN_GOLDON
  ldy #9
g: lda start,y
  sta EN_O+GOLD,y
  dey
  bpl g
  lda #$9A
  sta EN_GRAVITY
  lda #26              \ click
  jsr EN_CRY
  lda #20
  sta EN_ALARMS+2
a2: ldy #2
  jsr EN_DUE
  bcc a3
  lda #3
  sta EN_STATE
a3: ldy #3
  jsr EN_DUE
  bcc a4
  lda #1
  sta EN_LAVAON
  sta EN_SHAKE
  lda #222
  sta EN_O+SPRAY+4
  lda #10
  sta EN_ALARMS+4
a4: ldy #4
  jsr EN_DUE
  bcc a5
  lda #1
  sta EN_ACC
a5: ldy #5
  jsr EN_DUE
  bcc man
  lda #1
  sta EN_NEXT
man: ldx #MAN          \ the platform lifts him, he runs in whole pixels
  jsr EN_MOVE
  lda EN_STATE
  cmp #2
  bne lava
  lda EN_POSE
  cmp #EN_RUN
  bne plat
  lda EN_O+MAN+2
  beq runs
  lda EN_O+MAN+1
  cmp #<456
  bcc runs
  lda #0
  sta EN_IMAGE
  lda #EN_STAND
  sta EN_POSE
  lda #20
  sta EN_ALARMS
  bne plat
runs: clc
  lda EN_O+MAN+1
  adc #2
  sta EN_O+MAN+1
  bcc plat
  inc EN_O+MAN+2
  bcs plat
lava: cmp #3
  bne burns
  lda #50
  sta EN_ALARMS+3
  inc EN_STATE
  bne plat
burns: lda #81
  jsr EN_ROLL
  pha
  lda EN_BURNN
  and #31
  tay
  pla
  sta EN_BURNS,y
  inc EN_BURNN
  bpl plat
  lda EN_BURNN         \ stays above 32
  and #$7F
  ora #$20
  sta EN_BURNN
plat: ldx #PLAT
  jsr EN_MOVE
  ldx #PLAT+3
  jsr EN_ROUND
  sta EN_FLOOR
  lda EN_RH
  sta EN_FLOOR+1
  lda EN_TIMER
  cmp #51
  bcs ready
  inc EN_TIMER
  lda EN_TIMER
  cmp #51
  bcc shake
ready: jsr EN_KEYS
  beq shake
  lda #2
  sta EN_NEXT
shake: lda EN_SHAKE
  beq view
  lda EN_ODD
  eor #1
  sta EN_ODD
  bne still
  lda #8
  jsr EN_ROLL
  clc
  adc #1
  bne set
still: lda #0
set: sta EN_VIEWY
view: lda EN_VIEW+1
  beq moves
  lda EN_VIEW
  cmp #<352
  beq gold
moves: inc EN_VIEW
  bne m
  inc EN_VIEW+1
m: lda EN_VIEW         \ a new column at the right, behind the black edge at the left
  and #7
  bne gold
  lda EN_VIEW+1
  sta EN_T
  lda EN_VIEW
  .rep 3
  lsr EN_T
  ror a
  .end
  clc
  adc #32
  cmp #76
  bcs gold
  jsr EN_COLUMN
  lda #1
  sta EN_COLGO
gold: lda EN_GOLDON
  beq fountain
  jsr EN_GOLDSTEP
fountain: lda EN_LAVAON
  beq others
  jsr EN_LAVASTEP
others: jsr EN_POOFSTEP
  lda EN_POSE
  cmp #EN_RUN
  bne out
  inc EN_IMAGE
  lda EN_IMAGE
  cmp #6
  bcc out
  lda #0
  sta EN_IMAGE
out: ldx TL_X
  rts
start: .byte 0 $10 2 0 $90 0 0 $FD 0 $FC
END-CODE

\ --- its picture. The platform and the fountain are lines of it, the things on them are drawn as far from their places as it is ---
CODE EN_JOB \ A = line, if it is on the screen
  cmp #30
  bcs no
  ldy EN_JOBN
  cpy #16
  bcs no
  sta EN_JOBS,y
  inc EN_JOBN
no: rts
END-CODE
CODE EN_LINEOF \ (EN_RL + 4) / 8, with sign
  clc
  lda EN_RL
  adc #4
  sta EN_T
  lda EN_RH
  adc #0
  .rep 3
  cmp #$80
  ror a
  ror EN_T
  .end
  lda EN_T
  rts
END-CODE
CODE EN_LINES \ after a step: where platform and fountain are now, and what of them must be written
  stx TL_X
  ldx #PLAT+3
  jsr EN_ROUND
  jsr EN_LINEOF
  sta EN_K
  .rep 3
  asl a
  .end
  sec
  sbc EN_RL
  sta EN_LIFT
  lda EN_LAVAON
  bne on
  ldx TL_X
  rts
on: ldx #SPRAY+3
  jsr EN_ROUND
  jsr EN_LINEOF
  sta EN_M
  lda EN_K
  cmp EN_R
  beq fountain
  sta EN_R
  jsr EN_JOB
  clc
  lda EN_R
  adc #1
  jsr EN_JOB
fountain: clc          \ it begins below the platform
  lda EN_R
  adc #2
  tay
  eor #$80
  sta EN_K
  lda EN_M
  eor #$80
  cmp EN_K
  bcc below
  ldy EN_M
below: tya
  cmp EN_S
  beq same
  sta EN_S
  jsr EN_JOB
  ldy EN_S
  iny
  tya
  jsr EN_JOB
  clc
  lda EN_S
  adc #2
  jsr EN_JOB
same: ldx TL_X
  rts
END-CODE
CODE EN_STRIPAT \ A = line, Y = column: the place of the strip at X
  sty EN_T
  sta EN_LINE
  .rep 3
  lsr a
  .end
  ora #$20
  sta EN_BUF,x
  ora #$7C
  and #$5F
  sta EN_BUF+2,x
  lda EN_LINE
  .rep 5
  asl a
  .end
  ora EN_T
  sta EN_BUF+1,x
  rts
END-CODE
CODE EN_STRIPCOPY \ Y bytes from PTR
  sty EN_N
  txa
  pha
  ldy #0
l: lda (PTR),y
  sta EN_BUF+3,x
  inx
  iny
  cpy EN_N
  bne l
  pla
  tax
  rts
END-CODE
CODE EN_TWENTY \ A * 20
  asl a
  asl a
  sta EN_N
  asl a
  asl a
  adc EN_N
  rts
END-CODE
CODE EN_CHESTSTRIP \ A = 0-5
  pha
  clc
  adc #EN_CHESTY
  ldy #EN_CHESTAT
  jsr EN_STRIPAT
  pla
  jsr EN_TWENTY
  clc
  adc #<EN_CHEST
  sta PTR
  lda #>EN_CHEST
  adc #0
  sta PTR+1
  ldy #20
  jmp EN_STRIPCOPY
END-CODE
CODE EN_LAVASTRIP \ A = line. Carry: nothing of the fountain or the platform is there
  ldy #22
  jsr EN_STRIPAT
  sec
  lda EN_LINE
  sbc EN_R
  cmp #2
  bcs notplat
  jsr EN_TWENTY
  clc
  adc #<EN_PLAT
  sta PTR
  lda #>EN_PLAT
  adc #0
  sta PTR+1
  ldy #20
  jsr EN_STRIPCOPY
  clc
  rts
notplat: sec
  lda EN_LINE
  sbc EN_S
  bmi none
  cmp #2
  bcc head
  lda EN_LAVAIMAGE
  asl a
  asl a
  asl a
  adc #2
  sta EN_N
  lda EN_LINE
  and #7
  adc EN_N
head: asl a            \ * 10
  sta PTR
  lda #0
  sta PTR+1
  lda PTR
  asl a
  rol PTR+1
  asl a
  rol PTR+1
  clc
  adc PTR
  sta PTR
  bcc c
  inc PTR+1
c: clc
  lda PTR
  adc #<EN_SPRAYLINES
  sta PTR
  lda PTR+1
  adc #>EN_SPRAYLINES
  sta PTR+1
  ldy #10
  jsr EN_STRIPCOPY
  txa
  pha
  ldy #10
  lda #EN_LAVA
l: sta EN_BUF+13,x
  inx
  dey
  bne l
  pla
  tax
  clc
  rts
none: sec
  rts
END-CODE
CODE EN_COMPOSE \ up to three strips for the next interrupt: the chest, lines that wait, then the fountain boils
  stx TL_X
  lda EN_STRIPN
  bne out
  sta EN_K             \ strips
  tax                  \ place in EN_BUF
  jsr EN_DATA
strip: lda EN_OPEN
  beq jobs
  dec EN_OPEN
  lda #5
  sec
  sbc EN_OPEN
  jsr EN_CHESTSTRIP
  jmp has
jobs: lda EN_JOBN
  beq boils
  lda EN_JOBS
  pha
  dec EN_JOBN
  ldy #0
s: lda EN_JOBS+1,y
  sta EN_JOBS,y
  iny
  cpy #15
  bne s
  pla
  jsr EN_LAVASTRIP
  bcc has
  bcs jobs
boils: lda EN_LAVAON
  beq end
  clc
  lda EN_S
  adc #2
  bpl in
  lda #0
in: sta EN_M           \ below its top
  cmp #30
  bcs end
  lda EN_TURN
t: clc
  adc #7               \ not one after the other: that would be seen
  cmp #30
  bcc m
  sbc #30
m: cmp EN_M
  bcc t
  sta EN_TURN
  jsr EN_LAVASTRIP
has: clc
  txa
  adc #23
  tax
  inc EN_K
  lda EN_K
  cmp #3
  bcc strip
end: jsr EN_BACK
  lda EN_K
  sta EN_STRIPN
out: ldx TL_X
  rts
END-CODE

\ --- the volcano: they fly out of it as shadows ---
CODE EN_FLY \ X = a thing: 0.1 slower to the left, 0.6 faster down
  jsr EN_MOVE
  lda EN_O+7,x
  bpl y
  clc
  lda EN_O+6,x
  adc #26
  sta EN_O+6,x
  bcc y
  inc EN_O+7,x
y: lda #$9A
  ldy #6
  jmp EN_FALLS
END-CODE
CODE EN_STARTFLY \ Y = the last place of a thing: x 240 of the original
  ldx #9
l: lda from,x
  sta EN_O,y
  dey
  dex
  bpl l
  rts
from: .byte 0 208 0 0 132 0 0 $FA 0 $F8
END-CODE
CODE EN_RANDOM \ A = 0-255: EN_ROLL of 256
  lda #1
  jsr EN_ROLL
  lda EN_SEED+1
  rts
END-CODE
CODE EN_NEWFLAME \ oVolcanoFlame
  ldy #9
  ldx #FLAMES+90
f: lda EN_FAGE,y
  beq free
  txa
  sec
  sbc #10
  tax
  dey
  bne f
free: lda #1
  sta EN_FAGE,y
  lda #0
  sta EN_O,x
  sta EN_O+2,x
  sta EN_O+3,x
  sta EN_O+5,x
  lda #49
  jsr EN_ROLL
  clc
  adc #192
  sta EN_O+1,x
  lda #9
  jsr EN_ROLL
  clc
  adc #144
  sta EN_O+4,x
  jsr EN_RANDOM        \ up to 4 pixels to a side
  sta EN_T
  jsr EN_RANDOM
  sta EN_T+1
  lda #0
  sta EN_T+2
  sec
  lda EN_T
  sbc EN_T+1
  bcs p
  dec EN_T+2
p: asl a
  rol EN_T+2
  asl a
  rol EN_T+2
  sta EN_O+6,x
  lda EN_T+2
  sta EN_O+7,x
  jsr EN_RANDOM        \ -1 to -3 up
  asl a
  sta EN_T
  lda #0
  rol a
  sta EN_T+1
  sec
  lda #0
  sbc EN_T
  sta EN_O+8,x
  lda #$FF
  sbc EN_T+1
  sta EN_O+9,x
  lda #6
  jsr EN_ROLL
  sty EN_T
  tay
  lda falls,y
  ldy EN_T
  sta EN_FG,y
  rts
falls: .byte 26 51 77 102 128 154
END-CODE
CODE EN_VOLCANOSTEP
  stx TL_X
  ldy #0
  jsr EN_DUE
  bcc a1
  ldy #MAN+9
  jsr EN_STARTFLY
  lda #1
  sta EN_MANON
  lda #30
  sta EN_ALARMS+1
a1: ldy #1
  jsr EN_DUE
  bcc a2
  ldy #GOLD+9
  jsr EN_STARTFLY
  lda #1
  sta EN_GOLDON
a2: ldy #2
  jsr EN_DUE
  bcc keys
  jsr EN_NEWFLAME
  lda #11
  jsr EN_ROLL
  clc
  adc #10
  sta EN_ALARMS+2
keys: jsr EN_KEYS
  beq man
  lda #2
  sta EN_NEXT
man: lda EN_MANON
  beq gold
  ldx #MAN
  jsr EN_FLY
  inc EN_IMAGE
gold: lda EN_GOLDON
  beq flames
  ldx #GOLD
  jsr EN_FLY
  lda EN_O+GOLD+5
  bmi flames
  bne below
  lda EN_O+GOLD+4
  cmp #240
  bcc flames
  bne below
  lda EN_O+GOLD+3
  beq flames
below: lda #2
  sta EN_NEXT
flames: ldy #9
  ldx #FLAMES+90
l: lda EN_FAGE,y
  beq next
  clc
  adc #3
  cmp #51
  bcc p
  sbc #50
p: sta EN_FAGE,y
  sty EN_KX
  jsr EN_MOVE
  ldy EN_KX
  lda EN_FG,y
  ldy #6
  jsr EN_FALLS
  ldy EN_KX
  lda EN_O+5,x         \ outside the room?
  bmi side
  bne gone
  lda EN_O+4,x
  cmp #240
  bcs gone
side: lda EN_O+2,x
  bmi left
  beq next
  lda EN_O+1,x         \ 320
  cmp #32
  bcc next
gone: lda #0
  sta EN_FAGE,y
  beq next
left: lda EN_O+1,x     \ -16
  cmp #$D0
  bcc gone
  bne next
  lda EN_O,x
  beq gone
next: txa
  sec
  sbc #10
  tax
  dey
  bpl l
  ldx TL_X
  rts
END-CODE

\ --- the desert ---
CODE EN_COUNTUP \ EN_LEFT = what is still to be counted; carry: something is
  sec
  lda MONEY
  sbc EN_COUNT
  sta EN_LEFT
  lda MONEY+1
  sbc EN_COUNT+1
  sta EN_LEFT+1
  lda MONEY+2
  sbc EN_COUNT+2
  sta EN_LEFT+2
  ora EN_LEFT
  ora EN_LEFT+1
  beq none
  sec
  rts
none: clc
  rts
END-CODE
CODE EN_COUNTBY \ A and Y, the high byte, to EN_COUNT, and its lines anew
  clc
  adc EN_COUNT
  sta EN_COUNT
  tya
  adc EN_COUNT+1
  sta EN_COUNT+1
  lda EN_COUNT+2
  adc #0
  sta EN_COUNT+2
  lda EN_DIRTY
  ora #$80             \ line 9
  sta EN_DIRTY
  lda EN_DIRTY+1
  ora #1               \ and 10
  sta EN_DIRTY+1
  rts
END-CODE
CODE EN_ALLCOUNTED
  ldy #2
l: lda MONEY,y
  sta EN_COUNT,y
  dey
  bpl l
  lda #0
  tay
  jmp EN_COUNTBY
END-CODE
CODE EN_SAND \ A = pixels below him: carry, if they are in the sand
  sta EN_T
  ldx #MAN+3
  jsr EN_ROUND
  ldx #MAN
  lda EN_RH
  bmi no
  clc
  lda EN_RL
  adc EN_T
  bcs yes
  cmp #192
yes: rts
no: clc
  rts
END-CODE
CODE EN_DESERTMAN \ oPDummy2
  ldx #MAN
  jsr EN_MOVE
  lda EN_STATE
  bne s1
  lda #6
  sta EN_O+MAN+9
  lda #9
  jsr EN_SAND
  bcc sinks
  lda #0
  sta EN_O+MAN+9
  sta EN_IMAGE
  sta EN_T+4
  inc EN_STATE
  lda #EN_STUN
  sta EN_POSE
  lda #$FC
  ldy #6
  jsr EN_POOF
  lda #1
  sta EN_T+4
  lda #4
  ldy #6
  jsr EN_POOF
  lda #11              \ thud
  jsr EN_CRY
  jmp sinks
s1: cmp #1
  bne s2
  lda #70
  sta EN_ALARMS
  lda #50
  sta EN_ALARMS+1
  inc EN_STATE
  bne sinks
s2: cmp #2
  bne s3
  lda EN_GOLDON
  beq sinks
  lda EN_O+GOLD+8
  ora EN_O+GOLD+9
  bne sinks
  sta EN_O+MAN+8
  lda #$FC
  sta EN_O+MAN+9
  inc EN_STATE
  bne sinks
s3: cmp #3
  bne sinks
  lda #EN_JUMP
  sta EN_POSE
  lda #$9A
  ldy #4
  jsr EN_FALLS
  lda #6
  jsr EN_SAND
  bcc sinks
  lda #0
  sta EN_O+MAN+8
  sta EN_O+MAN+9
  inc EN_STATE
  lda #50
  sta EN_ALARMS+4
  lda #EN_STAND        \ he looks to the right
  sta EN_POSE
  lda #$FF             \ the box
  sta EN_DIRTY
  sta EN_DIRTY+1
sinks: lda #6
  jsr EN_SAND
  bcc seven
  lda #2
  jsr EN_UP
seven: lda #7
  jsr EN_SAND
  bcc image
  lda #1
  jsr EN_UP
image: lda #0
  ldy EN_POSE
  cpy #EN_STUN
  bne one
  ldy EN_IMAGE
  iny
  tya
  cmp #5
  bcc one
  lda #0
one: sta EN_IMAGE
  rts
END-CODE
CODE EN_DESERTSTEP
  stx TL_X
  ldy #0
  jsr EN_DUE
  bcc a1
  ldx #9
g: lda gold,x
  sta EN_O+GOLD,x
  dex
  bpl g
  lda #$9A
  sta EN_GRAVITY
  lda #1
  sta EN_GOLDON
  lda #56              \ tfall
  jsr EN_CRY
a1: ldy #1
  jsr EN_DUE
  bcc a2
  lda #EN_LEFTPOSE
  sta EN_POSE
  lda #0
  sta EN_IMAGE
a2: ldy #2
  jsr EN_DUE
  bcc a3
  lda #1
  sta EN_MANON
  lda #112
  sta EN_O+MAN+1
  lda #$E0
  sta EN_O+MAN+4
  lda #$FF
  sta EN_O+MAN+5
  lda #EN_FALL
  sta EN_POSE
  lda #55              \ pfall
  jsr EN_CRY
a3: ldy #3
  jsr EN_DUE
  bcc a4
  inc EN_STATUS
  lda #50
  sta EN_ALARMS+5
a4: ldy #4
  jsr EN_DUE
  bcc a5
  inc EN_STATUS
  lda #50
  sta EN_ALARMS+3
  lda #VICTORY_SONG
  sta EN_SONG
a5: ldy #5
  jsr EN_DUE
  bcc a6
  inc EN_STATUS
a6: ldy #6
  jsr EN_DUE
  bcc a7
  inc EN_STATUS
  lda #10
  sta EN_ALARMS+7
a7: ldy #7
  jsr EN_DUE
  bcc a8
  inc EN_STATUS
  lda #10
  sta EN_ALARMS+8
a8: ldy #8
  jsr EN_DUE
  bcc a9
  inc EN_STATUS
a9: ldy #9
  jsr EN_DUE
  bcc things
  inc EN_STATUS
  lda #33              \ thump
  jsr EN_CRY
  clc                  \ the treasure: 50000
  lda MONEY
  adc #<50000
  sta MONEY
  lda MONEY+1
  adc #>50000
  sta MONEY+1
  bcc c
  inc MONEY+2
c: lda #<50000
  ldy #>50000
  jsr EN_COUNTBY
  lda #50
  sta EN_ALARMS+6
things: lda EN_GOLDON
  beq man
  jsr EN_GOLDSTEP
man: lda EN_MANON
  beq keys
  jsr EN_DESERTMAN
keys: jsr EN_KEYS
  beq count
  lda EN_STATUS
  cmp #7
  bne last
  jsr EN_COUNTUP
  bcc fades
  jsr EN_ALLCOUNTED
  jmp count
fades: lda #1
  sta EN_FADING
  bne count
last: cmp #8
  bne count
  lda #3
  sta EN_NEXT
count: lda EN_STATUS
  cmp #3
  bcc fade
  jsr EN_COUNTUP
  bcs some
  lda EN_STATUS
  cmp #3
  bne fade
  lda EN_BONUS
  bne fade
  inc EN_BONUS
  lda #50
  sta EN_ALARMS+9
  bne fade
some: lda EN_LEFT+2
  bne thousand
  lda EN_LEFT          \ more than 1000: that many, more than 100: that many, else all
  cmp #<1001
  lda EN_LEFT+1
  sbc #>1001
  bcs thousand
  lda EN_LEFT+1
  bne hundred
  lda EN_LEFT
  cmp #101
  bcs hundred
  ldy #0
  beq by
hundred: lda #100
  ldy #0
  beq by
thousand: lda #<1000
  ldy #>1000
by: jsr EN_COUNTBY
fade: lda EN_FADING
  beq poofs
  lda EN_FADE
  cmp #11
  bcs black
  inc EN_FADE
  bne poofs
black: lda #8
  sta EN_STATUS
poofs: jsr EN_POOFSTEP
  ldy EN_STATUS        \ lines that belong to it
  cpy EN_SHOWN
  beq out
  sty EN_SHOWN
  lda EN_DIRTY
  ora low,y
  sta EN_DIRTY
  lda EN_DIRTY+1
  ora high,y
  sta EN_DIRTY+1
out: ldx TL_X
  rts
gold: .byte 0 128 0 0 $E0 $FF 0 0 0 0
low: .byte 0 $0C $40 $80 0 0 0 0 0
high: .byte 0 0 0 1 0 4 8 $10 0
END-CODE

\ --- sprites ---
CODE EN_AT \ X = a thing: its place for EN_PUT
  jsr EN_ROUND
  sec
  sbc EN_VIEW
  sta EN_PX
  lda EN_RH
  sbc EN_VIEW+1
  sta EN_PX+1
  inx
  inx
  inx
  jsr EN_ROUND
  sec
  sbc EN_VIEWY
  sta EN_PY
  lda EN_RH
  sbc #0
  sta EN_PY+1
  lda EN_LIFT
  jmp EN_YBY
END-CODE
CODE EN_HE \ with what he holds, and the jet pack on his back
  ldx #MAN
  jsr EN_AT
  lda EN_HOLD
  bmi nothing
  lda #4
  ldy #0
  jsr EN_BY
  lda #2
  jsr EN_YBY
  lda EN_HOLD
  jsr EN_PUT
  ldx #MAN
  jsr EN_AT
nothing: clc
  lda EN_POSE
  adc EN_IMAGE
  jsr EN_PUT
  lda H_GEAR_LO
  and #HG_JET
  beq out
  lda #$FC
  ldy #0
  jsr EN_BY
  lda #$FF
  jsr EN_YBY
  lda #EN_JET
  jmp EN_PUT
out: rts
END-CODE
CODE EN_FIRES \ the temple's burns, in every other picture the other way round: more than eight on a line take turns
  lda EN_GOLDON
  beq out
  lda EN_BURNN
  beq out
  cmp #22
  bcc some
  lda #22
some: sta EN_K         \ that many: ages 1 to EN_K
  sta EN_M
b: lda EN_K
  ldy EN_NT
  bne age
  sec                  \ the youngest first
  lda EN_M
  sbc EN_K
  clc
  adc #1
age: tay
  sta EN_T+2
  sec
  lda #224
  sbc high,y
  sec
  sbc EN_VIEWY
  sta EN_PY
  sec
  lda EN_BURNN
  sbc EN_T+2
  and #31
  tax
  clc
  lda EN_BURNS,x
  adc #80              \ 432 less the view
  sta EN_PX
  lda #0
  sta EN_PX+1
  sta EN_PY+1
  clc
  lda which,y
  adc #EN_BURN
  jsr EN_PUT
  dec EN_K
  bne b
out: rts
high: .byte 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 2 2 2 2 2 2 2 2
which: .byte 0 0 0 1 1 2 2 2 3 3 4 4 4 5 5 6 6 6 7 7 8 8 8
END-CODE
CODE EN_DRAW ( turn -- )
  lda 0,x
  sta EN_NT
  inx
  inx
  stx TL_X
  lda #0
  sta TL_OAM
  sta EN_OI
  jsr EN_DATA
  lda EN_SCENE
  cmp #1
  bne his
  lda EN_MANON         \ shadows
  beq gold
  ldx #MAN
  jsr EN_AT
  lda EN_IMAGE
  and #7
  clc
  adc #EN_HESIL
  jsr EN_PUT
  jmp gold
his: lda EN_MANON
  beq gold
  jsr EN_HE
gold: lda EN_GOLDON
  beq poofs
  ldx #GOLD
  jsr EN_AT
  lda #EN_GOLD
  ldy EN_SCENE
  dey
  bne g
  lda #EN_GOLDSIL
g: jsr EN_PUT
poofs: ldy #5
o: lda EN_PAGE,y
  beq o2
  sty EN_K
  ldx places,y
  jsr EN_AT
  ldy EN_K
  ldx EN_PAGE,y
  lda which-1,x
  jsr EN_PUT
  ldy EN_K
o2: dey
  bpl o
  lda EN_SCENE
  beq burns
  cmp #1
  bne hide
  ldy #9
  ldx #FLAMES+90
f: lda EN_FAGE,y
  beq f2
  sty EN_K
  stx EN_KX
  jsr EN_AT
  ldy EN_K
  ldx #EN_FLAME
  lda EN_FAGE,y
t: cmp #11             \ / 10
  bcc f1
  sbc #10
  inx
  bne t
f1: txa
  jsr EN_PUT
  ldx EN_KX
  ldy EN_K
f2: txa
  sec
  sbc #10
  tax
  dey
  bpl f
  bmi hide
burns: jsr EN_FIRES
hide: jmp EN_HIDE
places: .byte $8C $96 $A0 $AA $B4 $BE
which: .byte EN_PUFF EN_PUFF EN_PUFF EN_PUFF+1 EN_PUFF+1 EN_PUFF+2 EN_PUFF+2 EN_PUFF+2 EN_PUFF+3 EN_PUFF+3 EN_PUFF+4 EN_PUFF+4 EN_PUFF+4 EN_PUFF+5 EN_PUFF+5
END-CODE

\ --- letters and lines ---
CODE EN_BOXLINE ( line -- ) \ oMenu, 2-17: its part of TL_ROW
  lda 0,x
  sta EN_LINE
  inx
  inx
  stx TL_X
  and #1
  asl a
  sta EN_T
  lda EN_LINE
  ldy #0               \ upper edge, both sides, lower edge
  cmp #4
  bcc has
  ldy #3
  cmp #16
  bcc has
  ldy #6
has: ldx #2
l: cpx #4              \ left corner, middle, right corner
  beq inner
  cpx #28
  bne same
inner: iny
same: lda pieces,y
  bmi empty
  sta EN_N
  txa
  and #1
  clc
  adc EN_T
  adc EN_N
  sta TL_ROW,x
  lda #EN_FONT
  bne ex
empty: lda #$20
  sta TL_ROW,x
  lda #$3F
ex: sta TL_ROW+32,x
  inx
  cpx #30
  bne l
  ldx TL_X
  rts
pieces: .byte EN_FRAME EN_FRAME+4 EN_FRAME+8 EN_FRAME+12 $FF EN_FRAME+16 EN_FRAME+20 EN_FRAME+24 EN_FRAME+28
END-CODE
CODE EN_NEXTLINE ( -- line ) \ of the box, that must be written, no longer then; FF none, or the last is still on its way
  dex
  dex
  lda #0
  sta 1,x
  lda TL_ROWGO
  bne no
  ldy #2
  lda EN_DIRTY
  ora EN_DIRTY+1
  beq no
  lda EN_DIRTY+1
  sta EN_T+1
  lda EN_DIRTY
l: lsr EN_T+1
  ror a
  bcs found
  iny
  bne l
found: sty 0,x
  sec                  \ away with the lowest bit
  lda EN_DIRTY
  sbc #1
  sta EN_T
  lda EN_DIRTY+1
  sbc #0
  and EN_DIRTY+1
  sta EN_DIRTY+1
  lda EN_T
  and EN_DIRTY
  sta EN_DIRTY
  rts
no: lda #$FF
  sta 0,x
  rts
END-CODE
CODE EN_WHITE \ letters at PTR, EN_M of them, from column EN_T on; EN_N colours, EN_LETTER from a letter to its tile
  ldx EN_T
  ldy #0
l: lda (PTR),y
  clc
  adc EN_LETTER
  sta TL_ROW,x
  lda EN_N
  sta TL_ROW+32,x
  inx
  iny
  cpy EN_M
  bne l
  rts
END-CODE
CODE EN_WORDSOF \ EN_LINE: what EN_WORDS has for it now: line, status from which on (8: the last words), column, colours, from letter to tile, length, letters
  stx TL_X
  jsr EN_DATA
  lda #<EN_WORDS
  sta PTR
  lda #>EN_WORDS
  sta PTR+1
n: ldy #0
  lda (PTR),y
  bmi out
  tax
  ldy #5
  lda (PTR),y
  sta EN_M
  cpx EN_LINE
  bne skip
  ldy #1
  lda (PTR),y
  ldx EN_LAST
  beq counts
  cmp #8
  bne skip
counts: cmp EN_STATUS
  beq has
  bcs skip
has: iny
  lda (PTR),y
  sta EN_T
  iny
  lda (PTR),y
  sta EN_N
  iny
  lda (PTR),y
  sta EN_LETTER
  lda PTR
  pha
  lda PTR+1
  pha
  jsr six
  jsr EN_WHITE
  pla
  sta PTR+1
  pla
  sta PTR
skip: jsr six
  clc
  lda EN_M
  adc PTR
  sta PTR
  bcc n
  inc PTR+1
  bne n
out: jsr EN_BACK
  ldx TL_X
  rts
six: clc
  lda PTR
  adc #6
  sta PTR
  bcc s
  inc PTR+1
s: rts
END-CODE
CODE EN_YOUMADE \ YOU MADE IT! on lines 4 and 5
  lda EN_STATUS
  beq no
  lda EN_LINE
  cmp #4
  bcc no
  cmp #6
  bcs no
  pha
  and #1
  asl a
  sta EN_LINE
  stx TL_X
  lda #<EN_YOUMADEIT
  sta PTR
  lda #>EN_YOUMADEIT
  sta PTR+1
  lda #12
  sta EN_M
  lda #4
  sta EN_T
  lda #$7A
  sta EN_N
  jsr EN_LARGER
  ldx TL_X
  pla
  sta EN_LINE
no: rts
END-CODE
CODE EN_VALUE ( -- n ) \ on EN_LINE: 1, 2 the score, 3 time, 4 kills, 5 saves, 0 none
  dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  lda EN_LINE
  sec
  sbc #9
  cmp #6
  bcs no
  tay
  lda EN_STATUS
  cmp from,y
  bcc no
  lda what,y
  sta 0,x
no: rts
from: .byte 3 3 9 5 6 7
what: .byte 1 2 0 3 4 5
END-CODE
CODE EN_NUMBER ( n -- ) \ what HUDBUF has, for the value n: the score large, the others small
  lda 0,x
  inx
  inx
  cmp #0
  beq no
  stx TL_X
  ldy #<HUDBUF
  sty PTR
  ldy #>HUDBUF
  sty PTR+1
  ldy HUDN
  sty EN_M
  ldy #0
  sty HUDN
  sty EN_LETTER
  cmp #3
  bcc score
  lda #11
  sta EN_T
  lda #$3F
  sta EN_N
  jsr EN_WHITE
  ldx TL_X
no: rts
score: sbc #0          \ carry is clear: 1 less
  asl a
  sta EN_LINE
  ldy EN_M
l: dey
  bmi large
  lda HUDBUF,y
  sec
  sbc #$30
  bcc dollar
  asl a
  asl a
  adc #EN_ZERO
  bne put
dollar: lda #EN_DOLLAR
put: sta HUDBUF,y
  jmp l
large: lda #4
  sta EN_T
  lda #$3A
  sta EN_N
  jsr EN_LARGER
  ldx TL_X
  rts
END-CODE
: EN-BOX ( line -- )
  DUP LN_ROW EN_BOXLINE EN_WORDSOF EN_YOUMADE EN_VALUE
  DUP IF DUP 3 < IF 24 PUTC EN_COUNT PUTNUM ELSE DUP 3 = IF GMIN PUTTIME ELSE DUP 4 = IF KILLSUM ELSE SAVESUM THEN @ PUT16 THEN THEN THEN
  EN_NUMBER ;

\ --- scenes ---
CODE EN_BLACKSKY \ the colours of the last words: white in the first palette, all else black
  ldy #31
  lda #$0F
l: sta TL_NOW,y
  dey
  bpl l
  lda #$30
  sta TL_NOW+3
  lda #1
  sta TL_PALGO
  lda #0               \ and an empty screen
  tay
b: lda #$20
  sta TL_ROW,y
  lda #$3F
  sta TL_ROW+32,y
  iny
  cpy #32
  bne b
  rts
END-CODE
CODE EN_HOLDS \ -> EN_HOLD
  ldy #0
l: lda EN_HANDS,y
  beq none
  cmp CARRY
  beq found
  iny
  iny
  bne l
found: lda EN_HANDS+1,y
  bne set
none: lda #$FF
set: sta EN_HOLD
  rts
END-CODE
CODE EN_TAKEN \ what the last level gave is in the sums now: 3 SCORES finds nothing more to add; EN_HER
  lda #0
  ldy #7
k: sta KILLS,y
  dey
  bpl k
  ldy #18
x: sta XCOUNTS,y
  dey
  bpl x
  sta MRESCUED
  sta LTIME
  sta LTIME+1
  lda SAVESUM
  ora SAVESUM+1
  sta EN_HER
  rts
END-CODE
CODE EN_START \ of a scene: its picture is there, the screen is off
  stx TL_X
  lda #0
  sta $5105
  sta EN_NEXT
  sta EN_SONG
  lda EN_SCENE
  beq temple           \ (it moves on)
  jsr EN_CORNER
  lda EN_SCENE
  cmp #1
  bne desert
  lda #50              \ he comes, the first flame
  sta EN_ALARMS
  lda #10
  sta EN_ALARMS+2
  rts
desert: lda #50
  sta EN_ALARMS+2
  lda #192
  sta EN_FLOOR
  lda #$30             \ the box' white, which the picture has not
  sta TL_PAL+3
  rts
temple: ldy #2
s: ldx what,y
  lda is,y
  sta EN_O,x
  dey
  bpl s
  lda #192
  sta EN_FLOOR
  lda #EN_RUN
  sta EN_POSE
  lda #32
  sta EN_VIEW
  lda #2
  sta EN_STATE
  lda #1
  sta EN_MANON
  lda #24
  sta EN_R
  lda #30
  sta EN_S
  lda #5
c: pha
  jsr EN_COLUMN
  jsr EN_COLS
  lda #2               \ as TL_OFF has it
  sta $5104
  pla
  clc
  adc #1
  cmp #37
  bne c
  lda #$A0
  sta $2000
  ldx TL_X
  rts
what: .byte 1 4 34     \ x and y of him, y of the platform
is: .byte 40 184 192
END-CODE
: EN-SCENE
  0 LOADMASK ! WAIT-TICK TL_OFF EN_CLEAR EN_TILES EN_SCENE C@ 5 + SCREEN_LOAD EN_START 7 LN_FROM
  0 EN_DRAW TL_ALLBLACK TL_ON
  EN_SCENE C@ 0= IF 18 LOADMASK ! THEN \ the left edge is black while it scrolls
  FF TL_LEVEL C! ;
: EN-REMEMBER \ after the fading
  1 EN_LAST C! WAIT-TICK TL_OFF
  0 BEGIN DUP EN_LINEAT EN_BLACKSKY
    DUP EN_LINE C! EN_WORDSOF
    LN_NOW 1 + DUP 1E = UNTIL DROP
  TL_ON ;
: EN-WRITE
  EN_SCENE C@ DUP 0= IF EN_COMPOSE THEN
  2 = EN_LAST C@ 0= AND IF EN_NEXTLINE DUP FF = IF DROP ELSE EN-BOX 1 TL_ROWGO C! THEN THEN ;
: EN-STEP
  EN_SCENE C@
  DUP 0= IF EN_TEMPLESTEP EN_LINES THEN
  DUP 1 = IF EN_VOLCANOSTEP THEN
  2 = IF EN_DESERTSTEP EN_FADE C@ EN_LEVEL EN_STATUS C@ 8 = EN_LAST C@ 0= AND IF EN-REMEMBER THEN THEN
  EN_SONG C@ IF EN_SONG C@ MUSIC_START 0 EN_SONG C! THEN ;
SHOW
: EN-DRAW  0 EN_DRAW EN-WRITE LN_HALF 1 EN_DRAW EN-WRITE ;
: EN-PLAY
  TL_EDGES 0 EN_LEVEL
  BEGIN
    EN-DRAW TL_REST
    X_TAKE_PAD COLD_BANK WITH-BANK TL_EDGES
    EN-STEP
  EN_NEXT C@ UNTIL ;
: EN-QUIET \ until no effect plays: only then the effects' bank may change
  78 BEGIN WAIT-TICK 1 - DUP 0= SACTIVE C@ SREQ C@ OR 0= OR UNTIL DROP ;
: EN-LEAVE
  0 LOADMASK ! WAIT-TICK WAIT-TICK A_EVERY_PICTURE 2 - NMI-HOOK! TL_WIPE
  EN-QUIET EN_OLDBANK C@ EFFECT_BANK C! ;
: ENDING-MAIN
  ENDING_BANK MOBS_HOME C!
  EN-QUIET EFFECT_BANK C@ EN_OLDBANK C! E0 EFFECT_BANK C!
  CLOCK ADD-KILLS ADD-SAVES EN_TAKEN 0 EN_SCENE C!
  EN_HOLDS TICKS @ 1 OR EN_SEED ! 0 TSHOWN C!
  0 LOADMASK ! WAIT-TICK TL_OFF 0 OAMREADY C! EN_COPIES SPRITE-WINDOW-ON FF IN C! PADS
  BEGIN EN-SCENE EN-PLAY EN_NEXT C@ DUP EN_SCENE C! 3 = UNTIL
  EN-LEAVE START_BANK MOBS_HOME C! ;
: MAIN HOME ENDING-MAIN ; \ only for tools/cross.js
DECIMAL
