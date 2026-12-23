\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ title.fth: the title room (oTitle, oFlare, oPDummy4, oPDummy5, the doors of oPlayer1), 30 steps a second. The rules are
\ reference/front.js, player/test/title.js compares. A bank of its own, 87, compiled after the game: forth/title.sh.
\ forth/tools/title-pack.js makes the words of the game that are called here (title-link.fth) and the pictures (title-data.fth).
\ TITLE-MAIN ( start -- event ), door at DFFD. The caller has called CURTAIN. START_BANK is mapped again at the end.
\   start: 0 the opening, 1 he comes out of the scores, 2 he stands at the rope
\   event: 1 START, 2 SCORES, 3 4 5 the shortcuts to 5, 9 and 13, 6 up the rope: credits, 7 a test has set WISH
HEX
7E00 CONSTANT TUNNELS    \ bit 0: the first tunnel is paid for, bit 1: the second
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
660C CONSTANT TL_LEVEL   \ darkness on the screen, 0 none - 4 black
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
661D CONSTANT TL_OPEN    \ doors: bits 0-4 as events 1-5
661E CONSTANT TL_GREET   \ the greeting is there
661F CONSTANT TL_SEED
6621 CONSTANT TL_LAST    \ tick in which the step began
6622 CONSTANT TL_WANT
6623 CONSTANT TL_FIMG    \ picture of the flare, 0.8
6626 CONSTANT TL_WHIP    \ a whip was on its way before this step
6628 CONSTANT TL_SX      \ 8 sparks: x, y, age + 1 or 0
6630 CONSTANT TL_SY
6638 CONSTANT TL_SA
6640 CONSTANT TL_OAM     \ for the NMI: sprites, colours, line 26
6641 CONSTANT TL_PALGO
6642 CONSTANT TL_ROWGO
6643 CONSTANT TL_X
6650 CONSTANT TL_PAL     \ as in the picture
6670 CONSTANT TL_NOW     \ darkened
6690 CONSTANT TL_ROW     \ line 26: 32 letters, 32 ExRAM bytes
66D0 CONSTANT TL_BRICKS  \ the same without the greeting
6710 CONSTANT TL_NMI     \ copy of TL_HOOK: the bank is not there in every NMI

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
  bne l
  rts
END-CODE
CODE TL_COLOURS \ A = darkness 0-4: every step takes one row of the colour table off
  sta TL_LEVEL
  asl a
  asl a
  asl a
  asl a
  sta TEMP
  ldy #31
l: lda TL_PAL,y
  sec
  sbc TEMP
  bcs on
  lda #$0F
on: sta TL_NOW,y
  dey
  bpl l
  lda #1
  sta TL_PALGO
  rts
END-CODE
CODE TL_DARKER \ A = darkness, more than 4 is 4
  cmp #5
  bcc few
  lda #4
few: cmp TL_LEVEL
  beq same
  jmp TL_COLOURS
same: rts
END-CODE
CODE TL_DARK ( n -- )
  lda 0,x
  inx
  inx
  jmp TL_DARKER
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
CODE TL_ALLBLACK
  lda #$0F
  ldy #31
l: sta TL_NOW,y
  dey
  bpl l
  lda #1
  sta TL_PALGO
  rts
END-CODE
CODE TL_OFF \ the screen is off while the picture is written; the interrupt goes on, but only counts and plays
  lda #0
  sta LOADMASK
  sta NMIHOOK+1
  lda #<A_SOUND_TICK
  sta NMIHOOK
  lda #>A_SOUND_TICK
  sta NMIHOOK+1
  lda #0
  sta $2001
  sta $5204
  bit $2002
  lda #2
  sta $5104
  rts
END-CODE
CODE TL_ON
  lda #1
  sta $5104
  bit $2002
  lda #0
  sta $2006
  sta $2006
  sta $2005
  sta $2005
  sta NMIHOOK+1
  lda #<TL_NMI
  sta NMIHOOK
  lda #>TL_NMI
  sta NMIHOOK+1
  lda #$1E
  sta LOADMASK         \ from the next interrupt on
  lda TICKS
w: cmp TICKS
  beq w
  lda TICKS
  sta TL_LAST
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
CODE TL_LOAD ( record -- ) \ name table, ExRAM, colours; TL_OFF has been called. Records: two in a bank, from 81 on
  lda 0,x
  lsr a
  clc
  adc #$D1
  sta $5115            \ nothing at A000-BFFF is called meanwhile
  lda #$A0
  bcc first
  lda #$B0
