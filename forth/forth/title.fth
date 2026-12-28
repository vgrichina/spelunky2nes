\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ title.fth: the title room (oTitle, oFlare, oPDummy4, oPDummy5, the doors of oPlayer1), 30 steps a second. The rules are
\ reference/front.js, player/test/title.js compares. A bank of its own, 87, compiled after the game: forth/title.sh.
\ forth/tools/title-pack.js makes the words of the game that are called here (title-link.fth) and the pictures (title-data.fth).
\ TITLE-MAIN ( start -- event ), door at DFFD. The caller has called CURTAIN. START_BANK is mapped again at the end.
\   start: 0 the opening, 1 he comes out of the scores, 2 at the rope, 3 from Practice
\   event: 1 START, 2 SCORES, 3 4 5 the shortcuts to 5, 9 and 13, 6 credits, 7 WISH set, 8 tunnel man, 9 practice
HEX
7E00 CONSTANT TUNNELS    \ bit 0: the first tunnel is paid for, bit 1: the second
7E5F CONSTANT NEWS       \ of the scores: seen or not, oTitle.gml ends it
6600 CONSTANT TL_STATE   \ 0-3 as in oTitle
6601 CONSTANT TL_EVENT
6602 CONSTANT TL_START
6603 CONSTANT TL_WHO     \ 0 nobody, 1 comes down the rope, 2 is played, 3 goes through a door, 4 climbs away
6604 CONSTANT TL_A0      \ alarms, one byte each: steps to go, 0 = off
6605 CONSTANT TL_A1
6606 CONSTANT TL_A2
6607 CONSTANT TL_A3
6608 CONSTANT TL_A4      \ of the man on the rope: the next climbing sound
6609 CONSTANT TL_ODD
660A CONSTANT TL_CANPAUSE
660B CONSTANT TL_NEEDDARK
660D CONSTANT TL_FADING
660E CONSTANT TL_FADE    \ tenths
660F CONSTANT TL_DOOR    \ event of the door that he goes through
6610 CONSTANT TL_WAIT    \ steps in it
6611 CONSTANT TL_FLARE   \ 1: there is one
6612 CONSTANT TL_FA      \ steps until its next spark
6614 CONSTANT TL_FY
6616 CONSTANT TL_FVY     \ 8.8
6618 CONSTANT TL_YF      \ of the man on the rope: fraction of y, then speed, 8.8
6619 CONSTANT TL_VY
661B CONSTANT TL_IMG     \ his picture, 8.8
661D CONSTANT TL_OPEN    \ doors: bits 0-4 events 1-5, bit 5 tunnel man, bit 6 practice
661E CONSTANT TL_GREET   \ the greeting is there
661F CONSTANT TL_SEED
6622 CONSTANT TL_WANT
6623 CONSTANT TL_FIMG    \ picture of the flare, 0.8
6628 CONSTANT TL_SX      \ 8 sparks: x, y, age + 1 or 0
6630 CONSTANT TL_SY
6638 CONSTANT TL_SA
66D0 CONSTANT TL_BRICKS  \ the same without the greeting
HIDE
\ --- the picture ---
CODE TL_HOOK \ runs at TL_NMI: branches only, no jump into itself
  lda TL_OAM
  beq nosprites
  lda #0
  sta TL_OAM
  sta $5130            \ the hero's tiles are in the first quarter of CHR, flare and room in the third
  jsr A_SPRITE_CHR_SEND
  lda #2
  sta $5130
  lda #TL_SPRITES
  sta $5127
  lda #TITLE_TILES+3   \ the last one written counts for the first tiles of line 0
  sta $512B
  lda #0
  sta $2003
  lda #2
  sta $4014
nosprites: lda #0
  sta OAMREADY         \ EVERY-PICTURE shall not send them again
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
  beq done
  lda #$23
  sta $2006
  lda #$40
  sta $2006
  lda #0
  sta TL_ROWGO
  tax
  lda #2
  sta $5104
letter: lda TL_ROW,x
  sta $2007
  lda TL_ROW+32,x
  sta $5F40,x
  inx
  cpx #32
  bne letter
  lda #1
  sta $5104
scroll: lda #$3F
  sta $2006
  lda #0
  sta $2006
  sta $2006
  sta $2006
  sta $2005
  sta $2005
