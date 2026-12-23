\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-area.fth: levels 5-16 in the game, in bank 27: which area a level is in, and how it is made.
\ What differs between the areas is in their data banks, 2 and 72-75: pictures, colours, and at D800 a block of tables with the code
\ that loads it, game-area-bank.fth. compiler/game-areas.js puts them there and says what is in the block.
HEX
7EE0 CONSTANT GEN_FLAGS \ 14 bytes from the generator of levels 5-16, GEN-DOOR.md
7EE2 CONSTANT GEN_STATE \ goes with the game from level to level
7EE3 CONSTANT GEN_ROWS
A0 CONSTANT GEN_BANK3
71EB CONSTANT IG_AREA
CODE AREA ( -- n ) \ of the level HLEVEL: 0 mines, 1 jungle, 2 ice caves, 3 temple, 4 Olmec
  dex
  dex
  lda HLEVEL
  sec
  sbc #1
  lsr a
  lsr a
  cmp #3
  bne n
  ldy HLEVEL
  cpy #16
  bcc n
  lda #4
n: cmp #5              \ a test may write anything
  bcc ok
  lda #0
ok: sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE AREA-BANK ( n -- )
  ldy 0,x
  lda banks,y
  sta DATA_BANK
  inx
  inx
  rts
banks: .byte $82 $C8 $C9 $CA $CB
END-CODE
: AREA-WORK ( n -- ) ['] TITLE_DOOR DATA_BANK C@ WITH-BANK ; \ 0 the tables, 1 things that lie still, 2 windows of the sprites, 3 the level's height
: USE-AREA ( n -- ) AREA-BANK 0 AREA-WORK ; \ again after all that uses 6710-676F: the rooms between the levels, and the generators
: USE-LEVEL  AREA USE-AREA ;
CODE MINES-FLAGS
  lda #0
  ldy #13
l: cpy #2
  beq n
  sta GEN_FLAGS,y
n: dey
  bpl l
  lda #34
  sta GEN_ROWS
  rts
END-CODE
CODE NEXT-RANDOM \ the game goes on with the same random numbers
  ldy #3
l: lda $90,y
  sta MRANDOM,y
  dey
  bpl l
  rts
END-CODE
CODE ABYSS \ the ice caves have no floor: nothing in the three rows under their 38, where a higher level may have left walls
  lda GEN_ROWS
  cmp #38
  bne done
  ldy #125
  lda #0
l: sta $663C,y         \ KIND + 38 * 42
  dey
  bpl l
done: rts
END-CODE
: NEW-MAP ( -- ) \ from the first 7 bytes of HEAD and GEN_STATE
  AREA IF ['] AREA_DOOR GEN_BANK3 WITH-BANK NEXT-RANDOM ELSE MINES-FLAGS MAKE-LEVEL THEN ABYSS ;
CAVE-SONG CONSTANT A_CAVESONG
CODE AREA-SONG ( -- song )
  jsr AREA
  ldy 0,x
  lda songs,y
  sta 0,x
  rts
songs: .byte A_CAVESONG 56 57 58 59
END-CODE
DECIMAL
