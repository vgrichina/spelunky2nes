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
: TL_COPY_HOOK  ['] TL_HOOK 2 + TL_NMI D0 TL_COPY ;
: TL_FADES
  TL_FADE C@ DUP B U< IF 1+ DUP TL_FADE C! 8000 UM* NIP TL_DARK
  ELSE DROP 6 TL_EVENT C! THEN ;
CODE TL_PRESENTS \ "DEREK YU PRESENTS"
  .byte 'D' 'E' 'R' 'E' 'K' $20 'Y' 'U' $20 'P' 'R' 'E' 'S' 'E' 'N' 'T' 'S'
END-CODE
CODE TL_WELCOME \ 30 letters
  .byte 'W' 'E' 'L' 'C' 'O' 'M' 'E' $20 'T' 'O' $20 'T' 'H' 'E' $20 'S' 'H' 'O' 'R' 'T' 'C' 'U' 'T' $20 'H' 'O' 'U' 'S' 'E' '!'
END-CODE
CODE TL_PPU_AT ( address -- )
  lda 1,x
  sta $2006
  lda 0,x
  sta $2006
  inx
  inx
  rts
END-CODE
CODE TL_PPU_WRITE ( src n -- )
  lda 2,x
  sta PTR
  lda 3,x
  sta PTR+1
  ldy #0
l: tya
  cmp 0,x
  beq done
  lda (PTR),y
  sta $2007
  iny
  bne l
done: inx
  inx
  inx
  inx
  rts
END-CODE
CODE TL_PPU_BLANK \ four pages of spaces
  ldy #0
  stx XSAVE
  ldx #4
  lda #$20
l: sta $2007
  iny
  bne l
  dex
  bne l
  ldx XSAVE
  rts
END-CODE
: TL_TEXT
  TL_OFF 2000 TL_PPU_AT TL_PPU_BLANK
  20C7 TL_PPU_AT ['] TL_PRESENTS 2 + 11 TL_PPU_WRITE
  5C00 4 FOR 3F OVER 100 TL_FILL 100 + NEXT DROP TL_ON ;
: TL_LINE26 \ of the first record, for the greeting
  D1 5115 C! A340 TL_BRICKS 20 TL_COPY A740 TL_BRICKS 20 + 20 TL_COPY
  81 5115 C! ;
: TL-PATCH-ROW ( tiles -- next )
  TL_ROW @ 2000 OR TL_PPU_AT
  TL_ROW 2 + C@ 2DUP TL_PPU_WRITE +
  TL_ROW @ 20 + TL_ROW ! ;
: TL_PATCH ( a -- ) \ address, width, height, tiles, ExRAM bytes
  DUP TL_ROW 4 TL_COPY DUP @ 5C00 OR >R 4 +
  TL_ROW 3 + C@ FOR TL-PATCH-ROW NEXT
  R> TL_ROW 3 + C@ FOR
    2DUP TL_ROW 2 + C@ TL_COPY
    20 + SWAP TL_ROW 2 + C@ + SWAP
  NEXT 2DROP ;
: TL_TILES  TITLE_TILES TL-ROOM-TILES ;

\ --- doors ---
: TL_MASTER ( -- mask ) \ all four records for the Tunnel Man
  BESTS 2 + C@ DUP 3 U< IF DROP 0 EXIT THEN
  3 = IF BESTS @ D40 U< IF 0 EXIT THEN THEN
  BESTS 3 + @ DUP 0= SWAP 259 U< 0= OR IF 0 EXIT THEN
  BESTS 5 + @ 78 U< IF 0 EXIT THEN
  BESTS 7 + @ 8 U< IF 0 EXIT THEN 20 ;
: TL_DOORS_OPEN
  43 TUNNELS C@ DUP IF SWAP 4 OR SWAP THEN
  DUP 2 U< 0= IF SWAP 8 OR SWAP THEN
  3 = IF 10 OR THEN TL_MASTER OR TL_OPEN C! ;
CODE TL_DOOR_BOXES \ x, y, open bit, event
  .byte 64 176 1 1 144 176 2 2 32 128 4 3 96 128 8 4
  .byte 160 128 16 5 64 128 32 8 176 176 64 9
END-CODE
: TL-AT-DOOR? ( box -- f )
  DUP 2 + C@ TL_OPEN C@ AND 0= IF DROP 0 EXIT THEN
  DUP C@ H_X C@ SWAP - 10 U< 0= IF DROP 0 EXIT THEN
  1+ C@ H_Y C@ SWAP - 10 U< ;
: TL_DOOR_AT ( -- event | 0 )
  ['] TL_DOOR_BOXES 2 + 7 FOR
    DUP TL-AT-DOOR? IF
      DUP 3 + C@ DUP 8 U< NEWDOWN C@ 8 AND 0<> OR IF
        SWAP C@ 8 + H_X C! R> DROP EXIT
      THEN DROP
    THEN 4 +
  NEXT DROP 0 ;
\ --- the room as the hero's code sees it: 16 x 15 cells, as titleMap in front.js ---
CODE TL_MAP_ROWS
  .byte $FF $FB $80 $01 $80 $01 $80 $01 $80 $01 $80 $01 $80 $01 $80 $01
  .byte $80 $01 $FF $F9 $80 $01 $80 $01 $FF $FF $FF $FF $FF $FF
END-CODE
: TL_MAP
  ['] TL_MAP_ROWS 2 + TL-MAP-CELLS
  ED OTYPE C! D8 OXL C! A0 OYL C! 14 OFRAME C!
  0 OXH C! 0 OYH C! 0 OSTATUS C! 1 H_ROPECOUNT C!
  TL_STILL ;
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
CODE TL_SPAWN_SPARK \ find a free sprite and take four rolls only if it fits
  ldy #7
l: lda TL_SA,y
  beq free
  dey
  bpl l
  rts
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
CODE TL_SPARK \ a new one every other step
  .fast SPARK-STEP screens-title.fth rts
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
TL_FY 1 + CONSTANT TL_FYH  TL_FVY 1 + CONSTANT TL_FVYH
CODE TL_HEAVY
  .fast FLARE-ACCELERATE screens-title.fth rts
END-CODE
CODE TL_BACK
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
END-CODE
CODE TL_FALL \ after its move, oItem.gml: 0.6 a step, 8 at most, half of it back from the floor
  .fast FLARE-FALLS tlroom.fth rts   \ the rule: forth/stitch/tlroom.fth
END-CODE
: TL_NEAR ( -- n ) \ darkness by the flare
  TL_FY 1+ C@ 80 AND IF 4 EXIT THEN
  TL_FY C@ DUP A0 U< IF A0 SWAP - 800 UM* NIP
  ELSE DROP 0 TL_NEEDDARK C! 0 THEN ;
CODE TL_ROPE_Y \ advance the split 16.8 position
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
  rts
END-CODE
CODE TL_CLIMB \ oPDummy4: down the rope, then falling until he is the hero
  .fast ROPE-DESCEND screens-title.fth rts
END-CODE
\ --- sprites ---
CODE TL_PICTURE \ of the man on the rope: 0.6 of a picture a step
  .fast ROPE-PICTURE screens-title.fth rts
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
: TL_SIGN
  TL_BRICKS TL_ROW 40 TL_COPY
  TL_GREET C@ IF
    ['] TL_WELCOME 2 + TL_ROW 1+ 1E TL_COPY BF TL_ROW 21 + 1E TL_FILL
  THEN 1 TL_ROWGO C! ;
: TL_GREETS \ on the ledge, if a door is open
  TL_OPEN C@ 4 AND 0<> TL_WHO C@ 2 = AND
  H_X C@ D0 U< AND H_Y C@ 90 U< AND 1 AND
  DUP GTMP C! DUP TL_GREET C@ = IF DROP ELSE TL_GREET C! TL_SIGN THEN ;

\ --- steps ---
: TL_CLEAR  0 TL_STATE 50 TL_FILL ;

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
LIST: TITLE-MAIN ( start -- event )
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
