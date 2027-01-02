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

CODE WALK_PLACES \ 1 more than where they stand
  .byte 161 225
END-CODE
CODE WALK_ENDS
  .byte 12 8
END-CODE
CODE WALK_GONE
  sec
  rts
END-CODE
CODE WALK_ON
  clc
  rts
END-CODE
CODE EN_WALK \ X = 0 the camel, 1 the caravan. Carry: it has gone
  .fast EN-WALKS walk.fth rts   \ the rule: forth/stitch/walk.fth
END-CODE
EN_ALARMS 1 + CONSTANT CR_ALARM1
EN_ALARMS 2 + CONSTANT CR_ALARM2
CODE EN_CROOM \ oCredits2, oCredits1: step
  .fast CREDIT-ROOM croom.fth rts   \ the rule: forth/stitch/croom.fth
END-CODE
CODE CR_GROWN \ A = a number; carry set: there are as many plants of the kind EN_K
  sta EN_N
  ldx #16
count: lda CR_PLANT,x
  cmp EN_K
  bne other
  dec EN_N
  beq full
other: dex
  bpl count
  clc
  rts
full: sec
  rts
END-CODE
CODE CR_PUTS \ one more, if a place is free
  ldx #16
f: lda CR_PLANT,x
  beq free
  dex
  bpl f
  rts
free: lda EN_K
  sta CR_PLANT,x
  tay
  lda #$F0             \ -16, -32
  cpy #1
  beq x
  lda #$E0
x: sta CR_PX,x
  lda #$FF
  sta CR_PXH,x
  rts
END-CODE
CODE EN_GROWS \ a plant at the left edge, if there are not too many for the sprites: one palm and three shrubs by day, two and four by night
  .fast GROWS-NOW grows.fth rts   \ the rule: forth/stitch/grows.fth
END-CODE
EN_ALARMS 3 + CONSTANT CR_ALARM3
CR_ON 1 + CONSTANT CR_ON2
CR_X 1 + CONSTANT CR_X2
CR_XH 1 + CONSTANT CR_XH2
CR_STATUS 1 + CONSTANT CR_STATUS2
CR_HILLS 1 + CONSTANT CR_HILLS2
CODE GROUND_MOVES \ and the plants with it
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
  rts
END-CODE
CODE CAMEL_WALKS
  ldx #0
  jmp EN_WALK
END-CODE
CODE CARAVAN_WALKS
  ldx #1
  jmp EN_WALK
END-CODE
CODE CREDIT_STEP
  .fast CREDIT-STEP credit.fth rts   \ the rule: forth/stitch/credit.fth
END-CODE
CODE EN_CREDITSTEP
  stx TL_X
  jsr CREDIT_STEP
  ldx TL_X
  rts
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
  jsr EN_FRESH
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
CODE CR_TILES ( tile odd attr -- ) \ fill a line with two tiles in turn
  ldy #30
f: lda 4,x
  sta TL_ROW,y
  lda 2,x
  sta TL_ROW+1,y
  lda 0,x
  sta TL_ROW+32,y
  sta TL_ROW+33,y
  dey
  dey
  bpl f
  txa
  clc
  adc #6
  tax
  rts
END-CODE
CODE CR_MOON ( address -- )
  lda 0,x
  sta PTR
  lda 1,x
  sta PTR+1
  inx
  inx
  stx TL_X
  ldx #20
  ldy #0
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
  ldx TL_X
  rts
END-CODE
CODE CR_NAMES \ the small names on EN_LINE
  stx TL_X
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
out: ldx TL_X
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
: EN_SKY ( line -- )
  DUP EN_LINE C! EN_LINEAT EN_DATA
  EN_NIGHT C@ IF C ELSE 0 THEN DUP EN_DAYHILLS_EX CR_TILES
  EN_NIGHT C@ IF
    EN_LINE C@ 2 - DUP C U< IF 18 * EN_MOON + CR_MOON ELSE DROP THEN
  THEN
  CR_PAGE C@ IF CR_NAMES THEN EN_BACK ;

: EN_TITLE ( line -- )
  CR_PAGE C@ 1 = OVER 2 - 2 U< AND IF
    1 AND DUP + EN_LINE C!
    EN_NIGHT C@ IF ['] EN_SPELUNKYN ELSE ['] EN_SPELUNKY THEN 2 + PTR !
    8 EN_M C! 2 EN_LARGE_AT
  ELSE DROP THEN ;
: CR-SKY ( line -- ) DUP EN_SKY EN_TITLE ;

CODE CR_DAY_HILLS ( address -- )
  lda 0,x
  sta PTR
  lda 1,x
  sta PTR+1
  inx
  inx
  stx TL_X
  ldy #0
  ldx #0
d: lda (PTR),y
  sta TL_ROW,x
  lda #EN_DAYHILLS_EX
  sta TL_ROW+32,x
  iny
  inx
  cpx #32
  bne d
  ldx TL_X
  rts
END-CODE
CODE CR_NIGHT_HILLS ( address -- )
  lda 0,x
  sta PTR
  lda 1,x
  sta PTR+1
  inx
  inx
  ldy #63
n: lda (PTR),y
  sta TL_ROW,y
  dey
  bpl n
  rts
END-CODE
: CR-SAND ( address attr -- )
  >R DUP C@ SWAP 1+ C@ R> CR_TILES ;
: CR-DAY-LAND ( row half -- )
  OVER A U< IF 20 * SWAP 30 * + EN_DAYHILLS + CR_DAY_HILLS
  ELSE DROP A - DUP + EN_DAYSAND + EN_DAYSAND_EX CR-SAND THEN ;
: CR-NIGHT-LAND ( row -- )
  DUP 9 U< IF 40 * EN_NIGHTHILLS + CR_NIGHT_HILLS
  ELSE 9 - DUP + EN_NIGHTSAND + EN_NIGHTSAND_EX CR-SAND THEN ;
: EN_LAND ( line half -- )
  OVER EN_LINE C! SWAP EN_LINEAT
  DUP DUP + DUP + LN_SENDS B + DUP C@ ROT OR SWAP C!
  EN_DATA EN_LINE C@ E - SWAP
  EN_NIGHT C@ IF DROP CR-NIGHT-LAND ELSE CR-DAY-LAND THEN EN_BACK ;
CODE CR_PALETTE ( address -- ) \ copy the sky palette while the screen is off
  lda PTR
  pha
  lda PTR+1
  pha
  lda 0,x
  sta PTR
  lda 1,x
  sta PTR+1
  inx
  inx
  ldy #31
l: lda (PTR),y
  sta TL_PAL,y
  dey
  bpl l
  pla
  sta PTR+1
  pla
  sta PTR
  rts
END-CODE
: EN_SKYCOLOURS
  EN_DATA EN_NIGHT C@ IF EN_NIGHTPAL ELSE EN_DAYPAL THEN CR_PALETTE EN_BACK ;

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
LIST: CREDITS-MAIN ( n -- )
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