done: jmp A_EVERY_PICTURE
END-CODE
CODE TL_COPY_HOOK
  ldy #0
l: lda TL_HOOK,y
  sta TL_NMI,y
  iny
  cpy #$D0
  bne l
  rts
END-CODE
CODE TL_FADES \ oTitle.gml 168-175: a tenth a step; ten of them are still below 1
  lda TL_FADE
  cmp #11
  bcs over
  inc TL_FADE
  lda TL_FADE
  lsr a
  jmp TL_DARKER
over: lda #6
  sta TL_EVENT
  rts
END-CODE
CODE TL_PRESENTS \ "DEREK YU PRESENTS"
  .byte 'D' 'E' 'R' 'E' 'K' $20 'Y' 'U' $20 'P' 'R' 'E' 'S' 'E' 'N' 'T' 'S'
END-CODE
CODE TL_WELCOME \ 30 letters
  .byte 'W' 'E' 'L' 'C' 'O' 'M' 'E' $20 'T' 'O' $20 'T' 'H' 'E' $20 'S' 'H' 'O' 'R' 'T' 'C' 'U' 'T' $20 'H' 'O' 'U' 'S' 'E' '!'
END-CODE
CODE TL_TEXT \ nothing but "DEREK YU PRESENTS", in a colour that is still black
  stx TL_X
  jsr TL_OFF
  lda #$20
  sta $2006
  lda #0
  sta $2006
  tay
  ldx #4
  lda #$20
space: sta $2007
  iny
  bne space
  dex
  bne space
  ldx TL_X
  lda #$20
  sta $2006
  lda #$C7
  sta $2006
l: lda TL_PRESENTS,y
  sta $2007
  iny
  cpy #17
  bne l
  lda #$3F
  ldy #0
attr: sta $5C00,y
  sta $5D00,y
  sta $5E00,y
  sta $5F00,y
  iny
  bne attr
  jmp TL_ON
END-CODE
CODE TL_LINE26 \ of the first record, for the greeting
  lda #$D1
  sta $5115            \ nothing at A000-BFFF is called meanwhile
  ldy #31
l: lda $A340,y
  sta TL_BRICKS,y
  lda $A740,y
  sta TL_BRICKS+32,y
  dey
  bpl l
  lda #$81
  sta $5115
  rts
END-CODE
CODE TL_PATCH ( a -- ) \ cells of a picture anew: place in the name table (low, high), width, height, tiles, ExRAM bytes
  lda 0,x
  sta PTR
  lda 1,x
  sta PTR+1
  inx
  inx
  stx XSAVE
  ldy #3
h: lda (PTR),y
  sta TL_ROW,y         \ scratch here
  dey
  bpl h
  ldy #4
  ldx TL_ROW+3
line: lda TL_ROW+1
  ora #$20
  sta $2006
  lda TL_ROW
  sta $2006
  lda TL_ROW+2
  sta TEMP
tile: lda (PTR),y
  sta $2007
  iny
  dec TEMP
  bne tile
  jsr below
  dex
  bne line
  ldy #1               \ from the start again for the ExRAM bytes
  lda (PTR),y
  ora #$5C
  sta DEST+1
  dey
  lda (PTR),y
  sta DEST
  lda TL_ROW+2
  ldx TL_ROW+3
  lda #4
all: clc
  adc TL_ROW+2
  dex
  bne all
  clc
  adc PTR
  sta PTR
  bcc p
  inc PTR+1
p: ldx TL_ROW+3
row: ldy #0
attr: lda (PTR),y
  sta (DEST),y
  iny
  cpy TL_ROW+2
  bne attr
  tya
  clc
  adc PTR
  sta PTR
  bcc q
  inc PTR+1
q: lda DEST
  clc
  adc #32
  sta DEST
  bcc r
  inc DEST+1
r: dex
  bne row
  ldx XSAVE
  rts
below: clc
  lda TL_ROW
  adc #32
  sta TL_ROW
  bcc b
  inc TL_ROW+1
b: rts
END-CODE
CODE TL_TILES \ all of the room's own; the hook changes only those for sprites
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
  lda #TITLE_TILES+I
  sta $5128+I
  .end
  rts
END-CODE

