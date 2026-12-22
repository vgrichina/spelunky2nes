\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-levels.fth: what runs between levels, in bank 21: start, still pictures, a new level, status bar, wishes, game over.
HEX HIDE
CODE CLEAR-RAM \ all but the stacks and what COLD has set; no interrupt runs yet
  ldx #0
  txa
page: sta $0200,x
  sta $0400,x
  sta $0500,x
  sta $0600,x
  sta $0700,x
  inx
  bne page
  ldx #$20
three: sta $0300,x
  inx
  bne three
  ldx #$80
zero: sta 0,x
  inx
  cpx #$F0
  bne zero
  ldx #$80             \ the data stack is empty here
  rts
END-CODE
CODE POWER-UP \ the reset leaves the PPU off
  sei
  lda #0
  sta $5204
  rts
END-CODE
\ No word reads $2002 while the NMI is on: in the very moment the picture ends that would swallow the NMI, and a tick of the sound with it.
\ All write $2006 in pairs, so it needs no reset. INIT_SCREEN of the engine does read it, so WAIT-TICK goes before it.
CODE PALETTE \ then the PPU looks at the top left of page 0
  lda #$3F
  sta $2006
  ldy #0
  sty $2006
l: lda LEVEL_COLOURS,y
  sta $2007
  iny
  cpy #32
  bne l
  lda #$3F             \ away from the palette, or its colour would show
  sta $2006
  lda #0
  sta $2006
  sta $2006
  sta $2006
  sta $2005
  sta $2005
  rts
END-CODE
CODE PLAIN-MODE \ one name table with ExRAM, no split
  lda #0
  sta $5204
  sta $5105
  sta $5130
  lda #1
  sta $5104
  sta $5101
  rts
END-CODE
: CURTAIN ( -- ) \ black, and the engine asleep
  0 LOADMASK !  1 LOADING !  WAIT-TICK WAIT-TICK ;
: PICTURE ( n -- )
  DUP COPY-SCREEN  DUP 2 = IF 0 MORE THEN  DUP 3 = IF 3 MORE THEN  PALETTE PLAIN-MODE
  0 TALLY-SPRITES  DUP 2 = IF 1 MORE THEN  3 = IF 4 MORE THEN
  1E LOADMASK ! WAIT-TICK ;
CODE RESTING \ things that lie still become part of the background, if the cell is empty; the first one shows
  stx GSAVE
  lda #<THINGS
  sta DEST
  lda #>THINGS
  sta DEST+1
next: ldy #0
  lda (DEST),y
  beq end
  tax
  lda REST_LOOKS,x     \ its look
  beq skip
  sta TEMP
  cpx #T_DICE
  bne cell
  ldy #3               \ dice show 1-6
  clc
  adc (DEST),y
  sec
  sbc #1
  sta TEMP
cell: ldy #2
  lda (DEST),y
  sta $5205
  lda COLS
  sta $5206
  dey
  lda $5205
  clc
  adc (DEST),y
  sta PTR
  lda $5206
  adc #>KIND
  sta PTR+1
  ldy #0
  lda (PTR),y
  bne skip
  lda PTR
  clc
  adc #$10
  sta PTR
  lda PTR+1
  adc #9
  sta PTR+1
  lda (PTR),y
  cmp #L_BLOCKS        \ no longer a plain wall or picture: an earlier thing
  bcs skip
  lda TEMP
  sta (PTR),y
skip: clc
  lda DEST
  adc #4
  sta DEST
  bcc next
  inc DEST+1
  bne next
end: ldx GSAVE
  rts
END-CODE
\ --- status bar: lines 8-23 of page 1. Hearts, bombs, ropes, money; seed and level ---
CODE STATUS_TEXT \ PPU address, length, letters; tiles below 20 are the icons
  .byte $23 $C0 8 $EE $AA $66 $66 $AA $AA $AA $AA
  .byte $20 $22 14 0 1 32 32 4 5 32 32 8 9 32 32 12 13
  .byte $20 $42 27 2 3 32 32 6 7 32 32 10 11 32 32 14 15 32 32 32 32 32 32 32 32 32 32 32 32 32
  .byte 0
END-CODE
CODE DIGIT \ low half of A
  and #15
  cmp #10
  bcc d
  adc #6
d: adc #$30
  sta $2007
  rts
