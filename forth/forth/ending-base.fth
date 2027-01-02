\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ ending-base.fth: what the ending (ending.fth) and the credits (credits.fth) have in common. Compiled into the bank of each.
\ RAM of a level's blocks, 6000-65FF, is theirs: strips 6000, hook 6100, all that moves 6400.
HEX
HIDE
6000 CONSTANT EN_BUF     \ three strips of 23: place on the screen high, low, high byte in ExRAM, 10 tiles, 10 ExRAM bytes
6050 CONSTANT EN_JOBS    \ lines of the room that wait for one
6060 CONSTANT EN_COL     \ 30 tiles, 30 ExRAM bytes
6100 CONSTANT EN_NMI     \ copies of EN_HOOK, EN_STRIPOUT, EN_COLOUT
6180 CONSTANT EN_STRIPS
6200 CONSTANT EN_COLS
\ 20 things of 10 bytes: x and y in 1/256, 3 bytes each, and what they change in a step, 2 bytes each
6400 CONSTANT EN_O
0 CONSTANT MAN
A CONSTANT GOLD
14 CONSTANT SPRAY
1E CONSTANT PLAT
28 CONSTANT FLAMES       \ 10
8C CONSTANT POOFS        \ 6
64D0 CONSTANT EN_FG      \ 10: how fast a flame falls
64DA CONSTANT EN_FAGE    \ 10: 0 none, else its picture in tenths + 1
64E4 CONSTANT EN_PAGE    \ 6: steps + 1, 0 none
64F0 CONSTANT EN_BURNS   \ 16... 32: x of the last ones
6510 CONSTANT EN_ALARMS  \ 10
651A CONSTANT EN_STATE   \ of the temple: 2 he runs, 3 lava, 4 burns; of him in the desert
651B CONSTANT EN_TIMER
651C CONSTANT EN_SHAKE
651D CONSTANT EN_ODD
651E CONSTANT EN_OPEN    \ the chest: strips to go
651F CONSTANT EN_BURNN
6520 CONSTANT EN_GOLDON
6521 CONSTANT EN_MANON
6522 CONSTANT EN_POSE    \ first picture of what he does
6523 CONSTANT EN_IMAGE
6524 CONSTANT EN_GRAVITY \ of the treasure
6525 CONSTANT EN_FLOOR   \ 2: what it falls on
6527 CONSTANT EN_LAVAON
6528 CONSTANT EN_ACC
6529 CONSTANT EN_LAVAEND
652A CONSTANT EN_LAVAIMAGE
652B CONSTANT EN_R       \ line of the platform, line in which the fountain begins
652C CONSTANT EN_S
652D CONSTANT EN_JOBN
652E CONSTANT EN_TURN    \ line of the fountain that is next
652F CONSTANT EN_LIFT    \ from the platform's real place to its line
6530 CONSTANT EN_STATUS  \ of the desert's count
6531 CONSTANT EN_SHOWN   \ and what the lines have
6532 CONSTANT EN_COUNT   \ 3
6535 CONSTANT EN_FADING
6536 CONSTANT EN_FADE
6537 CONSTANT EN_BONUS
6538 CONSTANT EN_DIRTY   \ 2: lines 2-17
653A CONSTANT EN_LEFT    \ 3
653D CONSTANT EN_LAST    \ the last words are there
653E CONSTANT EN_BALL_X  \ 2: the temple ending ball, zero before it appears
\ these stay from scene to scene
65A0 CONSTANT EN_SCENE   \ 0 temple, 1 volcano, 2 desert, 3 credits
65A1 CONSTANT EN_NEXT    \ the scene that comes, 4 the end
65A2 CONSTANT EN_NIGHT
65A4 CONSTANT EN_HER    \ damsels have been saved: 3 SCORES, which empties the sum, comes before the credits
65A5 CONSTANT EN_HOLD    \ picture of what he holds, FF nothing
65A6 CONSTANT EN_VIEW    \ 2
65A8 CONSTANT EN_VIEWY
65A9 CONSTANT EN_SONG    \ to be started, OR 100 none
65AA CONSTANT EN_COLGO
65AB CONSTANT EN_COLAT
65AC CONSTANT EN_STRIPN
65AD CONSTANT EN_LETTER  \ from a letter to its tile
65AE CONSTANT EN_SEED    \ 2
\ for a moment
65B0 CONSTANT EN_RL
65B1 CONSTANT EN_RH
65B2 CONSTANT EN_T       \ 6
65B8 CONSTANT EN_KX
65B9 CONSTANT EN_N
65BA CONSTANT EN_M
65BB CONSTANT EN_K
65BC CONSTANT EN_PX      \ 2, 2: a sprite's place
65BE CONSTANT EN_PY
65C0 CONSTANT EN_OI      \ place in OAM
65C1 CONSTANT EN_LINE
65C2 CONSTANT EN_NT
65C3 CONSTANT EN_OLDBANK \ of the effects
65C4 CONSTANT EN_ART_BANK

