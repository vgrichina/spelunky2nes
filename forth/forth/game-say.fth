\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-say.fth: what the shopkeepers, Kali and he himself say: two lines where the status bar is, for as long as in the original.
\ In bank 7, with the texts of compiler/game-texts.js. TALK-STEP is called at the end of each step, TALK_WRITE by SAY_CHANGES.
HEX
7DEB CONSTANT TALKNOW   \ number of the text, 0 none
7DEC CONSTANT TALKTIME  \ steps that it still stands
7DED CONSTANT TALKPOS   \ 0 the status bar is there, 1-5 this piece of the text comes next, 6 it stands, 7-B the status bar comes back
7DEE CONSTANT TALKMET   \ who has said welcome, a bit for each shopkeeper
7DEF CONSTANT TALKN     \ low two bytes of its number
7E45 CONSTANT TALKN_HI  \ third byte
7DF1 CONSTANT TALKBOMBS \ a step ago
7DF2 CONSTANT TALKROPES
7FC5 CONSTANT TALKGEAR  \ a step ago, 2 bytes; the count between the levels has them too
\ zero page: GX the column, GY the line, GI bit 7 = letters go into HUDBUF, GPX the first column of the piece
CODE TALK_NUMBER \ A = text, GX, GY, GX+1 = its three-byte number
  tay
  lda SAY_TIMES,y
  sta TALKTIME
  cpy TALKNOW
  bne new
  lda GX
  cmp TALKN
  bne new
  lda GY
  cmp TALKN+1
  bne new
  lda GX+1
  cmp TALKN_HI
  bne new
  ldy TALKPOS
  beq new2
  cpy #7
  bcc same
new2: ldy TALKNOW
new: sty TALKNOW
  lda GX
  sta TALKN
  lda GY
  sta TALKN+1
  lda GX+1
  sta TALKN_HI
  lda #1
  sta TALKPOS
same: rts
END-CODE
CODE TALK \ A = text, GX and GY = its number
  ldy #0
  sty GX+1
  jmp TALK_NUMBER
END-CODE
CODE TALK_TIMES \ A, Y = low and high byte to begin with; 500 more for each level
  sta GX
  sty GY
  ldy HLEVEL
l: lda GX
  clc
  adc #$F4
  sta GX
  lda GY
  adc #1
  sta GY
  dey
  bne l
  rts
END-CODE
CODE TALK_KISS \ GX, GY, GX+1 = 5000 * level * A
  sta GTMP
  lda #0
  sta GX
  sta GY
  sta GX+1
k: ldy HLEVEL
l: lda GX
  clc
  adc #$88
  sta GX
  lda GY
  adc #$13
  sta GY
  lda GX+1
  adc #0
  sta GX+1
  dey
  bne l
  dec GTMP
  bne k
  rts
END-CODE
CODE TALK_WAITS \ carry set: a shopkeeper who is awake waits or goes after him
  ldy IG_CREATURES
l: dey
  bmi no
  ldx IG_CORDER,y
  lda OTYPE,x
  cmp #T_SHOPKEEPER
  bne l
  lda OFL,x
  lsr a
  bcc l
  lda OXF,x
  beq yes
  cmp #5
  bne l
yes: sec
  rts
no: clc
  rts
END-CODE
CODE TALK_WARES \ carry set: a step ago he held something with a price, and heard it
  lda TALKTIME
  cmp #199
  bne no
  lda TALKNOW
  cmp #SAY_GOODS
  bcc no
  cmp #SAY_WELCOME
  bcs no
  sec
  rts
no: clc
  rts
END-CODE
CODE TALK_GOT \ purchases, or new gear, bombs and ropes
  lda IG_BOUGHT
  beq pickup
  cmp #T_DAMSEL
  bne ware
  ldy #20
  bne paid
ware: sec
  sbc #T_PASTE
  cmp #20
  bcs pickup
  tay
