\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ scores.fth: the room of the scores (oHighscores, oButtonHighscore, oPushBlock, the hero of room.fth), 30 steps a second. The rules are createScores
\ in reference/front.js, player/test/scores.js compares. A bank of its own, 85, with save.fth: forth/title.sh. Pictures: forth/tools/score-pack.js.
\ SCORES-MAIN ( n -- ), door at DFFD. The caller has called CURTAIN. START_BANK is mapped again at the end.
\   0 the room, until he leaves it or a test has set WISH    1 the battery into RAM    2 a game is over: he died    3 he won
HEX
HIDE
6600 CONSTANT SC_EVENT   \ 1 he goes, 2 a test has set WISH
6601 CONSTANT SC_PUSHED
6602 CONSTANT SC_COUNTER \ steps until the button works
6603 CONSTANT SC_SHAKE
6604 CONSTANT SC_ODD
6605 CONSTANT SC_SCROLL
6606 CONSTANT SC_EXIT    \ steps in the door
6607 CONSTANT SC_MASK    \ what shows: bits 0-4 the text of a place, 5 the time, 6 the warning
6608 CONSTANT SC_PRIZES  \ money, time, kills, saves: 0 none, 1 bronze, 2 silver, 3 gold
6616 CONSTANT SC_BX      \ where the block was
6618 CONSTANT SC_LINE
6619 CONSTANT SC_SEED
661A CONSTANT SC_CHANGE  \ going through the Damsel's door
66D0 CONSTANT SC_DIRTY   \ 30 lines
6700 CONSTANT SC_PAL     \ copy of SC_SENDPAL

\ --- the picture ---
CODE SC_SENDPAL \ runs in RAM in vblank. Y is zero on entry and return.
  sty TL_PALGO
  lda #$3F
  sta $2006
  sty $2006
l: lda TL_NOW,y
  sta $2007
  iny
  cpy #32
  bne l
  ldy #0
  rts
END-CODE
CODE SC_HOOK \ runs at TL_NMI
  lda TL_OAM
  beq nosprites
  lda #0
  sta TL_OAM
  sta $5130            \ the hero's tiles are in the first quarter of CHR, the room in the third
  jsr A_SPRITE_CHR_SEND
  lda #2
  sta $5130
  lda #TL_SPRITES
  sta $5127
  lda #SC_TILES4+3     \ the last one written counts for the first tiles of line 0
  sta $512B
  lda #0
  sta $2003
  lda #2
  sta $4014
nosprites: ldy #0
  sty OAMREADY
  bit $2002
  lda TL_PALGO
  beq nopal
  jsr SC_PAL
  beq noline
nopal: lda TL_ROWGO
  beq noline
  jsr LN_SENDS
  ldy #0
noline: lda #$3F
  sta $2006
  sty $2006
  sty $2006
  sty $2006
  sty $2005
  lda SC_SCROLL
  sta $2005
  jmp A_EVERY_PICTURE
END-CODE
CODE SC_COPIES
  ldy #$6F
h: lda SC_HOOK,y
  sta TL_NMI,y
  dey
  bpl h
  ldy #SC_HOOK-SC_SENDPAL-1
p: lda SC_SENDPAL,y
  sta SC_PAL,y
  dey
  bpl p
  jmp LN_COPIES
END-CODE
: SC_COLOURS ( darkness -- ) TL_TUNNEL_BODY FF TL_LEVEL C! TL_DARK ;
CODE SC_TILES
  lda #0
  sta $5130
  .rep 8
  lda SPRITE_CHR_NEXT+I
  sta $5120+I
  .end
  lda #2
  sta $5130
  lda #TL_SPRITES
  sta $5127
  .rep 4
  lda #SC_TILES4+I
  sta $5128+I
  .end
  rts
END-CODE

\ --- the room as the hero's code sees it: 16 x 15 cells, as scoresMap in front.js ---
CODE SC_MAP
  stx XSAVE
  lda #16
  sta COLS
  lda #15
  sta ROWS
  ldy #0
