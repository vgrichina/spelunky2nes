\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ between.fth: the room between two levels (oTransition, oPDummy, oDamselKiss, oHeart, oTunnelMan): he walks from door to door while time,
\ loot, kills and money are counted; the damsel kisses him, the tunnel man asks for money. 30 steps a second. The rules are
\ createTransition in reference/front.js, player/test/between.js compares. A bank of its own, 80, compiled after the game: forth/title.sh.
\ forth/tools/between-pack.js makes the pictures (between-data.fth).
\ BETWEEN-MAIN ( n -- ), door at DFFD. The caller has called CURTAIN. START_BANK is mapped again at the end.
\   1 shows the room of the level HLEVEL that is done. From then on the interrupt keeps it alive (BT-TURNS), while the next level is made
\   2 waits until the player goes on. MONEY, LIFE, TUNNELS and GIVENS may have changed then: no generator reads them
HEX
HIDE
7E00 CONSTANT TUNNELS    \ how many are paid for: bit 0 the way to 5, bit 1 the way to 9, both the way to 13
7E01 CONSTANT GIVENS     \ for the next one: 0 he has not come yet, else dollars given + 1; 3 bytes
7D90 CONSTANT XBASE

\ --- the picture ---
CODE BT_DAMS_BACK \ A = backdrop pose. Called during vblank.
  asl a
  asl a
  tay
  lda #$22
  sta $2006
  lda #$D2
  sta $2006
  lda BT_DAMS_TILES,y
  sta $2007
  lda BT_DAMS_TILES+1,y
  sta $2007
  lda #$22
  sta $2006
  lda #$F2
  sta $2006
  lda BT_DAMS_TILES+2,y
  sta $2007
  lda BT_DAMS_TILES+3,y
  sta $2007
  rts
END-CODE
CODE BT_TILES ( area -- ) \ all sprites are in one set of 8 KB
  ldy HHERO
  lda BT_CHR_HIGH,y
  sta $5130
  lda BT_CHR_LOW,y
  clc
  .rep 8
  sta $5120+I
  adc #1
  .end
  lda #2
  sta $5130
  lda 0,x
  asl a
  asl a
  clc
  adc #BT_SCREENS
  tay
  .rep 4
  sty $5128+I
  iny
  .end
  inx
  inx
  rts
END-CODE
CODE HALF ( u -- u )
  lsr 1,x
  ror 0,x
  rts
END-CODE

\ --- numbers of 3 bytes: A = two of them, 16 * a + b: 0 MONEY 1 GAINED 2 BT_DONATE 3 BT_OWED 4 BT_COUNTED 5 GIVENS 6 BT_NUMBER ---
CODE BT_TWO \ into PTR and DEST
  pha
  and #15
  asl a
  tay
  lda places,y
  sta DEST
  lda places+1,y
  sta DEST+1
  pla
  .rep 3
  lsr a
  .end
  and #$FE
  tay
  lda places,y
  sta PTR
  lda places+1,y
  sta PTR+1
  ldy #0
  rts
places: .byte <MONEY >MONEY <GAINED >GAINED <BT_DONATE >BT_DONATE <BT_OWED >BT_OWED <BT_COUNTED >BT_COUNTED <GIVENS >GIVENS <BT_NUMBER >BT_NUMBER
END-CODE
CODE BT_LESS \ a < b: carry clear
  jsr BT_TWO
  sec
  .rep 3
  lda (PTR),y
  sbc (DEST),y
  iny
  .end
  rts
END-CODE
CODE BT_COPY \ a to b
  jsr BT_TWO
l: lda (PTR),y
  sta (DEST),y
  iny
  cpy #3
  bne l
  rts
END-CODE
CODE BT_MIN \ b becomes a if that is less
  pha
  jsr BT_LESS
  pla
  bcc BT_COPY
  rts
END-CODE
CODE BT_ADD \ a to b
  jsr BT_TWO
  clc
  .rep 3
  lda (DEST),y
  adc (PTR),y
  sta (DEST),y
  iny
  .end
  rts
END-CODE
CODE BT_SUB \ a from b, not below 0
  jsr BT_TWO
  sec
  .rep 3
  lda (DEST),y
  sbc (PTR),y
  sta (DEST),y
  iny
  .end
  bcs fits
  lda #0
