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
CODE BT_PICTURE \ oTransition, alarm 0: one more
  lda BT_PHASE
  cmp #2
  bcc again
  ldy BT_KIND
l: cpy #39
  bcs none
  lda BT_LEFT,y
  bne one
  iny
  bne l
none: lda #4
  jsr BT_TOPHASE
one: sty BT_KIND
  cpy #15
  bcc count
  lda BT_PHASE
  cmp #2
  bne count
  lda #3
  jsr BT_TOPHASE
count: cpy #39
  bcs again
  lda BT_LEFT,y
  sec
  sbc #1
  sta BT_LEFT,y
  lda BT_SHOWN,y
  adc #0               \ carry is set
  sta BT_SHOWN,y
  lda #0
  cpy #15
  rol a
  tay
  pha
fit: jsr BT_LIST       \ the page on which the last kind is
  lda BT_PAGE,y
  asl a
  asl a
  adc BT_PAGE,y
  adc #5
  cmp BT_N,y
  bcs fits
  lda BT_PAGE,y
  adc #1               \ carry is clear
  sta BT_PAGE,y
  bne fit
fits: pla
  asl a
  bne kills
  lda #2
  bne mark
kills: lda #4
mark: jsr BT_MARK
again: lda BT_PHASE
  cmp #4
  beq end
  ldy #3
  lda BT_HURRY
  beq put
  ldy #1
put: sty BT_ALOOT
end: rts
END-CODE
CODE BT_PAGES \ more than five kinds: the pages in turn, two seconds each
  lda BT_PHASE
  cmp #4
  bne no
  inc BT_PAGETIME
  lda BT_PAGETIME
  cmp #60
  bcc no
  lda #0
  sta BT_PAGETIME
  ldy #1
row: lda BT_N,y
  cmp #6
  bcc next
  lda BT_PAGE,y
  adc #0               \ carry is set
  sta BT_PAGE,y
  asl a
  asl a
  adc BT_PAGE,y
  cmp BT_N,y
  bcc turned
  lda #0
  sta BT_PAGE,y
turned: jsr BT_LIST
  tya
  asl a
  bne kills
  lda #2
  bne mark
kills: lda #4
mark: jsr BT_MARK
next: dey
  bpl row
no: rts
END-CODE
CODE BT_WALKS
  lda #0
  sta BT_STOPPED
  ldy BT_SPRITE
  cpy #3
  beq no
  sta BT_SPRITE
no: rts
END-CODE
CODE BT_WALK \ oPDummy
  lda BT_STOPPED
  bne out
  lda BT_SPRITE
  cmp #3
  beq out
  lda BT_DAMSEL
  cmp #1
  bne man
  lda BT_X
  sec
  sbc #138
  cmp #16
  bcs man
  lda #2
  sta BT_DAMSEL
  lda #30
  sta BT_AWALK
  bne stop
man: lda BT_TALK
  bne go
  lda BT_X
  sec
  sbc #58
  cmp #16
  bcs go
  lda #1
  jsr BT_TOTALK
stop: lda #1
  sta BT_STOPPED
  sta BT_SPRITE
out: rts
go: lda BT_X
  cmp #248
  bcs door
  adc #2
  sta BT_X
  rts
door: lda BT_SPRITE
  cmp #2
  beq out
  lda #2
  sta BT_SPRITE
  lda #$1C             \ steps
  jmp BT_SOUND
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
  lda NEWDOWN
  and #$50
  beq nobutton
  lda BT_PHASE
  cmp #4
  bne hurry
  lda #$41
  jsr BT_LESS
  bcc hurry
  lda BT_TALK          \ 3, 4, 5, or FF
  cmp #3
  bcc hurry
  lda #1
  sta BT_EVENT
  bne nobutton
hurry: lda #1
  sta BT_HURRY