row: tya
  lsr a
  lsr a
  lsr a
  lsr a
  tax
  lda left,x
  sta TEMP
  lda right,x
  sta TEMP+1
  ldx #16
cell: asl TEMP+1
  rol TEMP
  lda #0
  bcc put
  lda #K_WALL
put: sta KIND,y
  iny
  dex
  bne cell
  cpy #240
  bne row
  lda #K_PUSHBLOCK
  sta KIND+$C5         \ 80,192
  lda #0
  sta OTYPE            \ no rope of the title room
  sta $7FFF            \ BL_ON of item-altar.fth: the idol has no boulder here
  ldx XSAVE
  jmp TL_STILL
left: .byte $FF $FF $8F $8F $CF $8F $9F $8F $CF $8F $9F $8F $E0 $FF $FF
right: .byte $FF $FF $FF $FF $FF $FF $FF $FF $FF $FF $FF $FF $0F $FF $FF
END-CODE
CODE SC_DOOR ( -- door ) \ 1 title, 2 changing room
  dex
  dex
  ldy #0
  sty 1,x
  lda H_X
  sec
  sbc #16
  cmp #16
  bcs change
  lda H_Y
  sec
  sbc #176
  cmp #16
  bcs no
  lda #24
  sta H_X
  iny
  bne no
change: lda SC_PRIZES+3
  cmp #3
  bne no
  lda NEWDOWN
  and #8
  beq no
  lda H_X
  sec
  sbc #48
  cmp #16
  bcs no
  lda H_Y
  sec
  sbc #144
  cmp #16
  bcs no
  lda #56
  sta H_X
  ldy #2
no: sty 0,x
  rts
END-CODE

\ --- lines ---
CODE SC_MARK ( first last -- ) \ to be written again: every second one from the first on
  ldy 2,x
l: lda #1
  sta SC_DIRTY,y
  iny
  iny
  tya
  cmp 0,x
  bcc l
  beq l
  inx
  inx
  inx
  inx
  rts
END-CODE
CODE SC_CUPS ( row -- ) \ and the button when it is down, over TL_ROW
  lda 0,x
  sta SC_LINE
  inx
  inx
  stx TL_X
  ldx #3
l: ldy SC_PRIZES,x
  beq next
  dey
  jsr thing
next: dex
  bpl l
  lda SC_PUSHED
  beq door
  ldy #3
  ldx #4
  jsr thing
door: lda SC_PRIZES+3
  cmp #3
  bne out
  ldy #5
  ldx #5
  jsr thing
out: ldx TL_X
  rts
thing: tya             \ the thing number Y of SC_THINGS at the place X, if this is one of its two lines
  asl a
  asl a
  sta TEMP
  lda SC_LINE
  sec
  sbc rows,x
  cmp #2
  bcs not
  asl a
  adc TEMP
  tay
  lda cols,x
  stx TEMP
  tax
  jsr one
  jsr one
  ldx TEMP
not: rts
one: tya
  clc
  adc #SC_THINGS
  sta TL_ROW,x
  lda SC_ATTRS,y
  sta TL_ROW+32,x
  inx
  iny
  rts
rows: .byte 4 8 12 16 24 18
cols: .byte 2 6 2 6 22 6
END-CODE
CODE SC_NEW \ NEW behind a number of SC_LINE
  stx TL_X
  lda SC_LINE
  sec
  sbc #6
  lsr a
  bcs out
  cmp #4
  bcs out
  tay
  lda bits,y
  and NEWS
  beq out
  ldy #1
l: tya
  clc
  adc #SC_THINGS+16
  sta TL_ROW+28,y
  lda SC_ATTRS+16,y
  sta TL_ROW+60,y
  dey
  bpl l
out: ldx TL_X
  rts
bits: .byte 1 2 4 8
END-CODE
CODE SC_SAYS \ the words of SC_LINE: line, column, length, colour, when, letters
  stx TL_X
  lda #<SC_TEXTS
  sta PTR
  lda #>SC_TEXTS
  sta PTR+1