l: dey
  sta (DEST),y
  bne l
fits: rts
END-CODE

\ --- what is counted ---
CODE BT_CLEAR
  lda #0
  ldy #$42
l: sta BT_PHASE,y
  dey
  bpl l
  ldy #38
k: sta BT_LEFT,y
  sta BT_SHOWN,y
  dey
  bpl k
  rts
END-CODE
CODE BT_COUNTS \ what the level gave
  stx TL_X
  ldx #38
l: ldy BT_FROM,x
  bmi others           \ XBASE is 80 before XCOUNTS
  lda KILLS,y          \ LOOT is behind it
  jmp put
others: lda XBASE,y
put: sta BT_LEFT,x
  dex
  bpl l
  lda MRESCUED
  sta BT_LEFT+11
  ldx TL_X
  rts
END-CODE
CODE BT_LIST \ Y = 0 loot, 1 kills: BT_N, and the five of this page into BT_ICON
  stx TL_X
  sty BT_S
  lda BT_PAGE,y
  asl a
  asl a
  adc BT_PAGE,y
  sta BT_S+1           \ to be left out
  ldx ends,y
  stx BT_S+2
  ldx starts,y
  lda icons,y
  sta BT_S+3
  tay
  clc
  adc #5
  sta BT_S+4
  lda #$FF
f: sta BT_ICON,y
  iny
  cpy BT_S+4
  bne f
  lda #0
  sta TEMP
l: lda BT_SHOWN,x
  beq next
  inc TEMP
  lda BT_S+1
  beq take
  dec BT_S+1
  bpl next
take: ldy BT_S+3
  cpy BT_S+4
  beq next
  txa
  sta BT_ICON,y
  inc BT_S+3
next: inx
  cpx BT_S+2
  bne l
  ldy BT_S
  lda TEMP
  sta BT_N,y
  ldx TL_X
  rts
starts: .byte 0 15
ends: .byte 15 39
icons: .byte 0 5
END-CODE

\ --- steps; X stays, it points to the data stack ---
CODE BT_MARK \ A = lines
  ora BT_DIRTY
  sta BT_DIRTY
  rts
END-CODE
CODE BT_TOPHASE \ A
  sta BT_PHASE
  lda #$0F
  jmp BT_MARK
END-CODE
CODE BT_TOTALK \ A
  sta BT_TALK
  lda #$F0
  jmp BT_MARK
END-CODE
CODE BT_SOUND \ A
  dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  jmp EFFECT
END-CODE
CODE BT_TICK \ Y = alarm: carry set in the step in which it ends
  clc
  lda BT_ALOOT,y
  beq no
  sbc #0               \ carry is clear: 1 less
  sta BT_ALOOT,y
  sec
  beq no
  clc
no: rts
END-CODE
CODE BT_NEXT_KIND ( -- kind ) \ next nonempty count, or 39
  ldy BT_KIND
l: cpy #39
  bcs found
  lda BT_LEFT,y
  bne found
  iny
  bne l
found: dex
  dex
  sty 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE BT_LIST_FOR ( row -- )
  ldy 0,x
  inx
  inx
  jmp BT_LIST
END-CODE
: BT-LINES ( mask -- ) BT_DIRTY C@ OR BT_DIRTY C! ;
: BT-PHASE! ( phase -- ) BT_PHASE C! F BT-LINES ;
: BT-ROW-DIRTY ( row -- ) IF 4 ELSE 2 THEN BT-LINES ;
: BT-LAST-PAGE ( row -- )
  BEGIN
    DUP BT_LIST_FOR
    DUP BT_PAGE + C@ 5 * 5 + OVER BT_N + C@ U< WHILE
    DUP BT_PAGE + DUP C@ 1+ FF AND DUP ROT C! 0= IF DROP EXIT THEN
  REPEAT DROP ;