paid: lda SAY_BOUGHT,y
  beq pickup
  pha
  lda #0
  sta GX
  sta GY
  pla
  jsr TALK
  lda #80
  sta TALKTIME
  bne out
pickup: lda BOMBS
  sec
  sbc TALKBOMBS
  ldy #SAY_BOMBS3
  cmp #3
  beq more
  ldy #SAY_BOMBS12
  cmp #12
  beq more
  lda ROPES
  sec
  sbc TALKROPES
  ldy #SAY_ROPES3
  cmp #3
  beq more
  lda TALKGEAR
  eor #$FF
  and H_GEAR_LO
  ldy #SAY_GEAR
  cmp #0
  bne bit
  lda TALKGEAR+1
  eor #$FF
  and H_GEAR_HI
  and #$3F
  beq out
  ldy #SAY_GEAR+8
bit: lsr a
  bcs more
  iny
  bne bit
more: lda #0
  sta GX
  sta GY
  tya
  jsr TALK
out: lda #0
  sta IG_BOUGHT
  lda BOMBS
  sta TALKBOMBS
  lda ROPES
  sta TALKROPES
  lda H_GEAR_LO
  sta TALKGEAR
  lda H_GEAR_HI
  sta TALKGEAR+1
  rts
END-CODE
CODE TALK_DUE \ Carry set: Y = text. Alarms 0, 1 and 4 of oPlayer1.gml.
  lda LTIME+1
  bne late
  ldy LTIME
  cpy #10
  beq first
  cpy #220
  beq second
  clc
  rts
second: lda HFLAGS
  and #1
  bne follow
  lda GEN_FLAGS
  and #4
  bne follow
  lda GEN_FLAGS           \ a lit cemetery can announce both the graves and the water
  and #3
  cmp #3
  beq lake
  bne cityPit
late: cmp #1
  bne ghost
  lda LTIME
  cmp #$AE                \ 430: two earlier messages have had their turn
  bne out
  lda HFLAGS
  and #1
  bne third
  lda GEN_FLAGS
  and #4
  beq out
  bne cityPit
third: lda GEN_FLAGS
  and #3
  cmp #3
  bne cityPit
  ldy #SAY_WATER
  bne say
ghost: cmp #$0E           \ two minutes: 3601 steps
  bne out
  lda LTIME
  cmp #$11
  bne out
  lda HLEVEL
  cmp #2
  bcc out
  cmp #16
  beq out
  lda H_GEAR_HI
  and #32
  bne out
  ldy #SAY_GHOST
  bne say
first: lda HFLAGS
  and #1
  beq lit
  ldy #SAY_SHINING
  lda H_GEAR_HI
  and #32
  bne say
  ldy #SAY_DARK
  bne say
lit: ldy #SAY_MARKET
  lda GEN_FLAGS
  and #4
  bne say
  jsr snakes
  bcs say
  jmp graves
follow: jsr snakes
  bcs say
  lda HFLAGS
  and #1
  beq water
graves: ldy #SAY_GRAVES
  lda GEN_FLAGS
  and #2
  bne say
water: lda GEN_FLAGS
  and #1
  bne lake
  ldy #SAY_FUR            \ a yeti king's cave, an alien ship
  bit GEN_FLAGS
  bvs say
  ldy #SAY_PSYCHIC
  lda GEN_FLAGS
  and #$20
  bne say
  ldy #SAY_CITY
  lda GEN_FLAGS+1
  and #2
  bne say
  beq pit
lake: ldy #SAY_LAKE
  bne say
cityPit: lda GEN_FLAGS+1
  and #2
  beq out
pit: ldy #SAY_ALTAR
  lda GEN_FLAGS
  bpl out
say: sec
  rts
out: clc
  rts
snakes: ldy #SAY_PIT
  lda HFLAGS
  lsr a
  lsr a
  rts