\ --- doors ---
CODE TL_MASTER \\ oTitle.gml: all four original records for the Tunnel Man
  lda BESTS
  cmp #$40
  lda BESTS+1
  sbc #$0D
  lda BESTS+2
  sbc #3
  bcc no
  lda BESTS+3
  ora BESTS+4
  beq no
  lda BESTS+3
  cmp #$59
  lda BESTS+4
  sbc #2
  bcs no
  lda BESTS+6
  bne saves
  lda BESTS+5
  cmp #120
  bcc no
saves: lda BESTS+8
  bne yes
  lda BESTS+7
  cmp #8
  bcc no
yes: lda #$20
  rts
no: lda #0
  rts
END-CODE
CODE TL_DOORS_OPEN \ oTitle.gml 31-55
  lda #$43             \ Start, Scores and Practice
  ldy TUNNELS
  beq done
  ora #4               \ one of them opens the house
  cpy #2
  bcc done
  ora #8
  cpy #3
  bne done
  ora #16
done: pha
  jsr TL_MASTER
  sta TL_OPEN
  pla
  ora TL_OPEN
  sta TL_OPEN
  rts
END-CODE
CODE TL_DOOR_AT ( -- event | 0 ) \ his middle is in the box of an open one
  dex
  dex
  ldy #0
  sty 1,x
l: lda H_X
  sec
  sbc doorx,y
  cmp #16
  bcs next
  lda H_Y
  sec
  sbc doory,y
  cmp #16
  bcs next
  lda bits,y
  and TL_OPEN
  beq next
  cpy #5
  bcc snap
  lda NEWDOWN
  and #8
  beq next
snap: clc
  lda doorx,y
  adc #8               \ carry is clear: cmp has left it so
  sta H_X
  iny
  lda events-1,y
  bne give
next: iny
  cpy #7
  bcc l
  lda #0
give: sta 0,x
  rts
doorx: .byte 64 144 32 96 160 64 176
doory: .byte 176 176 128 128 128 128 176
bits: .byte 1 2 4 8 16 32 64
events: .byte 1 2 3 4 5 8 9
END-CODE
\ --- the room as the hero's code sees it: 16 x 15 cells, as titleMap in front.js ---
CODE TL_MAP
  stx XSAVE
  lda #16
  sta COLS
  lda #15
  sta ROWS
  ldy #0
cell: tya
  and #15
  tax                  \ column
  beq wall
  cpx #15
  beq wall
  cpy #16
  bcs ledge
  cpx #13              \ the hole in the ceiling
  bne wall
  beq air
ledge: cpy #192
  bcs wall
  cpy #144
  bcc air
  cpy #160
  bcs air
  cpx #13
  bcs air
wall: lda #K_WALL
  bne put
air: lda #0
put: sta KIND,y
  iny
  cpy #240
  bne cell
  lda #$ED             \ the rope: a thing in slot 0, as those that he throws
  sta OTYPE
  lda #216
  sta OXL
  lda #160
  sta OYL
  lda #20
  sta OFRAME
  lda #0
  sta OXH
  sta OYH
  sta OSTATUS
  lda #1
  sta H_ROPECOUNT
  ldx XSAVE
  jmp TL_STILL
END-CODE
\ --- what moves ---
CODE TL_ROLL \ -> A = 0-3
  lda TL_SEED
  asl a
  rol TL_SEED+1
  bcc n
  eor #$2D
n: sta TL_SEED
  eor TL_SEED+1
  and #3
  rts
END-CODE
CODE TL_SPREAD \ A + 0-3 - 0-3
  sta TEMP
  jsr TL_ROLL
  clc
  adc TEMP
  sta TEMP
  jsr TL_ROLL
  eor #$FF
  sec
  adc TEMP
  rts
END-CODE
CODE TL_SPARK \ a new one every other step
  lda TL_FLARE
  beq no
  dec TL_FA
  bne no
  lda #2
  sta TL_FA
  ldy #7
l: lda TL_SA,y
  beq free
  dey
  bpl l
no: rts
free: lda #1
  sta TL_SA,y
  lda #216
  jsr TL_SPREAD
  sta TL_SX,y
  lda TL_FY
  jsr TL_SPREAD
  sta TL_SY,y
  rts
END-CODE
CODE TL_SPARKS_AGE \ 5 pictures at 0.4 a step
  ldy #7
l: lda TL_SA,y
  beq next
  clc
  adc #1
  cmp #14
  bcc put
  lda #0