: BT_PICTURE
  BT_PHASE C@ 2 U< 0= IF
    BT_NEXT_KIND DUP 27 U< 0= IF 4 BT-PHASE! THEN
    DUP BT_KIND C!
    DUP F U< 0= BT_PHASE C@ 2 = AND IF 3 BT-PHASE! THEN
    DUP 27 U< IF
      DUP BT_LEFT + DUP C@ 1- SWAP C!
      DUP BT_SHOWN + DUP C@ 1+ SWAP C!
      F U< IF 0 ELSE 1 THEN DUP BT-LAST-PAGE BT-ROW-DIRTY
    ELSE DROP THEN
  THEN
  BT_PHASE C@ 4 = 0= IF BT_HURRY C@ IF 1 ELSE 3 THEN BT_ALOOT C! THEN ;
: BT-TURN-PAGE ( row -- )
  DUP BT_N + C@ DUP 6 U< IF 2DROP EXIT THEN
  OVER BT_PAGE + DUP C@ 1+ FF AND DUP ROT C!
  5 * SWAP U< 0= IF DUP BT_PAGE + 0 SWAP C! THEN
  DUP BT_LIST_FOR BT-ROW-DIRTY ;
: BT_PAGES
  BT_PHASE C@ 4 = IF
    BT_PAGETIME C@ 1+ FF AND DUP BT_PAGETIME C!
    3C U< 0= IF 0 BT_PAGETIME C! 1 BT-TURN-PAGE 0 BT-TURN-PAGE THEN
  THEN ;
CODE BT_WALKS
  .fast BETWEEN-WALKS ending-between.fth rts
END-CODE
CODE BT_WALK \ oPDummy
  .fast WALKS-OUT btwalk.fth rts   \ the rule: forth/stitch/btwalk.fth
END-CODE
CODE BT_NUM \ A and Y, the high byte
  sta BT_NUMBER
  sty BT_NUMBER+1
  lda #0
  sta BT_NUMBER+2
  rts
END-CODE
CODE BT_HUNDRED
  lda #100
  ldy #0
  jmp BT_NUM
END-CODE
CODE BT_UP \ BT_NUMBER more, but not more than he has or than is needed
  lda #$62
  jsr BT_ADD
  lda #$02
  jsr BT_MIN
  lda #$32
  jsr BT_MIN
  lda #$80
  jmp BT_MARK
END-CODE
CODE BT_DOWN
  lda #$62
  jsr BT_SUB
  lda #$80
  jmp BT_MARK
END-CODE
CODE BT_KEYS \ oTransition, step
  .fast ROOM-KEYS room.fth rts   \ the rule: forth/stitch/room.fth
END-CODE
CODE BT_GIVES \ give the donation, carry set if it covers what is owed
  lda #$20
  jsr BT_SUB
  lda #8
  jsr BT_MARK
  lda #$23
  jsr BT_LESS
  php
  lda #$25
  jsr BT_ADD
  lda #$23
  jsr BT_SUB
  plp
  rts
END-CODE
BT_DONATE 2 + CONSTANT BT_DONATE_HIGH
GIVENS 2 + CONSTANT BT_GIVEN_HIGH
CODE BT_PAYS
  .fast BETWEEN-PAYS ending-between.fth rts
END-CODE
CODE BT_TALKS \ oTunnelMan
  .fast ROOM-TALKS room.fth rts   \ the rule: forth/stitch/room.fth
END-CODE
CODE BT_IMAGES
  .fast BETWEEN-IMAGES ending-between.fth rts
END-CODE
CODE BT_TICK? ( alarm -- ended? )
  ldy 0,x
  jsr BT_TICK
  lda #0
  sbc #0
  eor #$FF
  sta 0,x
  sta 1,x
  rts
END-CODE
: BT-NEXT-PHASE
  BT_PHASE C@ 1+ FF AND DUP BT-PHASE!
  2 U< IF BT_HURRY C@ IF 1 ELSE 1E THEN BT_APHASE C! THEN ;
CODE BT_KISS_SOUND
  lda #$16
  jmp BT_SOUND
END-CODE
: BT_STEP
  0 BT_TICK? IF BT_PICTURE THEN
  3 BT_TICK? DROP
  1 BT_TICK? IF BT-NEXT-PHASE THEN
  2 BT_TICK? IF BT_WALKS THEN
  BT_WALK BT_KEYS
  BT_DAMSEL C@ 2 = BT_DIMAGE C@ E = AND IF
    1E BT_HEART C! B0 BT_HEARTY C! BT_KISS_SOUND
  THEN
  BT_HEART C@ IF BT_HEARTY C@ 1- BT_HEARTY C! THEN
  BT_TALKS BT_IMAGES BT_PAGES ;

