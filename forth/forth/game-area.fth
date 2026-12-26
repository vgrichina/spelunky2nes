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
  cpy #3
  bne selected
  ldy GEN_FLAGS+1
  tya
  and #2
  beq temple
  lda #CITY_LEVEL_BANK
  bne selected
temple: lda banks+3
selected: sta DATA_BANK
  inx
  inx
  rts
banks: .byte $82 $C8 $C9 $CA $CB
END-CODE
: AREA-WORK ( n -- ) ['] TITLE_DOOR DATA_BANK C@ WITH-BANK ; \ 0 the tables, 1 things that lie still, 2 windows of the sprites, 3 the level's height, 4 ( xt n -- ) INIT_SCREEN, 5 play level 16
: USE-AREA ( n -- ) AREA-BANK 0 AREA-WORK ; \ the tables at 0100-016F, for each level anew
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
CODE ABYSS \ Two off-screen collision rows, with side walls and solid guards for creature lookahead.
  lda GEN_ROWS
  cmp #38
  bne done
  ldy #167
  lda #IK_BORDER
guard: sta $663C,y    \ KIND + 38 * 42
  dey
  cpy #83
  bne guard
  sta $663C           \ side walls of rows 38 and 39
  sta $663C+41
  sta $663C+42
  sta $663C+83
  lda #0
  ldy #40
clear: sta $663C,y
  sta $663C+42,y
  dey
  bne clear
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
: AREA-SOUND
  AREA IF E0 ELSE 84 THEN
  DUP EFFECT_BANK C@ = IF DROP ELSE 0 SREQ C! SFX_OFF EFFECT_BANK C! THEN
  AREA-SONG MUSIC_START ;
DECIMAL