put: sta TL_SA,y
next: dey
  bpl l
  rts
END-CODE
: TL-LIGHT ( y -- )  TL_FY ! 0 TL_FVY ! 1 TL_FA C! 1 TL_FLARE C! ;
CODE TL_FALL \ after its move, oItem.gml: 0.6 a step, 8 at most, half of it back from the floor
  lda TL_FY+1
  bmi air
  lda TL_FY
  cmp #188
  bcs floor
air: clc
  lda TL_FVY
  adc #154
  sta TL_FVY
  bcc c
  inc TL_FVY+1
c: lda TL_FVY+1
  bmi out
  cmp #8
  bcc out
  lda #8
  sta TL_FVY+1
  lda #0
  sta TL_FVY
out: rts
floor: lda #188
  sta TL_FY
  lda TL_FVY+1         \ up, or 1 and less: it lies. Else half of it back, if that is 1 or more
  bmi lies
  cmp #2
  bcc lies
  lsr TL_FVY+1
  ror TL_FVY
  sec
  lda #0
  sbc TL_FVY
  sta TL_FVY
  lda #0
  sbc TL_FVY+1
  sta TL_FVY+1
  rts
lies: lda #0
  sta TL_FVY
  sta TL_FVY+1
  rts
END-CODE
CODE TL_NEAR ( -- n ) \ darkness by the flare: 160 - y in 32nds, which is fifths of 160
  dex
  dex
  lda #0
  sta 1,x
  sta 0,x
  lda TL_FY+1
  bmi all
  lda #160
  sec
  sbc TL_FY
  bcc light
  beq light
  .rep 5
  lsr a
  .end
  sta 0,x
  rts
all: lda #4
  sta 0,x
  rts
light: lda #0
  sta TL_NEEDDARK
  rts
END-CODE
CODE TL_CLIMB \ oPDummy4: 2 a step, from y 160 on 4.2; in the end he is the hero
  clc
  lda TL_YF
  adc TL_VY
  sta TL_YF
  lda H_Y
  adc TL_VY+1
  sta H_Y
  lda H_Y+1
  adc #0
  sta H_Y+1
  bmi climbs
  lda H_Y
  cmp #160
  bcs falls
climbs: lda #2
  sta TL_VY+1
  lda #0
  sta TL_VY
  lda TL_A4
  bne out
  lda #8
  sta TL_A4
out: rts
falls: ldy #4
  sty TL_VY+1
  ldy #51
  sty TL_VY
  cmp #184
  bcc out
  lda #184
  sta H_Y
  lda #2
  sta TL_WHO
  rts
END-CODE
\ --- sprites ---
CODE TL_PICTURE \ of the man on the rope: 0.6 of a picture a step
  lda #0
  sta HERO_FRAME_PAGE
  lda #$FF
  sta HERO_HEAD_FRAME
  ldy TL_WHO
  dey
  beq down
  cpy #3
  beq up
  lda #$FF             \ nobody
  sta FRAMENO
  rts
down: ldy H_Y+1
  bmi climbs
  ldy H_Y
  cpy #160
  bcc climbs
  lda #F_FALLS
  sta FRAMENO
  rts
climbs: ldy TL_IMG+1
  lda TL_DOWN,y
  sta FRAMENO
  jmp turn
up: ldy TL_IMG+1
  lda TL_UP,y
  sta FRAMENO
turn: clc
  lda TL_IMG
  adc #154
  sta TL_IMG
  lda TL_IMG+1
  adc #0
  cmp #12
  bcc fits
  lda #0
fits: sta TL_IMG+1
  rts
END-CODE
CODE TL_FIRE \ flare and sparks behind the sprites of the hero
  stx XSAVE
  ldx OAMNEXT
  lda TL_FLARE
  beq gone
  clc
  lda TL_FIMG          \ 0.3 of a picture a step
  adc #77
  sta TL_FIMG
  bcc same
  lda TL_FIMG+1
  eor #2
  sta TL_FIMG+1
same: lda TL_FY+1
  bmi gone
  lda TL_FY
  sec
  sbc #5
  bcc gone
  sta OAM,x
  lda TL_FIMG+1
  ora #$C1
  sta OAM+1,x
  lda #3
  sta OAM+2,x
  lda #212
  sta OAM+3,x
  jsr more