first: sta PTR+1
  inx
  inx
  stx XSAVE
  lda #$20
  sta $2006
  lda #0
  sta $2006
  sta PTR
  sta DEST
  tay
  lda #$5C
  sta DEST+1
  ldx #4
name: lda (PTR),y
  sta $2007
  iny
  bne name
  inc PTR+1
  dex
  bne name
  ldx #4
attr: lda (PTR),y
  sta (DEST),y
  iny
  bne attr
  inc PTR+1
  inc DEST+1
  dex
  bne attr
  ldy #31
colour: lda (PTR),y
  sta TL_PAL,y
  dey
  bpl colour
  dec PTR+1            \ line 26, for the greeting
  ldy #$40
  ldx #0
attrs: lda (PTR),y
  sta TL_BRICKS+32,x
  iny
  inx
  cpx #32
  bne attrs
  lda PTR+1
  sec
  sbc #4
  sta PTR+1
  ldy #$40
  ldx #0
tiles: lda (PTR),y
  sta TL_BRICKS,x
  iny
  inx
  cpx #32
  bne tiles
  lda #$81
  sta $5115
  ldx XSAVE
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
CODE TL_DOORS_OPEN \ oTitle.gml 31-55
  lda #3
  ldy TUNNELS
  beq done
  ora #4               \ one of them opens the house
  cpy #2
  bcc done
  ora #8
  cpy #3
  bne done
  ora #16
done: sta TL_OPEN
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
  lda doorx,y
  adc #8               \ carry is clear: cmp has left it so
  sta H_X
  iny
  tya
  bne give
next: iny
  cpy #5
  bcc l
  lda #0
give: sta 0,x
  rts
doorx: .byte 64 144 32 96 160
doory: .byte 176 176 128 128 128
bits: .byte 1 2 4 8 16
END-CODE
CODE TL_GROUND ( -- f ) \ stands, runs, ducks or looks up
  dex
  dex
  ldy #0
  lda H_STATE
  cmp #10
  bcc no
  cmp #14
  bcs no
  dey
no: sty 0,x
  sty 1,x
  rts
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
  sta CAMX
  sta CAMX+1
  sta CAMY+1
  sta SHOWN
  sta BOOMS
  sta ROPESEEN
  sta BLINK
  sta TSHOWN
  sta MODE
  sta PAUSED
  sta IG_ATTACK
  sta IG_ATTACK+1
  lda #24
  sta CAMY
  lda #1
  sta H_ROPECOUNT
  lda #$FF
  sta HELD
  sta HELD+1
  ldx XSAVE
  rts
END-CODE

\ --- what moves ---
CODE TL_ALARM ( a -- f ) \ true in the step in which it ends
  lda 0,x
  sta PTR
  lda 1,x
  sta PTR+1
  ldy #0
  sty 0,x
  sty 1,x
  lda (PTR),y
  beq no
  sec
  sbc #1
  sta (PTR),y
  bne no
  dey
  sty 0,x
  sty 1,x
no: rts
END-CODE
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
CODE TL_WHIPS \ 12 steps from the press on, as hero-actions.fth counts them. Down and B on the ground is no whip
  lda H_WHIPPING
  sta TL_WHIP
  bne running
  lda NEWDOWN
  and #$40
  beq old
  lda H_STATE
  cmp #24              \ turns over an edge
  beq old
  cmp #10
  bcc new
  cmp #14
  bcs new
  lda IN
  and #4
  beq new
old: lda H_WHIPTIMER
  beq out
  bne running
new: lda #1
  sta H_WHIPPING
  lda #13
  sta H_WHIPTIMER
running: ldy H_WHIPTIMER
  dey
  sty H_WHIPTIMER
  cpy #2
  bcs on
  lda #0
  sta H_WHIPPING
on: lda H_FACE+1
  cpy #7
  beq came
  eor #$FF
  cpy #11
  bne out
came: sta IG_ATTACK+1
out: rts
END-CODE

\ --- sprites ---
CODE TL_PICTURE \ of the man on the rope: 0.6 of a picture a step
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
: TL-CLOCK  X_H_CLOCK HERO_BANK WITH-BANK ; \ his clock, that all speeds share, in steps in which he himself does not move
: TL-STAND ( x y -- ) \ the hero's start; x and y of others too, who use his places
  H_Y ! H_X ! 0 TL_IMG ! ;