CODE EN_HOOK \ runs at EN_NMI: sprites, then colours or a line or a column or strips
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
  beq place
nocolours: lda TL_ROWGO
  beq norow
  jsr LN_SENDS
place: lda #$3F
  sta $2006
  lda #0
  sta $2006
  sta $2006
  sta $2006
  beq scroll
norow: lda EN_COLGO
  beq nocol
  jsr EN_COLS
nocol: lda EN_STRIPN
  beq scroll
  jsr EN_STRIPS
scroll: lda EN_VIEW
  sta $2005
  lda EN_VIEWY
  sta $2005
  lda #$A0
  sta $2000
  jmp A_EVERY_PICTURE
END-CODE
CODE EN_HOOKCOPY
  ldy #$7F
h: lda EN_HOOK,y
  sta EN_NMI,y
  dey
  bpl h
  lda #$4C
  sta TL_NMI
  lda #<EN_NMI
  sta TL_NMI+1
  lda #>EN_NMI
  sta TL_NMI+2
  jmp LN_COPIES
END-CODE
CODE EN_DATA \ the pictures' bank at A000: nothing that lies there is called until EN_BACK
  lda EN_ART_BANK
  sta $5115
  rts
END-CODE
CODE EN_BACK
  lda #$81
  sta $5115
  rts
END-CODE
CODE EN_FRESH \ ( nametable -- ) a new picture, no sprites yet
  lda 0,x
  sta EN_NT
  inx
  inx
  stx TL_X
  lda #0
  sta TL_OAM
  sta EN_OI
  jsr EN_DATA
  rts
END-CODE
CODE EN_CLEAR_OBJECTS
  lda #0
  tay
l: sta EN_O,y
  iny
  bne l
  ldy #$9F
m: sta EN_O+$100,y
  dey
  cpy #$FF
  bne m
  rts
END-CODE
: EN_CLEAR \ but not what stays
  EN_CLEAR_OBJECTS
  0 EN_STRIPN C! 0 EN_COLGO C! 0 EN_VIEW ! 0 EN_VIEWY C!
  0 TL_OAM C! 0 TL_PALGO C! 0 TL_ROWGO C! ;
CODE EN_DUE \ Y = alarm: carry set in the step in which it ends
  clc
  lda EN_ALARMS,y
  beq no
  sbc #0               \ carry is clear: 1 less
  sta EN_ALARMS,y
  sec
  beq no
  clc
no: rts
END-CODE
CODE EN_ROLL \ A = n -> 0 to n-1; X and Y stay. xorshift 7, 9, 8
  sta EN_N
  lda EN_SEED+1
  lsr a
  lda EN_SEED
  ror a
  eor EN_SEED+1
  sta EN_SEED+1
  ror a
  eor EN_SEED
  sta EN_SEED
  eor EN_SEED+1
  sta EN_SEED+1
  sta EN_M
  lda #8
  sta EN_K
  lda #0
l: lsr EN_M
  bcc no
  clc
  adc EN_N
no: ror a
  dec EN_K
  bne l
  rts
END-CODE
CODE EN_PUT \ A = picture at EN_PX, EN_PY; not at all if there is no room for the whole of it
  asl a
  tay
  lda EN_PICTURES,y
  clc
  adc #<EN_PIECES
  sta PTR
  lda EN_PICTURES+1,y
  adc #>EN_PIECES
  sta PTR+1
  ldy #0
  lda (PTR),y
  beq full             \ an empty picture
  sta EN_N
  asl a
  asl a
  adc EN_OI
  bcs full
  ldx EN_OI
  sta EN_OI