nobutton: lda BT_TALK
  bmi money
  lda NEWDOWN
  and #$0C
  beq money
  pha
  jsr BT_HUNDRED
  pla
  and #8
  beq down
  jsr BT_UP
  jmp money
down: jsr BT_DOWN
money: lda BT_PHASE
  cmp #4
  bne out
  lda #$41
  jsr BT_LESS
  bcs out
  lda BT_HURRY
  bne all
  jsr BT_HUNDRED
  lda #$64
  jsr BT_ADD
  lda #$14
  jsr BT_MIN
  jmp mark
all: lda #$14
  jsr BT_COPY
mark: lda #8
  jmp BT_MARK
out: rts
END-CODE
CODE BT_PAYS
  lda BT_DONATE
  ora BT_DONATE+1
  ora BT_DONATE+2
  bne gives
  lda #4
  bne say
gives: lda #$20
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
  bcs all
  lda #3
  bne say
all: inc TUNNELS
  lda #0
  sta GIVENS
  sta GIVENS+1
  sta GIVENS+2
  lda #5
say: jsr BT_TOTALK
  jmp BT_WALKS
END-CODE
CODE BT_TALKS \ oTunnelMan
  lda BT_TALK
  bmi out
  lda NEWDOWN
  and #$40
  beq asks
  ldy BT_TALK
  dey
  bne two
  lda #2
  jsr BT_TOTALK
  bne asks
two: dey
  bne asks
  jsr BT_PAYS
asks: lda BT_TALK
  cmp #2
  bne out
  ldy #0
  lda IN
  and #$0C
  beq way
  iny
  and #8
  bne way
  ldy #$FF
way: cpy BT_WAY
  beq same
  sty BT_WAY
  lda #0
  sta BT_WAIT
  sta BT_HELD
same: tya
  beq out
  inc BT_HELD
  bne held
  dec BT_HELD
held: lda BT_WAIT
  cmp #20
  bcs fast
  inc BT_WAIT
out: rts
fast: jsr BT_HUNDRED
  lda BT_HELD
  cmp #101
  bcc by
  lda #$E8             \ 1000
  ldy #3
  jsr BT_NUM
by: lda BT_WAY
  bmi down
  jmp BT_UP
down: jmp BT_DOWN
END-CODE
CODE BT_IMAGES \ the next pictures
  inc BT_CAPE
  lda BT_CAPE
  cmp #5
  bcc c
  lda #0
  sta BT_CAPE
c: ldy BT_SPRITE
  dey
  beq damsel           \ he stands: that is one picture
  bpl exits
  inc BT_IMAGE
  lda BT_IMAGE
  cmp #6
  bcc damsel
  sbc #6
  sta BT_IMAGE
  jmp damsel
exits: dey
  bne damsel
  inc BT_IMAGE
  lda BT_IMAGE
  cmp #16
  bcc damsel
  lda #3
  sta BT_SPRITE
damsel: inc BT_DIMAGE
  lda BT_DAMSEL
  cmp #2
  beq kiss
  lda BT_DIMAGE
  and #1
  sta BT_DIMAGE
  rts
kiss: lda BT_DIMAGE
  cmp #20
  bcc out
  sbc #20
  sta BT_DIMAGE
  lda #3
  sta BT_DAMSEL
  lda #$40
  ora BT_DIRTY
  sta BT_DIRTY
out: rts
END-CODE
CODE BT_STEP
  ldy #0
  jsr BT_TICK
  bcc noloot
  jsr BT_PICTURE
noloot: ldy #3         \ the heart goes
  jsr BT_TICK
  ldy #1
  jsr BT_TICK
  bcc nophase
  lda BT_PHASE
  adc #0               \ carry is set
  jsr BT_TOPHASE
  lda BT_PHASE
  cmp #2
  bcs nophase
  ldy #30
  lda BT_HURRY
  beq put
  ldy #1
put: sty BT_APHASE
nophase: ldy #2
  jsr BT_TICK
  bcc nowalk
  jsr BT_WALKS
