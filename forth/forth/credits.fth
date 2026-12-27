\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ credits.fth: the credits by day with the caravan (rCredits2, oCredits2), after the ending, and by night (rCredits1, oCredits1), when he has climbed
\ out of the title room. 30 steps a second. The rules are createCredits in reference/front.js, player/test/ending.js compares. A bank of its own, 62.
\ CREDITS-MAIN ( n -- ), door at DFFD: 0 by day, 1 by night. The caller has called CURTAIN. START_BANK is mapped again at the end.
\ The song goes on when it ends.
HEX
HIDE
6540 CONSTANT CR_ON      \ camel, caravan: 0 none; 2 of each
6542 CONSTANT CR_X       \ low
6544 CONSTANT CR_XH
6546 CONSTANT CR_PART    \ hundredths that are gone
6548 CONSTANT CR_STATUS
654A CONSTANT CR_IMAGE   \ in halves
654C CONSTANT CR_NEXT
654D CONSTANT CR_PAGE
654E CONSTANT CR_SCROLL
654F CONSTANT CR_MOVES
6550 CONSTANT CR_BEGUN
6551 CONSTANT CR_DARK
6552 CONSTANT CR_FADEIN
6553 CONSTANT CR_FADEOUT
6554 CONSTANT CR_GROUND
6555 CONSTANT CR_HILLS   \ fiftieths, pixels
6557 CONSTANT CR_ROWS    \ lines 2-13 to be written: the next, 0 none
6560 CONSTANT CR_PLANT   \ 17: 0 none, 1 shrub, 2 palm
6571 CONSTANT CR_PX      \ low, 17
6582 CONSTANT CR_PXH

CODE EN_WALK \ X = 0 the camel, 1 the caravan. Carry: it has gone
  lda CR_STATUS,x
  beq comes
  cmp #1
  beq stays
  lda #2
  bne left
comes: lda CR_XH,x
  bne one
  lda CR_X,x           \ to 160 and 224
  sec
  sbc #1
  cmp places,x
  beq there
  bcs one
there: inc CR_STATUS,x
one: lda #1
left: sta EN_N
  sec
  lda CR_X,x
  sbc EN_N
  sta CR_X,x
  bcs image
  dec CR_XH,x
  jmp image
stays: inc CR_PART,x   \ 0.01 a step
  lda CR_PART,x
  cmp #100
  bcc image
  lda #0
  sta CR_PART,x
  beq one
image: inc CR_IMAGE,x
  lda CR_IMAGE,x
  cmp ends,x
  bcc i
  lda #0
  sta CR_IMAGE,x
i: lda CR_XH,x
  bpl no
  lda CR_X,x
  cmp #$C0
  bcc gone
  bne no
  lda CR_PART,x
  beq no
gone: sec
  rts
no: clc
  rts
places: .byte 160 224
ends: .byte 12 8
END-CODE
CODE EN_CROOM \ oCredits2, oCredits1: step
  lda CR_ON
  beq nobutton
  lda IN
  and #$40
  bne leave
  lda NEWDOWN
  and #$10
  beq still
leave: lda #1
  sta CR_FADEOUT
still: lda CR_BEGUN
  bne nobutton
  lda CR_XH
  bne nobutton
  lda CR_X
  cmp #161
  bcs nobutton
  lda #1
  sta EN_ALARMS+1
  sta CR_BEGUN
  sta CR_SCROLL
  lda #20
  sta EN_ALARMS+2
nobutton: lda CR_FADEIN
  beq out
  lda CR_DARK
  bmi light
  dec CR_DARK
  rts
light: lda #0
  sta CR_FADEIN
  lda #20
  sta EN_ALARMS
  rts
out: lda CR_FADEOUT
  beq no
  lda CR_DARK
  bmi more
  cmp #10
  bcs end
more: inc CR_DARK
no: rts
end: lda #4
  sta EN_NEXT
  rts
END-CODE
CODE EN_GROWS \ a plant at the left edge, if there are not too many for the sprites: one palm and three shrubs by day, two and four by night
  lda #8
  jsr EN_ROLL
  ldy #1
  cmp #0
  beq kind
  lda #12
  jsr EN_ROLL
  cmp #0
  bne out
  iny
kind: sty EN_K
  lda EN_NIGHT
  asl a
  adc EN_K
  tax
  lda most-1,x
  sta EN_N
  ldx #16
count: lda CR_PLANT,x
  cmp EN_K
  bne other
  dec EN_N
  beq out
other: dex
  bpl count
  ldx #16
f: lda CR_PLANT,x
  beq free
  dex
  bpl f
  rts
free: lda EN_K
  sta CR_PLANT,x
  lda #$F0             \ -16, -32
  cpy #1
  beq x
  lda #$E0
