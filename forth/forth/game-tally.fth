\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-tally.fth: the count after a level (objects/oTransition.gml) and the score, on the still pictures. A bank of its own,
\ 22, that forth/game.sh compiles after the rest: MORE in game-base.fth maps it and runs MORE-WORK, the last word here.
\ LOOT_ICONS (4 tiles and ExRAM byte of each kind), KILL_FRAMES and the words of the fixed side come from compiler/game-bank.js.
HEX
CODE PUTC ( c -- ) \ to the text that SAY sends
  ldy HUDN
  lda 0,x
  sta HUDBUF,y
  inc HUDN
  inx
  inx
  rts
END-CODE
CODE PUTNUM ( a -- ) \ the 3 bytes there
  lda 0,x
  sta PTR
  lda 1,x
  sta PTR+1
  ldy #2
l: lda (PTR),y
  sta N0,y
  dey
  bpl l
  stx GSAVE
  ldy HUDN
  jsr DIGITS
  sty HUDN
  ldx GSAVE
  inx
  inx
  rts
END-CODE
CODE PUT16 ( u -- )
  lda 0,x
  sta N0
  lda 1,x
  sta N0+1
  lda #0
  sta N0+2
  stx GSAVE
  ldy HUDN
  jsr DIGITS
  sty HUDN
  ldx GSAVE
  inx
  inx
  rts
END-CODE
CODE PUTTIME ( a -- ) \ minutes, then steps below 2000: "3:07". The original's clock counts 30 thousandths a step
  lda 0,x
  sta PTR
  lda 1,x
  sta PTR+1
  ldy #0
  lda (PTR),y
  sta N0
  iny
  lda (PTR),y
  sta N0+1
  lda #0
  sta N0+2
  stx GSAVE
  ldy HUDN
  jsr DIGITS
  lda #$3A
  sta HUDBUF,y
  iny
  sty HUDN
  ldy #2               \ 3 * steps / 100
  lda (PTR),y
  sta N0
  iny
  lda (PTR),y
  sta N0+1
  lda N0
  asl a
  sta TEMP
  lda N0+1
  rol a
  tay
  lda TEMP
  clc
  adc N0
  sta N0
  tya
  adc N0+1
  sta N0+1
  ldx #0
  ldy #0               \ tens and ones
h: lda N0
  sec
  sbc #100
  pha
  lda N0+1
  sbc #0
  bcc end
  sta N0+1
  pla
  sta N0
  iny
  cpy #10
  bcc h
  ldy #0
  inx
  bne h
end: pla
  tya
  pha
  ldy HUDN
  txa
  ora #$30
  sta HUDBUF,y
  iny
  pla
  ora #$30
  sta HUDBUF,y
  iny
  sty HUDN
  ldx GSAVE
  inx
  inx
  rts
END-CODE
: SAY ( at -- ) \ the text goes to this PPU address in the next vertical blank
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
CODE CLOCK \ the level's time in minutes and steps, and added to that of the whole game
  lda LTIME
  sta LMIN+2
  lda LTIME+1
  sta LMIN+3
  ldy #0
  sty LMIN
  sty LMIN+1
m: lda LMIN+2
  sec
  sbc #$D0             \ 2000 steps
  pha
  lda LMIN+3
  sbc #7
  bcc rest
  sta LMIN+3
  pla
  sta LMIN+2
  iny
  bne m
rest: pla
  sty LMIN
  clc
  tya
  adc GMIN
  sta GMIN
  bcc carry
  inc GMIN+1
carry: clc
  lda LMIN+2
  adc GMIN+2
  sta GMIN+2
  lda LMIN+3
  adc GMIN+3
  sta GMIN+3
  lda GMIN+2
  cmp #$D0
  lda GMIN+3
  sbc #7
  bcc done
  sta GMIN+3
  lda GMIN+2
  sbc #$D0
  sta GMIN+2
  inc GMIN
  bne done
  inc GMIN+1
done: rts
END-CODE
CODE MORE-MONEY ( -- f ) \ 100 more of what the level gave, until all of it is said
  dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  lda HURRY
  bne all
  ldy TMONEY+2
  lda TMONEY
  clc
  adc #100
  sta TEMP
  lda TMONEY+1
  adc #0
  bcc c
  iny
c: pha
  lda TEMP
  cmp GAINED
  pla
  pha
  sbc GAINED+1
  tya
  sbc GAINED+2
  pla
  bcs all
  sta TMONEY+1
  lda TEMP
  sta TMONEY
  sty TMONEY+2
  inc 0,x
  rts