nowalk: jsr BT_WALK
  jsr BT_KEYS
  lda BT_DAMSEL
  cmp #2
  bne nokiss
  lda BT_DIMAGE
  cmp #14
  bne nokiss
  lda #30
  sta BT_HEART
  lda #176
  sta BT_HEARTY
  lda #$16
  jsr BT_SOUND
nokiss: lda BT_HEART
  beq noheart
  dec BT_HEARTY
noheart: jsr BT_TALKS
  jsr BT_IMAGES
  jmp BT_PAGES
END-CODE

\ --- letters: FF cream ---
CODE BT_SAYS ( line -- ) \ what of BT_SPEECH belongs to this line now, in its middle: BT_TALK, line, length, letters
  lda 0,x
  inx
  inx
  sta BT_S
  stx TL_X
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
  bne next
  cmp #$FF             \ MY HERO!
  bne say
  lda BT_DAMSEL
  cmp #3
  bne out
say: sec
  lda #32
  sbc TEMP
  lsr a
  tax
  ldy #3
c: lda (PTR),y
  sta TL_ROW,x
  lda #$FF
  sta TL_ROW+32,x
  inx
  iny
  dec TEMP
  bne c
out: ldx TL_X
  rts
next: lda TEMP
  clc
  adc #3
  adc PTR
  sta PTR
  bcc l
  inc PTR+1
  bne l
END-CODE
CODE BT_NTH ( i -- n ) \ number at this place, 0 none
  ldy 0,x
  lda BT_ICON,y
  bmi none
  tay
  lda BT_SHOWN,y
  bne put
none: lda #0
put: sta 0,x
  rts
END-CODE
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
CODE BT_HERO \ X = place in OAM
  lda #184
  sta BT_PY
  lda BT_X
  sta BT_PX
  ldy BT_SPRITE
  cpy #2
  bcc walks
  bne gone
  lda H_GEAR_LO        \ through the door: they are on his back
  and #HG_JET
  beq nojet
  lda #BT_JETBACK
  jsr BT_PUT
nojet: lda H_GEAR_LO
  and #HG_CAPE
  beq nocape
  lda #188
  sta BT_PY
  lda #BT_CAPEBACK
  jsr BT_PUT
  lda #184
  sta BT_PY
nocape: lda #BT_EXIT
  clc
  adc BT_IMAGE
  jmp BT_PUT
gone: rts
walks: lda BT_HOLD
  bmi nothing
  lda BT_X
  adc #4               \ carry is clear
  sta BT_PX
  lda #186
  sta BT_PY
  lda BT_HOLD
  jsr BT_PUT
  lda BT_X
  sta BT_PX
  lda #184
  sta BT_PY
nothing: lda #BT_STAND
  ldy BT_TALK
  bmi stand
  lda #BT_STAND_QUIET
stand:
  ldy BT_SPRITE
  bne he
  cmp #BT_STAND_QUIET
  beq quiet
  lda #BT_RUN
  bne stride
quiet: lda #BT_RUN_QUIET
stride:
  clc
  adc BT_IMAGE
he: jsr BT_PUT
  lda BT_DAMSEL
  beq equipment
  lda BT_TALK
  bpl gone
equipment:
  sec
  lda BT_X
  sbc #4
  sta BT_PX
  lda H_GEAR_LO
  and #HG_JET
  beq nojet2
  lda #183
  sta BT_PY
  lda #BT_JET
  jsr BT_PUT
nojet2: lda H_GEAR_LO
  and #HG_CAPE
  beq gone
  lda #182
  sta BT_PY
  lda #BT_CAPEDOWN
  ldy BT_SPRITE
  bne cape
  lda #BT_CAPES
  clc
  adc BT_CAPE