x: sta CR_PX,x
  lda #$FF
  sta CR_PXH,x
out: rts
most: .byte 3 1 4 2
END-CODE
CODE EN_CREDITSTEP
  stx TL_X
  ldy #0
  jsr EN_DUE
  bcc a1
  lda #$40             \ 320, 384
  sta CR_X
  lda #$80
  sta CR_X+1
  lda #1
  sta CR_ON
  sta CR_XH
  sta CR_XH+1
  lda EN_NIGHT
  eor #1
  sta CR_ON+1
a1: ldy #1
  jsr EN_DUE
  bcc a2
  lda CR_SCROLL
  beq a2
  lda #1
  sta CR_MOVES
  jsr EN_GROWS
  lda #16
  sta EN_ALARMS+1
a2: ldy #2
  jsr EN_DUE
  bcc a3
  inc CR_NEXT
  ldy CR_NEXT
  cpy #8
  bcs leaves
  sty CR_PAGE
  lda long-1,y
  sta EN_ALARMS+3
  lda #2
  sta CR_ROWS
  bne a3
leaves: lda #0
  sta CR_SCROLL
  lda #2
  sta CR_STATUS
  sta CR_STATUS+1
a3: ldy #3
  jsr EN_DUE
  bcc hills
  lda #0
  sta CR_PAGE
  lda #40              \ and the next page: this alarm has had its turn in this step
  sta EN_ALARMS+2
  lda #2
  sta CR_ROWS
hills: lda EN_NIGHT
  beq day
  jsr EN_CROOM
  jmp ground
day: lda CR_ON
  beq ground
  inc CR_HILLS
  lda CR_HILLS
  cmp #50
  bcc ground
  lda #0
  sta CR_HILLS
  inc CR_HILLS+1
ground: lda CR_SCROLL
  and CR_MOVES
  beq camel
  inc CR_GROUND
  ldx #16
p: lda CR_PLANT,x
  beq next
  inc CR_PX,x
  bne next
  inc CR_PXH,x
  beq next
  lda #0
  sta CR_PLANT,x
next: dex
  bpl p
camel: lda CR_ON
  beq room
  ldx #0
  lda CR_STATUS
  sta EN_K
  jsr EN_WALK
  bcc on
  lda EN_NIGHT
  beq on
  sta CR_FADEOUT
on: lda EN_K
  bne room
  lda CR_STATUS
  beq room
  lda #CREDITS_SONG
  sta EN_SONG
room: lda EN_NIGHT
  bne caravan
  jsr EN_CROOM
caravan: lda CR_ON+1
  beq out
  ldx #1
  jsr EN_WALK
  bcc out
  lda #1
  sta CR_FADEOUT
out: ldx TL_X
  rts
long: .byte 140 140 140 140 240 240 240
END-CODE
CODE EN_SPLITS \ by day the hills from line 112 on, by day and by night the sand from 188 on at places of their own
  lda EN_NIGHT
  bne sand
h: lda $5204
  bpl h
  bit $2002
  jsr pause
  sec
  lda #64
  sbc CR_HILLS+1
  sta $2005
sand: lda #187
  sta $5203
s: lda $5204
  bpl s
  bit $2002
  jsr pause
  lda #0
  sec
  sbc CR_GROUND
  and #15
  sta $2005
  lda #111
  sta $5203
  rts
pause: ldy #8
w: dey
  bne w
  rts
END-CODE
CODE EN_ANIMAL \ X: 0 camel, 1 caravan
  lda CR_ON,x
  beq next
  lda #50              \ a half is the next pixel
  cmp CR_PART,x
  lda CR_X,x
  sbc #0
  sta EN_PX
  lda CR_XH,x
  sbc #0
  sta EN_PX+1
  lda #0
  sta EN_PY+1
  lda high,x
  sta EN_PY
  lda CR_IMAGE,x
  lsr a
  clc
  adc #EN_CAMEL
  cpx #0
  beq put
  adc #EN_CARAVAN-EN_CAMEL-1   \ carry is set
  ldy EN_HER
  beq put
  clc
  adc #EN_CARAVANHER-EN_CARAVAN
put: jmp EN_PUT
next: rts
high: .byte 144 128
END-CODE
CODE EN_CROWD ( turn -- ) \ camel, caravan, plants: too many for a line, so in every other picture the other way round
  lda 0,x
  sta EN_NT
  inx
  inx
  stx TL_X
  lda #0
  sta TL_OAM
  sta EN_OI
  jsr EN_DATA
  ldx EN_NT
  jsr EN_ANIMAL
  ldx #16              \ plants in the middle: with more than 16 on a line it is they who lose
