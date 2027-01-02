\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-tally.fth: the score on the picture of game over. A bank of its own, 22, that forth/game.sh compiles after the rest: MORE in
\ game-base.fth maps it and runs MORE-WORK, the last word here. The count after a level is in between.fth.
HEX
LIST: SAY ( at -- ) \ the text goes to this PPU address in the next vertical blank
  HUDAT !  HUDN C@ HUDLEN C!  0 HUDN C!  1 HUDGO C!
  BEGIN HUDLEN C@ WHILE WAIT-TICK REPEAT ;
CODE BLANK ( at n -- ) \ n cells of the name table for the letters of the status bar; the screen is off, ExRAM is open
  lda 3,x
  ora #$20
  sta $2006
  and #3
  clc
  adc #$5C
  sta PTR+1
  lda 2,x
  sta $2006
  sta PTR
  ldy #0
l: lda #$20
  sta $2007
  lda #$80
  sta (PTR),y
  iny
  tya
  cmp 0,x
  bne l
  inx
  inx
  inx
  inx
  rts
END-CODE
LIST: SCORE-CELLS  1E9 F BLANK  209 F BLANK ;
CODE MIDDLE ( -- at ) \ where the text has to begin on line 15 to be in the middle
  dex
  dex
  lda HUDN
  lsr a
  eor #$FF
  sec
  adc #$F0
  sta 0,x
  lda #$21
  sta 1,x
  rts
END-CODE
LIST: SCORE  24 PUTC MONEY PUTNUM  MIDDLE SAY ;
LIST: MORE-WORK ( n -- ) \ 3 clears the cells, the screen is off; 4 writes
  3 = IF SCORE-CELLS ELSE SCORE THEN ;
DECIMAL