cape: jmp BT_PUT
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
  lda BT_HEART
  beq noheart
  lda #144
  sta BT_PX
  lda BT_HEARTY
  sta BT_PY
  lda BT_HEART
  and #1
  clc
  adc #BT_HEARTS
  jsr BT_PUT
noheart: lda #184
  sta BT_PY
  lda BT_DAMSEL
  beq nodamsel
  lda #152
  sta BT_PX
  ldy BT_DAMSEL
  lda #1
  sta BT_DAMS_FRAME
  lda #BT_WAITS
  cpy #2
  bne waits
  lda BT_DIMAGE
  lsr a
  pha
  clc
  adc #2
  sta BT_DAMS_FRAME
  pla
  clc
  adc #BT_KISS
waits: ldy HHERO
  cpy #1
  bne partner
  ldy #0
  sty BT_DAMS_FRAME
partner: jsr BT_PUT
nodamsel: lda BT_TALK
  bmi noman
  lda #72
  sta BT_PX
  lda #BT_MAN
  ldy BT_HEART
  beq putman
  lda #BT_MAN_QUIET
putman:
  jsr BT_PUT
noman: ldy #0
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
CODE BT_HOLDS \ -> BT_HOLD
  ldy #0
l: lda BT_HANDS,y
  beq none
  cmp CARRY
  beq found
  iny
  iny
  bne l
found: lda BT_HANDS+1,y
  bne set
none: lda #$FF
set: sta BT_HOLD
  rts
END-CODE
CODE BT_MANCOMES \ the tunnel man after 4, 8, 12, if it is his turn. The first time he only starts to dig
  lda #$FF
  sta BT_TALK
  lda BT_LEVEL
  and #3
  bne no
  lda BT_LEVEL
  lsr a
  lsr a
  tay
  dey
  cpy #3
  bcs no
  cpy TUNNELS
  bne no
  lda GIVENS
  ora GIVENS+1
  ora GIVENS+2
  bne comes
  inc GIVENS
no: rts
comes: sec
  lda low,y
  sbc GIVENS
  sta BT_OWED
  lda middle,y
  sbc GIVENS+1
  sta BT_OWED+1
  lda high,y
  sbc GIVENS+2
  sta BT_OWED+2
  lda #0
  sta BT_TALK
  rts
low: .byte $A1 $41 $E1     \ 100001, 200001, 300001
middle: .byte $86 $0D $93
high: .byte 1 3 4
END-CODE
CODE BT_LISTS
  ldy #0
  jsr BT_LIST
  ldy #1
  jmp BT_LIST
END-CODE
CODE BT_LIGHT
  lda #2
  sta $5104
  lda HHERO
  cmp #1
  beq man
  lda BT_DAMSEL
  beq man
  lda #BT_DAM_ATTRIBUTE
  sta $5ED2
  sta $5ED3
  sta $5EF2
  sta $5EF3
man:
  lda BT_TALK
  bmi light
  \ Four background tiles at x64, y176, behind the body sprites.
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
light:
  lda #3
  jmp TL_COLOURS
END-CODE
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
  BT_ASIDE             \ an interrupt that comes meanwhile only shows and plays
  BEGIN
    TICKS C@ BT_BEGAN C! PADS
    BT_SECOND C@ IF 0 BT_SECOND C! 1 BT_DRAW BT-WRITE ELSE 1 BT_SECOND C! BT-STEP THEN
  BT_EVENT C@ TICKS C@ BT_BEGAN C@ = OR UNTIL
  BT_BACK ;
CODE BT_CALL
  jmp (BT_LIVES)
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
  1 BT_BUSY C! ['] BT-TURNS 2 + BT_LIVES !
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
: BETWEEN-MAIN ( n -- )
  BETWEEN_BANK MOBS_HOME C!
  1 = IF BT-SHOW ELSE BT-GO BT-LEAVE THEN
  START_BANK MOBS_HOME C! ;
: MAIN HOME BETWEEN-MAIN ; \ only for tools/cross.js
DECIMAL