: TL-BLACK  TL_ALLBLACK WAIT-TICK WAIT-TICK ;
: TL-ROOM
  TL_OFF 0 TL_LOAD TL_DOORS_OPEN
  TL_OPEN C@ 4 AND 0= IF ['] TL_NO5 2 + TL_PATCH ELSE ['] TL_MAN 2 + TL_PATCH THEN
  TL_OPEN C@ 8 AND 0= IF ['] TL_NO9 2 + TL_PATCH THEN
  TL_OPEN C@ 10 AND 0= IF ['] TL_NO13 2 + TL_PATCH THEN
  ['] TL_HOLE 2 + TL_PATCH
  0 TL_GREET C! 0 TL_ROWGO C! TL_ON FF TL_LEVEL C! ;
: TL-BEGIN ( start -- )
  TL_CLEAR TICKS @ 1 OR TL_SEED !
  DUP TL_START C!  TL_MAP
  DUP IF
    TL-BLACK  1 TL_CANPAUSE C!  2 TL_WHO C!  3 TL_STATE C!
    1 = IF 98 B8 TL-STAND 1 ELSE D8 B8 TL-STAND -1 THEN H_FACE !
    TL-ROOM BC TL-LIGHT 1 TL_NEEDDARK C! 0 TL_DARK TITLE-SONG MUSIC_START
  ELSE
    DROP -1 H_FACE !  D8 -20 TL-STAND TL_ALLBLACK TL_TEXT 32 TL_A0 C! 1 TL_NEEDDARK C!
  THEN ;
: TL-HERO
  4 H_HP !
  H_STATE @ E = H_Y @ 20 < AND IF 4 TL_WHO C! 0 TL_IMG ! TL-CLOCK ELSE
    X_REMEMBER COLD_BANK WITH-BANK
    IN C@ X_HERO_STEP LEVEL-DATA WITH-BANK
    TL_WHIPS  H_WHIPTIMER C@ 7 = IF 3 EFFECT THEN
    TL_WHIP C@ 0= H_WHIPPING C@ 0= AND  IN C@ 8 AND 0= 0= AND  TL_GROUND AND IF
      TL_DOOR_AT DUP IF 1C EFFECT MUSIC_STOP 3 TL_WHO C! 1 TL_WAIT C! 1 MODE C! 0 ANIMAT ! 0 H_WHIPTIMER C! THEN TL_DOOR C!
    THEN
    X_NOISE COLD_BANK WITH-BANK EFFECT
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
    TL_WHO C@ 3 = IF TL_WAIT C@ 1 + DUP TL_WAIT C! 1F > IF TL_DOOR C@ TL_EVENT C! THEN THEN
  THEN
  TL_WHO C@ 1 = IF TL_CLIMB THEN
  TL_FLARE C@ IF TL_FVY @ X_H_PIXELS HERO_BANK WITH-BANK TL_FY @ + TL_FY ! TL_FALL THEN
  TL_SPARKS_AGE
  TL_FLARE C@ TL_NEEDDARK C@ AND IF TL_NEAR TL_DARK THEN
  THEN ;
: TL-DRAW
  TL_WHO C@ DUP 2 = SWAP 3 = OR IF X_ANIMATE COLD_BANK WITH-BANK ELSE TL_PICTURE THEN
  0 OAMREADY C! X_DRAW_SPRITES LEVEL-DATA WITH-BANK TL_FIRE TL_GREETS ;
CODE TL_EDGES
  lda #0
  sta PADPRESSED
  sta PADRELEASED
  sta PADREPEATED
  rts
END-CODE
CODE TL_REST \ until two pictures have gone since the step began; the pad is read in each
w: lda TICKS
  cmp TL_LAST
  beq w
  jsr PADS
l: lda TICKS
  sec
  sbc TL_LAST
  cmp #2
  bcc l
  lda TICKS
  sta TL_LAST
  jmp PADS
END-CODE
CODE TL_WIPE \ his RAM, 6600-680F: the light's and others' in the levels, who take it as empty
  lda #0
  tay
l: sta $6600,y
  sta $6700,y
  iny
  bne l
  ldy #15
m: sta $6800,y
  dey
  bpl m
  rts
END-CODE
SHOW
: TL-LEAVE
  0 LOADMASK ! WAIT-TICK WAIT-TICK
  A_EVERY_PICTURE 2 - NMI-HOOK! 0 MODE C! 0 H_ROPECOUNT C! POOL-INIT
  TL_WIPE START_BANK MOBS_HOME C! ;
: TITLE-MAIN ( start -- event )
  TITLE_BANK MOBS_HOME C!
  TL_COPY_HOOK 0 LOADMASK ! WAIT-TICK TL_OFF 0 OAMREADY C!
  POOL-INIT SPRITE-WINDOW-ON TL_TILES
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