p: lda CR_PLANT,x
  beq next
  stx EN_KX
  tay
  lda CR_PX,x
  sta EN_PX
  lda CR_PXH,x
  sta EN_PX+1
  lda #0
  sta EN_PY+1
  lda high-1,y
  sta EN_PY
  tya
  ldx EN_NIGHT
  beq day
  clc
  adc #2
day: tay
  lda which-1,y
  jsr EN_PUT
  ldx EN_KX
next: dex
  bpl p
  lda EN_NT
  eor #1
  tax
  jsr EN_ANIMAL
  jmp EN_HIDE
high: .byte 176 64
which: .byte EN_SHRUB EN_PALM EN_SHRUBNIGHT EN_PALMNIGHT
END-CODE
CODE EN_NIGHTFALL \ TL_ROW: the sky without anything
  lda EN_NIGHT
  beq t
  lda #12
t: ldy #31
l: sta TL_ROW,y
  dey
  bpl l
  lda #EN_DAYHILLS_EX
  ldy #31
m: sta TL_ROW+32,y
  dey
  bpl m
  rts
END-CODE
CODE EN_FAR \ EN_T = times what, EN_K = which: added to PTR
  lda #0
  ldy #8
l: lsr EN_K            \ EN_K * EN_T
  bcc no
  clc
  adc EN_T
no: ror a
  ror EN_T+1
  dey
  bne l
  tay
  clc
  lda EN_T+1
  adc PTR
  sta PTR
  tya
  adc PTR+1
  sta PTR+1
  rts
END-CODE
CODE EN_SKY ( line -- ) \ of the credits, 0-13: the sky, by night the moon, and the names of this page
  lda 0,x
  sta EN_LINE
  inx
  inx
  stx TL_X
  jsr LN_AT
  jsr EN_DATA
  jsr EN_NIGHTFALL
  lda EN_NIGHT
  beq names
  sec
  lda EN_LINE
  sbc #2
  bcc names
  cmp #12
  bcs names
  sta EN_K
  lda #<EN_MOON
  sta PTR
  lda #>EN_MOON
  sta PTR+1
  lda #24
  sta EN_T
  jsr EN_FAR
  ldy #0
  ldx #20
moon: lda (PTR),y
  sta TL_ROW,x
  tya
  clc
  adc #12
  tay
  lda (PTR),y
  sta TL_ROW+32,x
  tya
  sec
  sbc #11
  tay
  inx
  cpx #32
  bne moon
names: lda CR_PAGE
  beq out
  lda #<EN_CREDITS
  sta PTR
  lda #>EN_CREDITS
  sta PTR+1
n: ldy #0
  lda (PTR),y          \ line, column, length, page, letters
  bmi out
  cmp EN_LINE
  bne skip
  ldy #3
  lda (PTR),y
  cmp CR_PAGE
  bne skip
  cmp #1               \ SPELUNKY is larger
  beq skip
  jsr name
skip: ldy #2
  lda (PTR),y
  clc
  adc #4
  adc PTR
  sta PTR
  bcc n
  inc PTR+1
  bne n
out: jsr EN_BACK
  ldx TL_X
  rts
name: dey
  lda (PTR),y
  sta EN_N
  dey
  lda (PTR),y
  pha
  and #31
  tax
  ldy EN_NIGHT         \ white: FF of the status bar by day, B7 by night; yellow 77
  lda white,y
  sta EN_M
  lda add,y
  sta EN_K
  pla
  bpl w
  lda #$77
  sta EN_M
  lda yadd,y
  sta EN_K
w: ldy #4
c: lda (PTR),y
  clc
  adc EN_K
  sta TL_ROW,x
  lda EN_M
  sta TL_ROW+32,x
  inx
  iny
  dec EN_N
  bne c
  rts
white: .byte $FF $B7
add: .byte 0 $40
yadd: .byte $E0 $40
END-CODE
CODE EN_TITLE ( line -- ) \ SPELUNKY, on lines 2 and 3 of the first page
  lda 0,x
  inx
  inx
  ldy CR_PAGE
  cpy #1
  bne no
  cmp #2
  bcc no
  cmp #4
  bcs no
  and #1
  asl a
  sta EN_LINE
  stx TL_X
  ldy EN_NIGHT
  lda low,y
  sta PTR
  lda high,y
  sta PTR+1
  lda #8
  sta EN_M
  lda #2
  sta EN_T
  lda #$7A
  sta EN_N
  jsr EN_LARGER
  ldx TL_X