\ --- letters: FF cream ---
CODE BT_FIND_SPEECH ( line -- address length ) \ zero length if no record matches
  lda 0,x
  sta BT_S
  lda #<BT_SPEECH
  sta PTR
  lda #>BT_SPEECH
  sta PTR+1
l: ldy #2
  lda (PTR),y
  beq out
  sta TEMP
  dey
  lda (PTR),y
  cmp BT_S
  bne next
  dey
  lda (PTR),y
  cmp BT_TALK
  beq found
next: lda TEMP
  clc
  adc #3
  adc PTR
  sta PTR
  bcc l
  inc PTR+1
  bne l
out: lda #0
  beq length
found: lda TEMP
length: dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  clc
  lda PTR
  adc #3
  sta 2,x
  lda PTR+1
  adc #0
  sta 3,x
  rts
END-CODE
: BT_SAYS ( line -- )
  BT_FIND_SPEECH DUP IF
    BT_TALK C@ FF = BT_DAMSEL C@ 3 = 0= AND IF 2DROP EXIT THEN
    DUP 20 SWAP - HALF FF LN_TEXT
  ELSE 2DROP THEN ;
: BT_NTH ( i -- n )
  BT_ICON + C@ DUP C>S 0< IF DROP 0 ELSE BT_SHOWN + C@ THEN ;
: PHASE BT_PHASE C@ ;
: WHITE ( col -- ) FF LN-OVER ;
: SLASH  20 PUTC 2F PUTC 20 PUTC ;
: BT-NUMBERS ( place -- )
  E BEGIN
    OVER BT_NTH DUP IF PUT16 DUP WHITE ELSE DROP THEN
    SWAP 1 + SWAP 4 + DUP 22 = UNTIL DROP DROP ;
: BT-NONE  S" NONE" C FF LN_TEXT ;
: BT-ASKS ( line -- )
  DUP 5 = IF
    BT_OWED PUTNUM 18 HUDN C@ - HALF BT_COL C! S" I NEED $" BT_COL C@ FF LN_TEXT BT_COL C@ 8 + WHITE THEN
  7 = IF S" DONATE: " BT_COL C@ FF LN_TEXT BT_DONATE PUTNUM BT_COL C@ 8 + FF LN-OVER THEN ;
: BT-LINE ( 0-7 -- )
  DUP DUP 4 < IF DUP + 7 + ELSE 15 + THEN LN_ROW
  DUP 4 < IF S" =" A FF LN_TEXT THEN
  DUP 0= IF PHASE IF LMIN PUTTIME SLASH GMIN PUTTIME C WHITE THEN THEN
  DUP 1 = IF BT_N C@ IF 0 BT-NUMBERS ELSE PHASE 2 > IF BT-NONE THEN THEN THEN
  DUP 2 = IF BT_N 1 + C@ IF 5 BT-NUMBERS ELSE PHASE 4 = IF BT-NONE THEN THEN THEN
  DUP 3 = IF PHASE 4 = IF 24 PUTC BT_COUNTED PUTNUM SLASH 24 PUTC MONEY PUTNUM C WHITE THEN THEN
  DUP 3 > IF DUP BT_SAYS BT_TALK C@ 2 = IF BT-ASKS ELSE DROP THEN ELSE DROP THEN ;
CODE BT_FIRST ( -- line ) \ the first dirty one, no longer dirty then; FF none, or the last is still on its way
  dex
  dex
  lda #0
  sta 1,x
  lda TL_ROWGO
  bne no
  ldy #0
  lda BT_DIRTY
  beq no
l: lsr a
  bcs found
  iny
  bne l
found: sty 0,x
  lda BT_DIRTY         \ away with the lowest bit
  sec
  sbc #1
  and BT_DIRTY
  sta BT_DIRTY
  rts
no: lda #$FF
  sta 0,x
  rts
END-CODE
: BT-WRITE  BT_FIRST DUP FF = IF DROP ELSE BT-LINE 1 TL_ROWGO C! THEN ;