gone: ldy #7
l: lda TL_SA,y
  beq next
  stx TEMP
  tax
  lda ages,x
  ldx TEMP
  ora #$C1
  sta OAM+1,x
  lda TL_SA,y
  cmp #7               \ a tenth of a pixel a step upwards
  lda TL_SY,y
  sbc #3               \ 4 at first, as the carry is clear then
  sta OAM,x
  lda #3
  sta OAM+2,x
  lda TL_SX,y
  sec
  sbc #2
  sta OAM+3,x
  jsr more
next: dey
  bpl l
  ldx XSAVE
  lda #1
  sta TL_OAM
  rts
more: inx
  inx
  inx
  inx
  rts
ages: .byte 4 4 4 4 6 6 8 8 8 10 10 12 12 12
END-CODE

\ --- the greeting ---
CODE TL_GREETS \ in the house, that is on the ledge, if one of its doors is open
  ldy #0
  lda TL_OPEN
  and #4
  beq set
  lda TL_WHO
  cmp #2
  bne set
  lda H_X
  cmp #208
  bcs set
  lda H_Y
  cmp #144
  bcs set
  iny
set: cpy TL_GREET
  beq same
  sty TL_GREET
  tya
  pha
  ldy #63
l: lda TL_BRICKS,y
  sta TL_ROW,y
  dey
  bpl l
  pla
  beq go
  ldy #29
w: lda TL_WELCOME,y
  sta TL_ROW+1,y
  lda #$BF
  sta TL_ROW+33,y
  dey
  bpl w
go: lda #1
  sta TL_ROWGO
same: rts
END-CODE

\ --- steps ---
CODE TL_CLEAR
  ldy #$4F
  lda #0
l: sta TL_STATE,y
  dey
  bpl l
  rts
END-CODE

: TL-STAND ( x y -- ) \ the hero's start; x and y of others too, who use his places
  H_Y ! H_X ! 0 TL_IMG ! ;
