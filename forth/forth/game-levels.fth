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
CODE PALETTE \ then the PPU looks at the top left of page 0
  lda $2002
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
  COPY-SCREEN PALETTE PLAIN-MODE
  A LOADMASK ! WAIT-TICK ;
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
\ --- status bar: lines 8-23 of page 1. Hearts, bombs, ropes, money; seed and level. Only the hearts count so far ---
CODE STATUS_TEXT \ PPU address, length, letters; tiles below 20 are the icons
  .byte $23 $C0 8 $EE $AA $66 $66 $AA $AA $AA $AA
  .byte $20 $22 14 0 1 32 32 4 5 32 32 8 9 32 32 12 13
  .byte $20 $42 27 2 3 32 32 6 7 '4' 32 10 11 '4' 32 14 15 '0' 32 32 32 32 32 32 'L' 'E' 'V' 'E' 'L' 32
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
CODE STATUS
  stx GSAVE
  lda #$55
  sta $5105
  lda $2002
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
end: lda HLEVEL
  jsr DIGIT
  lda #$20
  sta $2006
  lda #$44
  sta $2006
  lda LIFE
  sta SHOWNHP
  jsr DIGIT
  lda #$20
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
  ldx GSAVE
  lda #0
  sta SHOWNPAUSE
  sta $5105
  rts
END-CODE
SHOW
CODE SAY_CHANGES \ one a step, for the NMI
  lda HUDLEN
  bne done
  lda H_HP+1
  asl a
  lda #0
  bcs none
  lda H_HP
none: cmp SHOWNHP
  beq pause
  sta SHOWNHP
  ora #$30
  sta HUDBUF
  lda #$44
  ldy #1
send: sta HUDAT
  lda #$20
  sta HUDAT+1
  sty HUDLEN
done: rts
pause: lda PAUSED
  cmp SHOWNPAUSE
  beq done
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
  ldy #7
  bne send
words: .byte 'L' 'E' 'V' 'E' 'L' 32 'P' 'A' 'U' 'S' 'E' 'D'
END-CODE

HIDE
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
: VIEW \ a finished level comes on the screen, with the hero in front of the entrance
  CURTAIN
  SIZES RESTING  ['] SETUP WITH-LEVEL NMI-ON  SIZES
  START-CELL ['] HERO-INIT WITH-LEVEL  LIFE C@ H_HP !  BLOCKS-START ALTAR-START
  POOL-INIT ONLY-CREATURES  COLD_BANK MOBS_HOME C!  MOBS-INIT
  CAMERA  TARGETX @ CAMX !  TARGETY @ CAMY !
  STATUS ['] INIT_SCREEN WITH-LEVEL  REMEMBER ANIMATE
  ['] WAKE-OBJECTS WITH-LEVEL SHOW-CREATURES DRAW-SPRITES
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
: NEW-CAVE  4 LIFE C!  NEW-SEED  1 HLEVEL C!  0 HSTATE C!  0 HHERO C!  0 WANTED C!  0 DEFILED C! ;
: GRANT ( wish -- )
  CURTAIN
  DUP 1 = IF
    HLEVEL C@ 4 U< IF 2 PICTURE  HLEVEL C@ 1 + HLEVEL C! ELSE
      LIFE C@ NEW-CAVE LIFE C! THEN
  THEN
  2 = IF NEW-CAVE THEN
  MAKE-LEVEL VIEW ;
CODE PRESSED ( -- bits ) \ buttons that went down since the last look
  jsr PADS
  dex
  dex
  lda OLDPAD
  eor #$FF
  and PAD
  sta 0,x
  lda #0
  sta 1,x
  lda PAD
  sta OLDPAD
  rts
END-CODE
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
  4 LIFE C!  WAIT-START
  WISH @ 0= IF 2 WISH ! THEN ;
DECIMAL