\ --- sprites ---
CODE BT_PUT \ A = picture, BT_PX and BT_PY its place, X = place in OAM
  asl a
  tay
  lda HHERO
  clc
  adc #$A0
  sta PTR+1
  lda #0
  sta PTR
  lda (PTR),y
  sta TEMP
  iny
  lda (PTR),y
  sta PTR+1
  lda TEMP
  sta PTR
  ldy #0
  lda (PTR),y
  beq done
  sta TEMP
l: iny
  lda (PTR),y
  clc
  adc BT_PY
  sta OAM,x
  iny
  lda (PTR),y
  sta OAM+1,x
  iny
  lda (PTR),y
  sta OAM+2,x
  iny
  lda (PTR),y
  bmi left
  clc
  adc BT_PX
  bcc on
out: lda #$F8          \ over an edge
  sta OAM,x
  bne next
left: clc
  adc BT_PX
  bcc out
on: sta OAM+3,x
next: inx
  inx
  inx
  inx
  dec TEMP
  bne l
done:
  rts
END-CODE
CODE HE_PUTS \ A = picture; GTMP = the next place in OAM
  ldx GTMP
  jsr BT_PUT
  stx GTMP
  rts
END-CODE
CODE BT_HERO \ X = place in OAM
  stx GTMP
  .fast HERO-SHOWN bthero.fth ldx GTMP   \ the rule: forth/stitch/bthero.fth
  rts
END-CODE
CODE BT_DRAW ( turn -- ) \ in every other picture the counted ones the other way round: too many on a line flicker
  lda 0,x
  sta BT_S+1
  inx
  inx
  stx TL_X
  lda #BT_PICTURE_BANK
  sta $5115
  ldx #0
  stx TL_OAM
  stx BT_DAMS_FRAME
  jsr BT_HERO
  .fast ROOM-FIGURES ending-figures.fth ldy #0
  lda BT_S+1
  beq first
  ldy #9
first: sty BT_S
icon: ldy BT_S
  lda BT_ICON,y
  bmi next
  pha
  tya
  ldy #75
  cmp #5
  bcc loot
  sbc #5
  ldy #83
loot: sty BT_PY
  .rep 5
  asl a
  .end
  adc #96
  cpy #75
  bne put              \ killed ones have their corner here, loot its middle
  adc #7               \ and the carry
put: sta BT_PX
  pla
  jsr BT_PUT
next: lda BT_S+1
  beq up
  dec BT_S
  bpl icon
  bmi hide
up: inc BT_S
  lda BT_S
  cmp #10
  bne icon
hide: lda #$F8
h: sta OAM,x
  inx
  inx
  inx
  inx
  bne h
  lda #$81
  sta $5115
  lda #1
  sta TL_OAM
  ldx TL_X
  rts
END-CODE