END-CODE
SHOW
CODE SAY_CHANGES \ one a step, for the NMI
  lda HUDLEN
  beq free
  rts
free: lda PAUSED
  cmp SHOWNPAUSE
  beq life
  sta SHOWNPAUSE
  tay
  beq p0
  ldy #6
p0: stx GSAVE
  ldx #0
l: lda words,y
  sta HUDBUF,x
  iny
  inx
  cpx #6
  bcc l
  ldx GSAVE
  lda PAUSED
  eor #1
  beq p1
  lda HLEVEL
  ora #$10
p1: ora #$20
  sta HUDBUF+6
  lda #$57
  sta HUDAT
  ldy #7
  jmp go
life: lda H_HP+1
  asl a
  lda #0
  bcs none
  lda H_HP
none: cmp SHOWNHP
  beq bomb
  sta SHOWNHP
  ldy #$44
  bne two
bomb: lda BOMBS
  cmp SHOWNBOMBS
  beq rope
  sta SHOWNBOMBS
  ldy #$48
  bne two
rope: lda ROPES
  cmp SHOWNROPES
  beq cash
  sta SHOWNROPES
  ldy #$4C
two: sta N0
  lda #0
  sta N0+1
  sta N0+2
  lda #2
number: sta NWIDTH     \ this many cells from Y on
  sty HUDAT
  stx GSAVE
  ldy #0
  jsr DIGITS
  ldx GSAVE
pad: cpy NWIDTH
  bcs go
  lda #$20
  sta HUDBUF,y
  iny
  bne pad
go: lda #$20
  sta HUDAT+1
  sty HUDLEN
  rts
cash: ldy #2
c: lda MONEY,y
  cmp SHOWNMONEY,y
  bne new
  dey
  bpl c
  rts
new: ldy #2
m: lda MONEY,y
  sta SHOWNMONEY,y
  sta N0,y
  dey
  bpl m
  ldy #$50
  lda #6
  bne number
words: .byte 'L' 'E' 'V' 'E' 'L' 32 'P' 'A' 'U' 'S' 'E' 'D'
END-CODE
HIDE
CODE STATUS
  stx GSAVE
  lda #$55
  sta $5105
  lda #$20
  sta $2006
  ldy #0
  sty $2006
  ldx #128
clear: sta $2007       \ 20 is a space too
  dex
  bne clear
next: lda STATUS_TEXT,y
  beq end
  sta $2006
  iny
  lda STATUS_TEXT,y
  sta $2006
  iny
  ldx STATUS_TEXT,y
  iny
l: lda STATUS_TEXT,y
  sta $2007
  iny
  dex
  bne l
  beq next
end: lda #$20
  sta $2006
  lda #$37
  sta $2006
  ldx #3
seed: lda HEAD,x
  lsr a
  lsr a
  lsr a
  lsr a
  jsr DIGIT
  lda HEAD,x
  jsr DIGIT
  dex
  bpl seed
  stx SHOWNHP          \ all numbers are new
  stx SHOWNBOMBS
  stx SHOWNROPES
  stx SHOWNMONEY+2
  stx SHOWNPAUSE
  ldx GSAVE
more: jsr SAY_CHANGES
  lda HUDLEN
  beq all
  lda HUDAT+1
  sta $2006
  lda HUDAT
  sta $2006
  ldy #0
w: lda HUDBUF,y
  sta $2007
  iny
  cpy HUDLEN
  bcc w
  lda #0
  sta HUDLEN
  beq more
all: sta $5105
  rts
END-CODE

CODE SIZES \ of the mines, for the engine
  stx GSAVE
  lda #42
  sta COLS
  lda #34
  sta ROWS
  ldx #7
l: lda most,x
  sta MAXX,x
  dex
  bpl l
  lda #SPRITE_TILES
  sta $5123
  lda #SPRITE_TILES+1
  sta $5127
  lda #0
  ldx #$2F
clear: sta $7DD0,x     \ what game-hero.fth remembers of the last level, but not LIFE
  cpx #$16
  bne n
  dex
n: dex
  bpl clear
  ldx GSAVE
  rts
most: .byte $A0 1 $51 1 $60 1 $30 1   \ 416 337 352 304
END-CODE
CODE START-CELL ( -- x y ) \ middle of the entrance
  dex
  dex
  dex
  dex
  ldy #1
  jsr one
  inx
  inx
  ldy #0
  jsr one
  dex
  dex
  rts