all: ldy #2
l: lda GAINED,y
  sta TMONEY,y
  dey
  bpl l
  rts
END-CODE
CODE ICON ( a kind row -- ) \ half of a kind's picture for SAY: the row is 0 or 2
  lda 2,x
  asl a
  asl a
  clc
  adc 2,x
  tay
  lda LOOT_ICONS+4,y
  sta HUDEX
  tya
  clc
  adc 0,x
  tay
  lda LOOT_ICONS,y
  sta HUDBUF
  lda LOOT_ICONS+1,y
  sta HUDBUF+1
  lda #2
  sta HUDN
  inx
  inx
  inx
  inx
  rts
END-CODE
: PAUSE ( n -- ) \ pictures; none any more after START, A or B
  BEGIN PRESSED D0 AND WISH @ OR IF 1 HURRY C! THEN
    DUP HURRY C@ 0= AND WHILE WAIT-TICK 1 - REPEAT DROP ;
: PLACE ( base -- at ) TSLOT C@ DUP + DUP + + ;
: COUNT-UP ( n at -- )
  TAT !  0
  BEGIN HURRY C@ IF DROP DUP ELSE 1 + THEN
    DUP PUT16 TAT @ SAY  6 PAUSE  OVER OVER = UNTIL
  DROP DROP  TSLOT C@ 1 + TSLOT C! ;
: NONE ( at -- ) \ if nothing was counted
  TSLOT C@ IF DROP ELSE 4E PUTC 4F PUTC 4E PUTC 45 PUTC SAY THEN ;
: LOOTS \ five kinds have room
  0 TSLOT C!  0
  BEGIN DUP B = TSLOT C@ 5 = OR 0= WHILE
    DUP LOOT + C@ IF
      DUP 0 ICON 214B PLACE SAY  DUP 2 ICON 216B PLACE SAY
      DUP LOOT + C@ 216D PLACE COUNT-UP
    THEN 1 +
  REPEAT DROP  214B NONE ;
: KILLED
  0 TSLOT C!  0
  BEGIN DUP 8 = TSLOT C@ 5 = OR 0= WHILE
    DUP KILLS + C@ IF
      DUP ['] KILL_FRAMES 2 + + C@ TSLOT C@ TFRAMES + C!  TSLOT C@ 1 + TALLY-SPRITES
      DUP KILLS + C@ 21AD PLACE COUNT-UP
    THEN 1 +
  REPEAT DROP  218B NONE ;
: SLASH  20 PUTC 2F PUTC 20 PUTC ;
: TALLY-CELLS \ after COPY-SCREEN
  C7 12 BLANK  10B 13 BLANK  14B 14 BLANK  16B 14 BLANK  18B 14 BLANK  1AB 14 BLANK  1CB 14 BLANK ;
: LETTERS ( a n -- ) BEGIN DUP WHILE OVER C@ PUTC 1 - SWAP 1 + SWAP REPEAT DROP DROP ;
CODE WORDS \ "LEVEL COMPLETED!"
  .byte 'L' 'E' 'V' 'E' 'L' 32 32 'C' 'O' 'M' 'P' 'L' 'E' 'T' 'E' 'D' '!'
END-CODE
: TALLY-TITLE  ['] WORDS 2 + 6 LETTERS HLEVEL C@ PUT16 ['] WORDS 8 + B LETTERS 20C7 SAY ;
: SCORE-CELLS  1E9 F BLANK  209 F BLANK ;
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
: SCORE  24 PUTC MONEY PUTNUM  MIDDLE SAY ;
: TALLY \ behind the picture between levels
  0 HURRY C!  FF OLDPAD C!  CLOCK
  LMIN PUTTIME SLASH GMIN PUTTIME 210B SAY  3C PAUSE
  LOOTS KILLED
  0 TMONEY !  0 TMONEY 2 + C!
  BEGIN MORE-MONEY  24 PUTC TMONEY PUTNUM SLASH 24 PUTC MONEY PUTNUM 21CB SAY  1 PAUSE  0= UNTIL
  BEGIN WAIT-TICK PRESSED D0 AND WISH @ OR UNTIL ;
: MORE-WORK ( n -- )
  DUP 0= IF TALLY-CELLS THEN  DUP 1 = IF TALLY-TITLE THEN  DUP 2 = IF TALLY THEN
  DUP 3 = IF SCORE-CELLS THEN  4 = IF SCORE THEN ;
DECIMAL