no: rts
low: .byte <EN_SPELUNKY <EN_SPELUNKYN
high: .byte >EN_SPELUNKY >EN_SPELUNKYN
END-CODE
: CR-SKY ( line -- )  DUP EN_SKY EN_TITLE ;
CODE EN_LAND ( line half -- ) \ of the credits, 14-29: the hills, the sand; half 1: the 256 pixels to the right
  lda 0,x
  sta EN_M
  lda 2,x
  sta EN_LINE
  inx
  inx
  inx
  inx
  stx TL_X
  jsr LN_AT
  lda EN_M
  asl a
  asl a
  ora LN_SENDS+$0B
  sta LN_SENDS+$0B
  jsr EN_DATA
  sec
  lda EN_LINE
  sbc #14
  ldy EN_NIGHT
  bne night
  sbc #10
  bcs sand
  adc #10
  sta EN_K
  lda #48
  sta EN_T
  lda #<EN_DAYHILLS
  sta PTR
  lda #>EN_DAYHILLS
  sta PTR+1
  jsr EN_FAR
  lda EN_M
  .rep 5
  asl a
  .end
  tay
  ldx #0
d: lda (PTR),y
  sta TL_ROW,x
  lda #EN_DAYHILLS_EX
  sta TL_ROW+32,x
  iny
  inx
  cpx #32
  bne d
  jmp out
night: sbc #9
  bcs sand
  adc #9
  sta EN_K
  lda #64
  sta EN_T
  lda #<EN_NIGHTHILLS
  sta PTR
  lda #>EN_NIGHTHILLS
  sta PTR+1
  jsr EN_FAR
  ldy #63
n: lda (PTR),y
  sta TL_ROW,y
  dey
  bpl n
  bmi out
sand: asl a            \ two tiles in turn
  tay
  ldx EN_NIGHT
  bne dark
  lda EN_DAYSAND,y
  sta EN_K
  lda EN_DAYSAND+1,y
  sta EN_N
  lda #EN_DAYSAND_EX
  bne fill
dark: lda EN_NIGHTSAND,y
  sta EN_K
  lda EN_NIGHTSAND+1,y
  sta EN_N
  lda #EN_NIGHTSAND_EX
fill: ldy #31
f: sta TL_ROW+32,y
  dey
  bpl f
  ldy #30
g: lda EN_K
  sta TL_ROW,y
  lda EN_N
  sta TL_ROW+1,y
  dey
  dey
  bpl g
out: jsr EN_BACK
  ldx TL_X
  rts
END-CODE
CODE EN_SKYCOLOURS
  jsr EN_DATA
  ldy #31
l: lda EN_NIGHTPAL,y
  sta TL_PAL,y
  lda EN_NIGHT
  bne n
  lda EN_DAYPAL,y
  sta TL_PAL,y
n: dey
  bpl l
  jmp EN_BACK
END-CODE

: CR-WRITE
  CR_ROWS C@ TL_ROWGO C@ 0= AND IF CR_ROWS C@ DUP CR-SKY 1 TL_ROWGO C! 1 + DUP E = IF DROP 0 THEN CR_ROWS C! THEN EN_SPLITS ;
: CR-BEGIN
  EN_CLEAR 0 EN_NEXT C! 0 EN_SONG C! EN_TILES EN_NIGHT C@ IF 0 ELSE 44 THEN 5105 C! EN_SKYCOLOURS
  0 BEGIN DUP CR-SKY LN_NOW 1 + DUP E = UNTIL
  BEGIN DUP 0 EN_LAND LN_NOW EN_NIGHT C@ 0= IF DUP 1 EN_LAND LN_NOW THEN 1 + DUP 1E = UNTIL DROP EN_CORNER
  A CR_DARK C! 1 CR_FADEIN C! 6F 5203 C! 0 EN_CROWD TL_ALLBLACK TL_ON 4 TL_LEVEL C! ;
: CR-STEP
  EN_CREDITSTEP CR_DARK C@ EN_LEVEL
  EN_SONG C@ IF EN_SONG C@ MUSIC_START 0 EN_SONG C! THEN ;
SHOW
: CR-DRAW  0 EN_CROWD CR-WRITE LN_HALF 1 EN_CROWD CR-WRITE ;
: CREDITS-MAIN ( n -- )
  CREDITS_BANK MOBS_HOME C! EN_NIGHT C! TICKS @ 1 OR EN_SEED ! 0 TSHOWN C!
  0 LOADMASK ! WAIT-TICK TL_OFF 0 OAMREADY C! EN_HOOKCOPY SPRITE-WINDOW-ON FF IN C! PADS
  CR-BEGIN TL_EDGES
  BEGIN
    CR-DRAW TL_REST
    X_TAKE_PAD COLD_BANK WITH-BANK TL_EDGES
    CR-STEP
  EN_NEXT C@ UNTIL
  0 LOADMASK ! WAIT-TICK WAIT-TICK 0 5105 C! A_EVERY_PICTURE 2 - NMI-HOOK! TL_WIPE START_BANK MOBS_HOME C! ;
: MAIN HOME CREDITS-MAIN ; \ only for tools/cross.js
DECIMAL