END-CODE
CODE TALK_BEGIN
  jsr TALK_DUE
  bcc out
  lda #0
  sta GX
  sta GY
  tya
  jmp TALK
out: rts
END-CODE
CODE TALK_SAID \ what the items' code has noted in IG_SAY
  lda IG_SAY
  beq out
  ldy #0
  sty GY
  sty GX+1
  sty IG_SAY
  asl a                \ bit 7: his own sacrifice, the damsel
  bcc theirs
  iny
theirs: sty GX
  lsr a
  pha
  ldy #0
  cmp #2
  beq bet
  cmp #4
  beq bet
  cmp #6
  beq kiss
  cmp #8
  beq dice
  cmp #9
  beq dice
  cmp #10
  bcc say
  cmp #13
  bcs say
  lda IG_MURDER
  beq say
  pla
  lda #SAY_CRIMES
  jmp TALK
bet: lda #$E8
  ldy #3
  jsr TALK_TIMES
  jmp say
kiss: jsr TALK_WARES   \ too poor for what he held: then it is the damsel's price
  lda #1
  bcc price
  lda #3
price: jsr TALK_KISS
  jmp say
dice: ldy #63
d: lda OTYPE,y
  cmp #T_DICE
  bne n
  lda OANIM,y
  clc
  adc GX
  sta GX
n: dey
  bpl d
say: pla
  jmp TALK_NUMBER
out: rts
END-CODE
CODE TALK_GOODS \ he holds something with a price, and the shopkeeper waits or goes after him
  lda HELD+1
  bmi out
  dex
  dex
  sta 1,x
  lda HELD
  sta 0,x
  ldy #$DB            \ ITEM-PRICE
  jsr IG_SHOP_CALL
  lda 2,x
  sta GX
  lda 3,x
  sta GY
  lda 0,x
  sta GX+1
  .rep 4
  inx
  .end
  ora GY
  ora GX
  beq out
  stx GSAVE
  jsr TALK_WAITS
  ldx GSAVE
  bcc out
  ldy HELD
  lda OTYPE,y
  cmp #T_DAMSEL
  beq she
  cmp #IT_ANKH
  beq ankh
  sec
  sbc #T_PASTE-SAY_GOODS
  jmp TALK_NUMBER
she: lda #SAY_DAMSEL
  jmp TALK_NUMBER
ankh: lda #SAY_DAMSEL+1
  jmp TALK_NUMBER
out: rts
END-CODE
CODE TALK_WELCOME \ he is in a shop for the first time: objects/oShopkeeper.gml, welcomed
  stx GSAVE
  lda IG_THIEF
  ora IG_MURDER
  bne out
  lda H_X
  sta GX
  lda H_X+1
  jsr column
  sta GTMP
  lda H_Y
  sta GX
  lda H_Y+1
  jsr row
  asl a
  asl a
  ora GTMP
  sta GI
  ldy IG_CREATURES
k: dey
  bmi out
  ldx IG_CORDER,y
  lda OTYPE,x
  cmp #T_SHOPKEEPER
  bne k
  lda OFL,x
  lsr a
  bcc k
  lda OXF,x
  bne k
  sty GPX
  lda OXL,x
  sta GX
  lda OXH,x
  jsr column
  sta GTMP
  lda OYL,x
  sta GX
  lda OYH,x
  jsr row
  asl a
  asl a
  ora GTMP
  cmp GI
  bne n
  lda OEXTRA,x         \ his number and the kind of his shop
  lsr a
  lsr a
  lsr a
  and #7
  tay
  lda bits,y
  bit TALKMET
  bne n
  ora TALKMET
  sta TALKMET
  lda OEXTRA,x
  and #7
  pha
  lda #0
  sta GX
  sta GY
  sta GX+1
  pla
  pha
  cmp #6
  bcc say
  beq dice
  lda #1
  jsr TALK_KISS
  jmp say
dice: lda #$E8
  ldy #3
  jsr TALK_TIMES