one: lda HSTART,y
  sty TEMP
  ldy #0
  sty 1,x
  .rep 4
  asl a
  rol 1,x
  .end
  ora #8
  ldy TEMP
  sta 0,x
  rts
END-CODE
CODE NEW-LEVEL
  ldy #23              \ GAINED, LTIME, KILLS, LOOT
  lda #0
l: sta GAINED,y
  dey
  bpl l
  iny
  sty BLINK
  sty TSHOWN
  rts
END-CODE
CODE NEW-GAME
  ldy #$5F
  lda #0
l: sta BOMBS,y
  dey
  bpl l
  lda #4
  sta LIFE
  sta BOMBS
  sta ROPES
  rts
END-CODE
: VIEW \ a finished level comes on the screen, with the hero in front of the entrance
  CURTAIN
  SIZES RESTING  ['] SETUP WITH-LEVEL NMI-ON  SIZES
  START-CELL ['] HERO-INIT WITH-LEVEL  LIFE C@ H_HP !  BLOCKS-START BLOCKS-REBUILD ALTAR-START
  COLD_BANK MOBS_HOME C!  POOL-INIT MOBS-INIT  POOL-INIT 0 68D8 C! \ away with the giant spider, it has no pictures yet; 68D8 = MCOUNT of mobs.fth
  ONLY-CREATURES TRAPS-INIT \ THROTTLE_ENABLED stays 0: with 1, those far away would skip steps after a late one
  CAMERA  TARGETX @ CAMX !  TARGETY @ CAMY !
  STATUS WAIT-TICK ['] INIT_SCREEN WITH-LEVEL  REMEMBER ANIMATE
  ['] WAKE-OBJECTS WITH-LEVEL SHOW-CREATURES  NEW-LEVEL  DRAW-SPRITES
  PADS PADS-CONSUME PAD C@ IN C!
  WAIT-TICK  SEND  0 LOADING !  WAIT-READY  1 ATOMIC ! ;

\ --- wishes ---
CODE NEW-SEED \ steps by a constant and stirs in the time
  clc
  lda HEAD
  adc #$B1
  eor TICKS            \ the low half counts most: the high one only moves each roll
  sta HEAD
  lda HEAD+1
  adc #$79
  eor TICKS+1
  sta HEAD+1
  lda HEAD+2
  adc #$37
  eor TICKS
  sta HEAD+2
  lda HEAD+3
  adc #$9E
  eor TICKS+1
  sta HEAD+3
  rts
END-CODE
: NEW-CAVE  NEW-SEED  1 HLEVEL C!  0 HSTATE C!  0 HHERO C!  0 WANTED C!  0 DEFILED C! ;
: GRANT ( wish -- )
  CURTAIN
  DUP 1 = IF
    2 PICTURE  HLEVEL C@ 4 U< IF HLEVEL C@ 1 + HLEVEL C! ELSE NEW-CAVE THEN  MAKE-LEVEL 2 MORE
  ELSE  DUP 2 = IF NEW-GAME NEW-CAVE THEN  MAKE-LEVEL THEN
  DROP VIEW ;
: WAIT-START ( -- ) \ or a wish of a test
  FF OLDPAD C!  BEGIN WAIT-TICK PRESSED 90 AND WISH @ OR UNTIL ;
: GAME-OVER
  CURTAIN MUSIC_STOP 3 PICTURE WAIT-START
  WISH @ 0= IF 2 WISH ! THEN ;

SHOW
: FULFIL
  WISH @ 4 = IF 0 WISH ! GAME-OVER THEN
  CAVE-SONG MUSIC_START  WISH @ 0 WISH ! GRANT ;
\ The first seed is what RAM holds at power-on, not set by anyone on purpose, with the number of frames until START
\ stirred in: RAM is the same every time in many emulators, the moment of the button is not.
: START-GAME
  POWER-UP COLD CLEAR-RAM HOME  LEVEL-DATA DATA_BANK C!  0 HFLAGS C!
  0 HUDGO C!  SOUND-ON  ['] EVERY-PICTURE NMI-HOOK!
  1 LOADING !   ['] SETUP WITH-LEVEL NMI-ON
  0 PICTURE  TITLE-SONG MUSIC_START
  NEW-GAME  WAIT-START
  WISH @ 0= IF 2 WISH ! THEN ;
DECIMAL