l: iny
  lda (PTR),y
  sta EN_T
  clc
  adc EN_PY
  sta OAM,x
  lda EN_T
  ora #$7F
  bmi up
  lda #0
up: adc EN_PY+1
  sta EN_T+1
  iny
  lda (PTR),y
  sta OAM+1,x
  iny
  lda (PTR),y
  sta OAM+2,x
  iny
  lda (PTR),y
  sta EN_T
  clc
  adc EN_PX
  sta OAM+3,x
  lda EN_T
  ora #$7F
  bmi left
  lda #0
left: adc EN_PX+1
  ora EN_T+1
  beq in
  lda #$F8             \ over an edge
  sta OAM,x
in: inx
  inx
  inx
  inx
  dec EN_N
  bne l
full: rts
END-CODE
CODE EN_BY \ A more to EN_PX, or to EN_PY with Y = 2
  clc
  pha
  adc EN_PX,y
  sta EN_PX,y
  pla
  ora #$7F
  bmi m
  lda #0
m: adc EN_PX+1,y
  sta EN_PX+1,y
  rts
END-CODE
CODE EN_YBY \ A more
  ldy #2
  jmp EN_BY
END-CODE
CODE EN_LEVEL ( n -- ) \ of fading, 0 none to 10 black
  ldy 0,x
  bpl p
  ldy #0
p: inx
  inx
  cpy #11
  bcc in
  ldy #10
in: lda levels,y
  cmp TL_LEVEL
  beq out
  jmp TL_COLOURS
out: rts
levels: .byte 0 0 1 1 2 2 2 3 3 4 4
END-CODE
CODE EN_TILES \ all sprites are in one set of 8 KB
  ldy HHERO
  lda #LN_BANK
  cmp #ENDING_BANK
  bne art
  lda EN_SCENE
  cmp #1
  bne art
  ldy #0                 \ the volcano shadows, flames and sky dots share one set
art:
  lda EN_ART_BANKS,y
  sta EN_ART_BANK
  lda EN_CHR_HIGH,y
  sta $5130
  lda EN_CHR_LOW,y
  clc
  .rep 8
  sta $5120+I
  adc #1
  .end
  lda #2
  sta $5130
  .rep 4               \ an empty bank for the first two tiles of line 0: the MMC5 fetches them before it knows that the picture has begun
  lda #EN_EMPTY+I
  sta $5128+I
  .end
  rts
END-CODE
CODE EN_LINEAT ( line -- )
  lda 0,x
  inx
  inx
  jmp LN_AT
END-CODE
CODE EN_LARGER \ over TL_ROW, letters of 16 x 16: PTR has the first tile of each, FF none; EN_M letters, EN_T column, EN_N colours. EN_LINE = 0 upper half, 2 lower
  ldx EN_T
  ldy #0
l: lda (PTR),y
  cmp #$FF
  beq next
  ora EN_LINE
  sta TL_ROW,x
  ora #1
  sta TL_ROW+1,x
  lda EN_N
  sta TL_ROW+32,x
  sta TL_ROW+33,x
next: inx
  inx
  iny
  cpy EN_M
  bne l
  rts
END-CODE
CODE EN_LARGE \ A = EN_T: large letters. X = data stack again
  sta EN_T
  lda #$7A
  sta EN_N
  jsr EN_LARGER
  ldx TL_X
  rts
END-CODE
CODE EN_LARGE_AT ( column -- ) \ draw PTR and EN_M at this column
  lda 0,x
  inx
  inx
  stx TL_X
  jmp EN_LARGE
END-CODE
CODE EN_CORNER \ the screen is off: those first tiles have the bank and the colours of the picture's first
  lda #2
  sta $5104
  lda $5C00
  asl a
  asl a
  tay
  .rep 4
  sty $5128+I
  iny
  .end
  bit $2002
  lda #$23
  sta $2006
  lda #$C0
  sta $2006
  lda $5C00
  rol a
  rol a
  rol a
  and #3
  tay
  lda five,y
  sta $2007
  rts
five: .byte 0 $55 $AA $FF
END-CODE
CODE EN_HIDE \ the end of a picture: all other sprites away
  ldx EN_OI
  lda #$F8
h: sta OAM,x
  inx
  inx
  inx
  inx
  bne h
  lda #1
  sta TL_OAM
  jsr EN_BACK
  ldx TL_X
  rts
END-CODE
DECIMAL