l: ldy #0
  lda (PTR),y
  bmi out
  cmp SC_LINE
  bne next
  ldy #4
  lda (PTR),y
  and SC_MASK
  beq next
  ldy #1
  lda (PTR),y
  tax
  iny
  lda (PTR),y
  sta TEMP
  iny
  lda (PTR),y
  sta TEMP+1
  ldy #5
c: lda (PTR),y
  sta TL_ROW,x
  lda TEMP+1
  sta TL_ROW+32,x
  inx
  iny
  dec TEMP
  bne c
next: clc
  ldy #2
  lda (PTR),y
  adc #5
  adc PTR
  sta PTR
  bcc l
  inc PTR+1
  bne l
out: ldx TL_X
  rts
END-CODE
CODE SC_WHICH ( -- a | 0 ) \ the number in SC_LINE, of 2 bytes
  dex
  dex
  ldy #0
  sty 0,x
  sty 1,x
  lda SC_MASK
  lsr a
  bcc out
  ldy #4
l: lda lines,y
  cmp SC_LINE
  beq found
  dey
  bpl l
out: rts
found: lda places,y
  clc
  adc #<BESTS
  sta 0,x
  lda #>BESTS          \ all in one page
  sta 1,x
  rts
lines: .byte 8 10 16 18 20
places: .byte 5 7 9 11 13 \ in BESTS
END-CODE
CODE SC_TWODIGITS ( n -- ) \ 0-59
  lda 0,x
  inx
  inx
  ldy #$30
l: cmp #10
  bcc ones
  sbc #10
  iny
  bne l
ones: ora #$30
  pha
  tya
  ldy HUDN
  sta HUDBUF,y
  pla
  sta HUDBUF+1,y
  iny
  iny
  sty HUDN
  rts
END-CODE
CODE SC_MINUTES ( seconds -- s m )
  dex
  dex
  ldy #0
  sty 0,x
  sty 1,x
l: lda 2,x
  sec
  sbc #60
  tay
  lda 3,x
  sbc #0
  bcc out
  sta 3,x
  sty 2,x
  inc 0,x
  bne l
  inc 1,x
  bne l
out: rts
END-CODE
: SC-LINE ( row -- )
  DUP LN_ROW SC_CUPS SC_SAYS SC_NEW 0 HUDN C!
  SC_WHICH DUP IF @ PUT16 14 FF LN-OVER ELSE DROP THEN
  SC_LINE C@ 6 = SC_MASK C@ 1 AND AND IF BESTS PUTNUM 14 FF LN-OVER THEN
  SC_LINE C@ C = SC_MASK C@ 20 AND 0= 0= AND IF BESTS 3 + @ SC_MINUTES PUT16 3A PUTC SC_TWODIGITS 14 FF LN-OVER THEN ;
CODE SC_FIRST ( -- line ) \ the first one to be written, no longer to be written then; FF none, or the last is still on its way
  dex
  dex
  ldy #$FF
  sty 0,x
  iny
  sty 1,x
  lda TL_ROWGO
  bne out
l: lda SC_DIRTY,y
  bne found
  iny
  cpy #30
  bne l
out: rts
found: lda #0
  sta SC_DIRTY,y
  sty 0,x
  rts
END-CODE
: SC-WRITE  SC_FIRST DUP FF = IF DROP ELSE SC-LINE 1 TL_ROWGO C! THEN ;

\ --- steps ---
CODE SC_CLEAR
  ldy #$1F
  lda #0
l: sta SC_EVENT,y
  sta SC_DIRTY,y
  dey
  bpl l
  sta TL_OAM
  sta TL_ROWGO
  lda TICKS
  ora #1
  sta SC_SEED
  rts
END-CODE
CODE SC_GIVE \ the cups, oHighscores.gml 34-105
  stx TL_X
  ldx #0
  ldy #0
  jsr money
  inx
  ldy #0               \ the time: 600 seconds are gold, 720 silver, below 960 bronze
  lda BESTS+3
  ora BESTS+4
  beq t
  jsr time