say: pla
  clc
  adc #SAY_WELCOME
  jsr TALK_NUMBER
n: ldy GPX
  jmp k
out: ldx GSAVE
  rts
column: ldy #3         \ GX, A = x: A = its column of rooms: they are 160 x 128, 16 from the edge
c: pha
  lda GX
  cmp xl-1,y
  pla
  pha
  sbc xh-1,y
  pla
  bcs c2
  dey
  bne c
c2: tya
  rts
row: ldy #3
r: pha
  lda GX
  cmp yl-1,y
  pla
  pha
  sbc yh-1,y
  pla
  bcs c2
  dey
  bne r
  tya
  rts
xl: .byte 176 80 240
xh: .byte 0 1 1
yl: .byte 144 16 144
yh: .byte 0 1 1
bits: .byte 1 2 4 8 16 32 64 128
END-CODE
CODE TALK-STEP
  lda LTIME+1
  bne on
  lda LTIME
  cmp #2
  bcs on
  lda #0
  sta IG_SAY
  jmp first
on: lda TALKTIME
  beq new
  dec TALKTIME
  bne new
  lda #0
  sta TALKNOW
  lda TALKPOS
  beq new
  lda #7
  sta TALKPOS
new: lda HLEVEL
  bne cave
  lda #PRACTICE_BANK
  ldy #PRACTICE_PROMPT_DOOR
  jmp IG_FAR
cave: jsr TALK_BEGIN
first: jsr TALK_GOT
  lda LTIME+1
  bne all
  lda LTIME
  cmp #2
  bcs all
  lda #0               \ what he brings along is not new
  sta TALKTIME
  sta TALKPOS
  sta TALKNOW
  rts
all: lda H_GEAR_HI       \ ankh 16 and Hedjet 32: their icons are bits 1 and 2
  lsr a
  lsr a
  lsr a
  eor HUD_RELICS
  and #6
  eor HUD_RELICS
  sta HUD_RELICS
  jsr TALK_SAID
  lda IG_SHOP
  bmi end
  jsr TALK_GOODS
  jsr TALK_WELCOME
end: lda TALKPOS
  bne out
  lda TALKTIME
  beq out
  lda #1               \ after a pause
  sta TALKPOS
out: rts
END-CODE

CODE BAR \ the icons of the status bar and what is empty: STATUS_TEXT in game-hud.fth
  .byte 32 0 1 32 32 4 5 32 32 8 9 32 32 12 13
  .byte 32 32 32 32 32 32 32 32 32 32 32 32 32 32 32
  .byte 32 2 3 32 32 6 7 32 32 10 11 32 32 14 15
END-CODE
CODE TALK_PUT \ A = a letter at GX, which goes on
  bit GI
  bpl c
  pha
  lda GX
  sec
  sbc GPX
  cmp #15
  bcs no
  tay
  pla
  sta HUDBUF,y
c: inc GX
  rts
no: pla
  inc GX
  rts
END-CODE
CODE TALK_POINT \ PTR = text Y + 1
  lda SAY_LOW,y
  clc
  adc #<SAY_TEXT
  sta PTR
  lda SAY_HIGH,y
  adc #>SAY_TEXT
  sta PTR+1
  rts
END-CODE
CODE TALK_LINE \ line GY of the text, from column GX on
  ldy TALKNOW
  bmi practice
  dey
  jsr TALK_POINT
  jmp ready
practice: lda #<PRACTICE_BUFFER
  sta PTR
  lda #>PRACTICE_BUFFER
  sta PTR+1
ready: lda GY
  sta GTMP
  ldy #0
l: lda (PTR),y
  beq out
  iny
  cmp #1
  bne in
  dec GTMP
  bpl l
  rts