: TL-BLACK  TL_ALLBLACK WAIT-TICK WAIT-TICK ;
: TL-ROOM
  TL_OFF 0 SCREEN_LOAD TL_TUNNEL_BODY TL_LINE26 TL_DOORS_OPEN
  TL_OPEN C@ 4 AND 0= IF ['] TL_NO5 2 + TL_PATCH ELSE ['] TL_MAN 2 + TL_PATCH THEN
  TL_OPEN C@ 8 AND 0= IF ['] TL_NO9 2 + TL_PATCH THEN
  TL_OPEN C@ 10 AND 0= IF ['] TL_NO13 2 + TL_PATCH THEN
  TL_OPEN C@ 20 AND IF ['] TL_TUNNEL 2 + TL_PATCH THEN
  ['] TL_HOLE 2 + TL_PATCH
  ['] TL_PRACTICE 2 + TL_PATCH  ['] TL_PRACTICE_LABEL 2 + TL_PATCH
  0 TL_GREET C! 0 TL_ROWGO C!
  TL_START C@ 4 = IF 3 TL_DARK TL_ON ELSE TL_ON FF TL_LEVEL C! THEN ;
: TL-BEGIN ( start -- )
  TL_CLEAR TICKS @ 1 OR TL_SEED !
  DUP TL_START C!  TL_MAP
  DUP IF
    TL-BLACK  1 TL_CANPAUSE C!  2 TL_WHO C!  3 TL_STATE C!
    DUP 2 AND 0= IF DROP 98 B8 TL-STAND 1 ELSE 3 = IF B8 B8 ELSE D8 B8 THEN TL-STAND -1 THEN H_FACE !
    TL-ROOM BC TL-LIGHT 1 TL_NEEDDARK C! TL_START C@ 4 = 0= IF 0 TL_DARK THEN TITLE-SONG MUSIC_START
  ELSE
    DROP -1 H_FACE !  D8 -20 TL-STAND TL_ALLBLACK TL_TEXT 32 TL_A0 C! 1 TL_NEEDDARK C!
  THEN ;
: TL-HERO
  H_STATE @ E = H_Y @ 20 < AND IF 4 TL_WHO C! 0 TL_IMG ! TL-CLOCK ELSE
    TL-MOVE TL-UP? DUP IF DROP TL_DOOR_AT DUP IF TL-IN DUP 8 = 0= IF MUSIC_STOP THEN 3 TL_WHO C! 1 TL_WAIT C! THEN THEN DUP TL_DOOR C! 0= IF TL-WHIP THEN TL-NOISE
  THEN ;
: TL-STEP
  TL_CANPAUSE C@ 0= TL_START C@ 0= AND NEWDOWN C@ 50 AND 0= 0= AND IF TL-CLOCK 2 TL-BEGIN ELSE
  TL_A0 TL_ALARM IF 1 TL_STATE C! 64 TL_A1 C! 30 TL_NOW 3 + C! 1 TL_PALGO C! THEN
  TL_SPARK
  TL_A1 TL_ALARM IF 2 TL_STATE C! 46 TL_A2 C! TL-BLACK TL-ROOM THEN
  TL_WHO C@ 1 = IF TL_A4 TL_ALARM IF TL_ODD C@ DUP IF 18 ELSE 19 THEN EFFECT 0= 1 AND TL_ODD C! THEN THEN
  TL_A2 TL_ALARM IF 3 TL_STATE C! -8 TL-LIGHT 20 EFFECT 32 TL_A3 C! THEN
  TL_A3 TL_ALARM IF 1 TL_CANPAUSE C! 1 TL_WHO C! TITLE-SONG MUSIC_START THEN
  TL_FADING C@ IF TL_FADES THEN
  TL_WHO C@ 4 = IF H_Y @ 1 - DUP H_Y ! -20 < IF 1 TL_FADING C! THEN THEN
  TL_WHO C@ 2 = IF TL-HERO ELSE
    TL-CLOCK
    TL_WHO C@ 3 = IF TL_WAIT C@ 1 + DUP TL_WAIT C! 1F > IF
      TL_DOOR C@ DUP 8 = IF DROP 2 TL-CHANGE 1 H_FACE ! 2 TL_WHO C! ELSE TL_EVENT C! THEN
    THEN THEN
  THEN
  TL_WHO C@ 1 = IF TL_CLIMB THEN
  TL_FLARE C@ IF TL_FVY @ X_H_PIXELS HERO_BANK WITH-BANK TL_FY @ + TL_FY ! TL_FALL THEN
  TL_SPARKS_AGE
  TL_WHO C@ 3 = TL_DOOR C@ 2 = AND TL_WAIT C@ 1B U< 0= AND IF TL_WAIT C@ TL_FADE_OUT
  ELSE TL_START C@ 4 = IF TL-FADE-IN TL_LEVEL C@ 0= IF 1 TL_START C! THEN
    ELSE TL_FLARE C@ TL_NEEDDARK C@ AND IF TL_NEAR TL_DARK THEN THEN
  THEN
  THEN ;
: TL-DRAW
  TL_WHO C@ DUP 2 = SWAP 3 = OR IF X_ANIMATE COLD_BANK WITH-BANK ELSE TL_PICTURE THEN
  0 OAMREADY C! X_DRAW_SPRITES LEVEL-DATA WITH-BANK TL_FIRE TL_GREETS ;
SHOW
: TL-LEAVE
  0 LOADMASK ! WAIT-TICK WAIT-TICK
  A_EVERY_PICTURE 2 - NMI-HOOK! 0 MODE C! 0 H_ROPECOUNT C! POOL-INIT
  TL_WIPE START_BANK MOBS_HOME C! ;
: TITLE-MAIN ( start -- event )
  TITLE_BANK MOBS_HOME C!  TL_FRESH
  TL_COPY_HOOK 0 LOADMASK ! WAIT-TICK TL_OFF 0 OAMREADY C!
  0 NEWS C! POOL-INIT SPRITE-WINDOW-ON TL_TILES
  0 0 X_HERO_INIT START_BANK WITH-BANK TL-CLOCK \ once: his clock goes on when the room begins anew
  TL-BEGIN
  FF IN C! PADS TL_EDGES
  BEGIN
    TL-DRAW TL_REST
    X_TAKE_PAD COLD_BANK WITH-BANK TL_EDGES
    TL-STEP
    WISH @ IF 7 TL_EVENT C! THEN
  TL_EVENT C@ UNTIL
  TL_EVENT C@ TL-LEAVE ;
: MAIN HOME TITLE-MAIN ; \ only for tools/cross.js; HOME is that of core.fth, on its fixed side
DECIMAL