t: tya
  sta SC_PRIZES+1
  ldy #0
  lda BESTS+6          \ killed: 80 100 120
  bne three
  lda BESTS+5
  cmp #80
  bcc k
  iny
  cmp #100
  bcc k
  iny
  cmp #120
  bcc k
three: ldy #3
k: sty SC_PRIZES+2
  ldy #0
  lda BESTS+8          \ saved: 4 6 8
  bne all
  lda BESTS+7
  cmp #4
  bcc s
  iny
  cmp #6
  bcc s
  iny
  cmp #8
  bcc s
all: ldy #3
s: sty SC_PRIZES+3
  ldx TL_X
  rts
money: lda BESTS       \ 50000 = C350, 100000 = 186A0, 200000 = 30D40
  cmp lows,x
  lda BESTS+1
  sbc mids,x
  lda BESTS+2
  sbc highs,x
  bcc m
  inx
  cpx #3
  bne money
m: stx SC_PRIZES
  rts
time: lda BESTS+3
  cmp ltimes,y
  lda BESTS+4
  sbc htimes,y
  bcs u
  iny
  cpy #3
  bne time
u: rts
lows: .byte $50 $A0 $40
mids: .byte $C3 $86 $0D
highs: .byte 0 1 3
ltimes: .byte $C0 $D1 $59
htimes: .byte 3 2 2
END-CODE
CODE SC_SHAKES \ oHighscores 3_0: every second step 1-8 lines up
  ldy #0
  lda SC_SHAKE
  beq set
  dec SC_SHAKE
  lda SC_ODD
  eor #1
  sta SC_ODD
  bne set
  lda SC_SEED
  asl a
  bcc n
  eor #$1D
n: sta SC_SEED
  and #7
  tay
  iny
set: sty SC_SCROLL
  tya
  clc
  adc #24
  sta CAMY
  rts
END-CODE
CODE SC_ON ( -- f ) \ the block is on the button
  dex
  dex
  ldy #0
  lda H_BLOCKS
  sec
  sbc #163
  cmp #27
  bcs no
  iny
no: sty 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE SC_PRESSED ( -- f ) \ a step on the button: true when it works. No cups any more
  dex
  dex
  ldy #0
  sty SC_PRIZES
  sty SC_PRIZES+1
  sty SC_PRIZES+2
  sty SC_PRIZES+3
  lda SC_COUNTER
  beq no
  dec SC_COUNTER
  lda SC_COUNTER
  cmp #1
  bne no
  iny
no: sty 0,x
  lda #0
  sta 1,x
  rts
END-CODE
: SC-BUTTON \ oButtonHighscore 3_0
  SC_ON DUP SC_PUSHED C@ = 0= IF
    DUP SC_PUSHED C! 1 19 SC_MARK 4 18 SC_MARK
    DUP IF 14 SC_COUNTER C! 1A EFFECT THEN
  THEN
  IF SC_PRESSED IF SV_NONE SV-SAVE 3C SC_SHAKE C! 21 EFFECT 4 14 SC_MARK THEN THEN ;
CODE SC_SHOWS ( -- mask )
  dex
  dex
  lda #0
  sta 1,x
  ldy #0
  lda H_Y
  cmp #156
  bcs has
  iny
  cmp #64
  bcc has
  iny
  cmp #96
  bcc has
  iny
  cmp #128
  bcc has
  iny
has: cpy #4
  bne regular
  lda SC_PRIZES+3
  cmp #3
  bne regular
  lda #$80
  bne set
regular: lda bits,y
  cpy #0
  bne set
  sta 0,x
  lda BESTS+$0D        \ won once: there is a time
  ora BESTS+$0E
  beq w
  lda #$21
  sta 0,x
w: lda SC_PUSHED
  bne out
  lda H_BLOCKS
  cmp #113
  bcc out
  lda 0,x
  ora #$40
set: sta 0,x
out: rts
bits: .byte 1 2 4 8 16
END-CODE
: SC-SHOWS \ lines that say something else now
  SC_SHOWS DUP SC_MASK C@ 2DUP = IF 2DROP DROP ELSE
    2DUP 40 AND SWAP 40 AND = 0= IF 1B 1B SC_MARK THEN
    2DUP 9F AND SWAP 9F AND = 0= IF 4 14 SC_MARK THEN
    20 AND SWAP 20 AND = 0= IF C C SC_MARK THEN
    SC_MASK C! THEN ;