\ --- the room ---
: BT_HOLDS \ -> BT_HOLD
  ['] BT_HANDS 2 + BEGIN
    DUP C@ DUP WHILE
      CARRY C@ = IF 1+ C@ DUP 0= IF DROP FF THEN BT_HOLD C! EXIT THEN
      2 +
  REPEAT 2DROP FF BT_HOLD C! ;
CODE BT_PRICES
  .byte $A1 $86 1 $41 $0D 3 $E1 $93 4  \ 100001, 200001, 300001
END-CODE
: BT_PRICE ( tunnel -- )
  DUP DUP + + ['] BT_PRICES 2 + +
  DUP @ GIVENS @ - BT_OWED !
  DUP @ GIVENS @ U< 1 AND SWAP 2 + C@ SWAP - GIVENS 2 + C@ - BT_OWED 2 + C! ;
: BT_MANCOMES \ after 4, 8, 12, if it is his turn. The first time he only starts to dig
  FF BT_TALK C!
  BT_LEVEL C@ DUP 3 AND IF DROP EXIT THEN
  HALF HALF 1- DUP 3 U< OVER TUNNELS C@ = AND 0= IF DROP EXIT THEN
  GIVENS @ GIVENS 2 + C@ OR IF BT_PRICE 0 BT_TALK C! ELSE DROP 1 GIVENS C! THEN ;
: BT_LISTS 0 BT_LIST_FOR 1 BT_LIST_FOR ;
: BT-DAMSEL-LIGHT
  BT_DAM_ATTRIBUTE DUP 5ED2 C! DUP 5ED3 C! DUP 5EF2 C! 5EF3 C! ;
CODE BT_MAN_LIGHT \ four tiles behind the body sprites
  lda #BT_MAN_ATTRIBUTE
  sta $5EC8
  sta $5EC9
  sta $5EE8
  sta $5EE9
  lda #$22
  sta $2006
  lda #$C8
  sta $2006
  lda #BT_MAN_TILE
  sta $2007
  lda #BT_MAN_TILE+1
  sta $2007
  lda #$22
  sta $2006
  lda #$E8
  sta $2006
  lda #BT_MAN_TILE+2
  sta $2007
  lda #BT_MAN_TILE+3
  sta $2007
  rts
END-CODE
CODE BT_LIGHT_PALETTE
  lda #3
  jmp TL_COLOURS
END-CODE
: BT_LIGHT
  2 5104 C!
  HHERO C@ 1 = 0= BT_DAMSEL C@ 0<> AND IF BT-DAMSEL-LIGHT THEN
  BT_TALK C@ C>S 0< 0= IF BT_MAN_LIGHT THEN
  BT_LIGHT_PALETTE ;
CODE BT_WIPE \ 6600-680F: the light's and others' in the levels, who take it as empty. But a map of more than 36 rows ends at 66E3, level 16's at 6905
  lda GEN_ROWS
  cmp #55
  beq e
  ldy #0
  cmp #37
  bcc few
  ldy #$E4
few: lda #0
l: sta $6600,y
  iny
  bne l
m: sta $6700,y
  iny
  bne m
  ldy #15
n: sta $6800,y
  dey
  bpl n
e: rts
END-CODE
: BT-DRAW  0 BT_DRAW BT-WRITE ;
: BT-STEP
  X_TAKE_PAD COLD_BANK WITH-BANK TL_EDGES
  BT_STEP
  WISH @ IF 2 BT_EVENT C! THEN
  BT_EVENT C@ 0= IF BT-DRAW THEN ;
CODE BT_SHARED \ zero page that the generators use too
  .byte PTR PTR+1 DEST DEST+1 XS PAD $F0 $F1 $F2 $F3 $F4 $F5
END-CODE
CODE BT_ASIDE \ the interrupted program's zero page, bank and data stack make room
  inc BT_BUSY
  ldy #11
l: ldx BT_SHARED,y
  lda 0,x
  sta BT_KEPT,y
  dey
  bpl l
  lda MOBS_HOME
  sta BT_HOME
  lda #BETWEEN_BANK
  sta MOBS_HOME
  lda BT_PAD
  sta PAD
  ldx #BT_STACK
  rts
END-CODE
CODE BT_BACK \ and come back
  lda PAD
  sta BT_PAD
  lda BT_HOME
  sta MOBS_HOME
  ldy #11
l: ldx BT_SHARED,y
  lda BT_KEPT,y
  sta 0,x
  dey
  bpl l
  lda BT_EVENT         \ not 0: that was the last step
  sta BT_BUSY
  rts
END-CODE
: BT-TURNS \ called at the end of the interrupt: one of the two pictures of a step. If it takes longer than a picture, the next follows at once.
  BEGIN
    TICKS C@ BT_BEGAN C! PADS
    BT_SECOND C@ IF 0 BT_SECOND C! 1 BT_DRAW BT-WRITE ELSE 1 BT_SECOND C! BT-STEP THEN
  BT_EVENT C@ TICKS C@ BT_BEGAN C@ = OR UNTIL ;
CODE BT_CALL
  jsr BT_ASIDE
  dex
  dex
  lda BT_LIVES
  sta 0,x
  lda BT_LIVES+1
  sta 1,x
  jsr $F29C            \ VM run: BT_LIVES holds a threaded xt
  jmp BT_BACK
END-CODE
CODE BT_HOOK \ runs at TL_NMI
  lda TL_OAM
  beq nosprites
  lda #0
  sta TL_OAM
  sta $2003
  lda #2
  sta $4014
nosprites: lda #0
  sta OAMREADY
  bit $2002
  lda TL_PALGO
  beq nocolours
  lda #$3F
  sta $2006
  lda #0
  sta $2006
  sta TL_PALGO
  tax
colour: lda TL_NOW,x
  sta $2007
  inx
  cpx #32
  bne colour
  beq scroll
nocolours: lda TL_ROWGO
  beq damsel
  jsr LN_SENDS
  bne scroll
damsel: lda BT_DAMS_FRAME
  beq done
  lda #BETWEEN_BANK    \ any bank can be there now
  sta $5116
  lda BT_DAMS_FRAME
  jsr BT_DAMS_BACK
  lda MAPPER_BANK
  sta $5116
scroll: lda #$3F
  sta $2006
  lda #0
  sta $2006
  sta $2006
  sta $2006
  sta $2005
  sta $2005
done: jsr A_EVERY_PICTURE
  lda BT_BUSY
  bne out
  lda MAPPER_BANK
  pha
  lda #BETWEEN_BANK
  sta MAPPER_BANK
  sta $5116
  jsr BT_CALL
  pla
  sta MAPPER_BANK
  sta $5116
out: rts
END-CODE
CODE BT_COPIES
  ldy #$90
h: lda BT_HOOK-1,y
  sta TL_NMI-1,y
  dey
  bne h
  jmp LN_COPIES
END-CODE
: BT-SHOW \ the room; then he comes in
  1 BT_BUSY C! ['] BT-TURNS BT_LIVES !
  BT_CLEAR CLOCK ADD-KILLS ADD-SAVES BT_COUNTS HLEVEL C@ BT_LEVEL C! BT_MANCOMES BT_HOLDS
  8 BT_X C! A BT_ALOOT C! 1E BT_APHASE C! 3 BT_SPRITE C! BT_LEFT B + C@ IF 1 BT_DAMSEL C! THEN
  BT_LISTS
  0 LOADMASK ! WAIT-TICK TL_OFF 0 OAMREADY C! BT_COPIES SPRITE-WINDOW-ON
  HLEVEL C@ 1 - HALF HALF 3 AND DUP BT_TILES 1 + DUP SCREEN_LOAD LN_FROM
  0 HUDN C! 4 LN_ROW S" LEVEL " 3 FF LN_TEXT BT_LEVEL C@ PUT16 HUDN C@ 9 + BT_COL C! 9 FF LN-OVER S"  COMPLETED!" BT_COL C@ FF LN_TEXT LN_NOW
  E LN_ROW S"             " 12 FF LN_TEXT LN_NOW
  0 BEGIN DUP BT-LINE LN_NOW 1 + DUP 4 = UNTIL DROP
  BT_LIGHT 0 BT_DRAW TL_ON
  TL-FADE-TWO TL-FADE-IN TL-FADE-TWO TL-FADE-IN TL-FADE-TWO TL-FADE-IN TL-FADE-TWO
  0 BT_SPRITE C! FF IN C! PADS TL_EDGES PAD C@ BT_PAD C!
  BT-DRAW 1 BT_SECOND C! 0 BT_BUSY C! ;
SHOW
: BT-GO
  BEGIN BT_EVENT C@ UNTIL
  BT_PAD C@ PAD C!     \ what is held now is not pressed anew in the next level
  BT_DAMSEL C@ BT_EVENT C@ 1 = AND IF LIFE C@ 1 + 63 MIN LIFE C! THEN ;
: BT-LEAVE
  1 TL_DARK TL-FADE-TWO 2 TL_DARK TL-FADE-TWO 3 TL_DARK TL-FADE-TWO 4 TL_DARK
  0 LOADMASK ! WAIT-TICK WAIT-TICK A_EVERY_PICTURE 2 - NMI-HOOK! BT_WIPE ;
LIST: BETWEEN-MAIN ( n -- )
  BETWEEN_BANK MOBS_HOME C!
  1 = IF BT-SHOW ELSE BT-GO BT-LEAVE THEN
  START_BANK MOBS_HOME C! ;
: MAIN HOME BETWEEN-MAIN ; \ only for tools/cross.js
DECIMAL