in: bit GTMP
  bmi out
  ldx GTMP
  bne l                \ it is in the next line
  cmp #$20
  bcs put
  cmp #2
  beq number
  sta N0
  tya
  pha
  lda PTR
  pha
  lda PTR+1
  pha
  lda TALKN            \ 4: THE or YOUR, behind the names
  ora #32
  ldy N0
  cpy #4
  beq word
  lda HEAD             \ the seed says who it is
  and #31
word: clc
  adc #SAY_NAMES
  tay
  jsr TALK_POINT
  ldy #0
n: lda (PTR),y
  beq named
  iny
  sty N0
  jsr TALK_PUT
  ldy N0
  bne n
named: pla
  sta PTR+1
  pla
  sta PTR
  pla
  tay
  jmp l
number: tya
  pha
  lda TALKN
  sta N0
  lda TALKN+1
  sta N0+1
  lda TALKN_HI
  sta N0+2
  ldy #16              \ behind the letters
  jsr DIGITS
  sty NWIDTH
  ldy #16
d: lda HUDBUF,y
  iny
  sty N0
  jsr TALK_PUT
  ldy N0
  cpy NWIDTH
  bcc d
  pla
  tay
  jmp l
put: sty N0
  jsr TALK_PUT
  ldy N0
  jmp l
out: rts
END-CODE
CODE TALK_WRITE \ a piece for the NMI, which may write 24 letters in a step. HUDLEN is 0
  stx GSAVE
  ldy TALKPOS
  bne talking
  jmp HUD_EXTRAS
talking: lda PAUSED
  lsr a
  bcc p
  cpy #7
  bcs p
  ldy #7               \ the status bar says PAUSED
  sty TALKPOS
p: cpy #6
  bcc text
  bne back
  ldx GSAVE
  rts
text: inc TALKPOS
  lda #$5A             \ colours of its two lines
  dey
  beq colours
  dey
  tya
  lsr a
  sta GY
  lda #0
  sta GI
  sta GX
  bcc left
  lda #15
left: sta GPX
  lda #$20
  ldx #14
b: sta HUDBUF,x
  dex
  bpl b
  tya
  pha
  jsr TALK_LINE        \ how long it is
  lda #30
  sec
  sbc GX
  lsr a
  sta GX
  lda #$80
  sta GI
  jsr TALK_LINE
  pla
  tay
at: lda places,y
  sta HUDAT
  lda #$20
  sta HUDAT+1
  lda #15
  sta HUDLEN
  ldx GSAVE
  rts
colours: ldx #7
c: sta HUDBUF,x
  dex
  bpl c
ink: lda #$C0
  sta HUDAT
  lda #$23
  sta HUDAT+1
  lda #8
  sta HUDLEN
  ldx GSAVE
  rts
back: inc TALKPOS
  tya
  sec
  sbc #7
  tay
  cpy #4
  beq last
  lda ends,y
  tax
  tya
  pha
  ldy #14
i: lda BAR,x
  cmp #8                 \ heart and bomb glyphs
  bcs letter
  lda AREA_NUMBER
  bne icon
  lda BAR,x
  cmp #4
  bcc heart
  clc
  adc #MINE_BOMB_OFFSET
  bne letter
heart: lda #$20          \ the mine heart is in OAM
  bne letter
icon: lda BAR,x
letter: sta HUDBUF,y
  dex
  dey
  bpl i
  pla
  tay
  jmp at
last: ldx #7
  ldy #7
  lda AREA_NUMBER
  bne k
  ldy #15
k: lda HUD_INKS,y
  sta HUDBUF,x
  dey
  dex
  bpl k
  stx SHOWNHP          \ all numbers are new
  stx SHOWNBOMBS
  stx SHOWNROPES
  stx SHOWNMONEY+2
  stx SHOWNPAUSE
  inx
  stx SHOWNMODE
  stx TALKPOS
  jsr HUD_CLEAR
  jmp ink
places: .byte $21 $30 $41 $50
ends: .byte 14 29 44 29
END-CODE
DECIMAL