: SC-STEP
  SC_SHAKES SC-BUTTON
  SC_EXIT C@ IF
    TL-CLOCK SC_EXIT C@ 1 + DUP SC_EXIT C! 1F > IF
      SC_CHANGE C@ 2 = IF 1 TL-CHANGE -1 H_FACE ! 0 SC_EXIT C! ELSE 1 SC_EVENT C! THEN
    THEN
  ELSE
    TL-MOVE  H_BLOCKS @ SC_BX @ = 0= IF H_BLOCKS @ SC_BX ! HERO-DIRTY THEN
    TL-UP? DUP IF DROP SC_DOOR THEN DUP SC_CHANGE C! IF TL-IN 1 SC_EXIT C! ELSE TL-WHIP THEN TL-NOISE
  THEN
  SC-SHOWS SC_EXIT C@ IF SC_CHANGE C@ 1 = IF SC_EXIT C@ TL_FADE_OUT THEN ELSE TL-FADE-IN THEN ;
CODE SC_BLOCK \ behind the hero's sprites; all of them can go
  stx XSAVE
  ldx OAMNEXT
  lda #200             \ 192 + 24 - CAMY, less 1, as the console shows sprites one line lower
  clc
  adc #16
  sbc CAMY
  sta OAM,x
  sta OAM+4,x
  lda #$CF
  sta OAM+1,x
  lda #$D1
  sta OAM+5,x
  lda #2
  sta OAM+2,x
  sta OAM+6,x
  lda H_BLOCKS
  sta OAM+3,x
  clc
  adc #8
  sta OAM+7,x
  ldx XSAVE
  lda #1
  sta TL_OAM
  rts
END-CODE
: SC-DRAW
  X_ANIMATE COLD_BANK WITH-BANK  0 OAMREADY C! X_DRAW_SPRITES LEVEL-DATA WITH-BANK SC_BLOCK ;
SHOW
: SC-LEAVE
  0 LOADMASK ! WAIT-TICK WAIT-TICK
  A_EVERY_PICTURE 2 - NMI-HOOK! 0 MODE C! 0 H_BLOCKCOUNT C! POOL-INIT ;
: SCORE-ROOM ( darkness -- )
  TL_FRESH SC_CLEAR SC_COPIES 0 LOADMASK ! WAIT-TICK TL_OFF 0 OAMREADY C!
  POOL-INIT SPRITE-WINDOW-ON SC_TILES
  SC_MAP 18 B8 X_HERO_INIT START_BANK WITH-BANK TL-CLOCK  H_BLOCKS @ SC_BX !
  SC_GIVE SC_SHOWS SC_MASK C!
  SC_RECORD DUP LN_FROM SCREEN_LOAD SC_COLOURS  4 BEGIN DUP SC-LINE LN_NOW 1 + DUP 1C = UNTIL DROP
  TL_ON  FF IN C! PADS TL_EDGES
  BEGIN
    SC-DRAW SC-WRITE LN_HALF SC-WRITE TL_REST
    X_TAKE_PAD COLD_BANK WITH-BANK TL_EDGES
    SC-STEP
    WISH @ IF 2 SC_EVENT C! THEN
  SC_EVENT C@ UNTIL
  SC-LEAVE ;
: SCORES-MAIN ( n -- )
  SCORES_BANK MOBS_HOME C!
  DUP 5 = IF DROP 3 SCORE-ROOM ELSE
  DUP 4 = IF DROP SV-SAVE ELSE
  DUP IF 1 - DUP IF 1 - SV-ENDS ELSE DROP SV-LOAD THEN ELSE DROP 0 SCORE-ROOM THEN THEN THEN
  TL_WIPE START_BANK MOBS_HOME C! ;
: MAIN HOME SCORES-MAIN ; \ only for tools/cross.js
DECIMAL
