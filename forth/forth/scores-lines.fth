\ scores-lines.fth: one line of the scores, cups, texts and numbers. Every line is made while the picture is dark, so what looks through the cups and texts is native
HEX
6601 CONSTANT SC_PUSHED
6607 CONSTANT SC_MASK    \ what shows: bits 0-4 the text of a place, 5 the time, 6 the warning
6608 CONSTANT SC_PRIZES  \ money, time, kills, saves: 0 none, 1 bronze, 2 silver, 3 gold
6618 CONSTANT SC_LINE
SC_PRIZES 3 + CONSTANT PRIZE_ALL
CODE SC_CUPS ( row -- ) \ and the button when it is down, over TL_ROW
  lda 0,x
  sta SC_LINE
  inx
  inx
  stx TL_X
  ldx #3
l: ldy SC_PRIZES,x
  beq next
  dey
  jsr thing
next: dex
  bpl l
  lda SC_PUSHED
  beq door
  ldy #3
  ldx #4
  jsr thing
door: lda SC_PRIZES+3
  cmp #3
  bne out
  ldy #5
  ldx #5
  jsr thing
out: ldx TL_X
  rts
thing: tya             \ the thing number Y of SC_THINGS at the place X, if this is one of its two lines
  asl a
  asl a
  sta TEMP
  lda SC_LINE
  sec
  sbc rows,x
  cmp #2
  bcs not
  asl a
  adc TEMP
  tay
  lda cols,x
  stx TEMP
  tax
  jsr one
  jsr one
  ldx TEMP
not: rts
one: tya
  clc
  adc #SC_THINGS
  sta TL_ROW,x
  lda SC_ATTRS,y
  sta TL_ROW+32,x
  inx
  iny
  rts
rows: .byte 4 8 12 16 24 18
cols: .byte 2 6 2 6 22 6
END-CODE
CODE SC_NEW \ NEW behind a number of SC_LINE
  stx TL_X
  lda SC_LINE
  sec
  sbc #6
  lsr a
  bcs out
  cmp #4
  bcs out
  tay
  lda bits,y
  and NEWS
  beq out
  ldy #1
l: tya
  clc
  adc #SC_THINGS+16
  sta TL_ROW+28,y
  lda SC_ATTRS+16,y
  sta TL_ROW+60,y
  dey
  bpl l
out: ldx TL_X
  rts
bits: .byte 1 2 4 8
END-CODE
CODE SC_SAYS \ the words of SC_LINE: line, column, length, colour, when, letters
  stx TL_X
  lda #<SC_TEXTS
  sta PTR
  lda #>SC_TEXTS
  sta PTR+1
l: ldy #0
  lda (PTR),y
  bmi out
  cmp SC_LINE
  bne next
  ldy #4
  lda (PTR),y
  and SC_MASK
  beq next
  ldy #1
  lda (PTR),y
  tax
  iny
  lda (PTR),y
  sta TEMP
  iny
  lda (PTR),y
  sta TEMP+1
  ldy #5
c: lda (PTR),y
  sta TL_ROW,x
  lda TEMP+1
  sta TL_ROW+32,x
  inx
  iny
  dec TEMP
  bne c
next: clc
  ldy #2
  lda (PTR),y
  adc #5
  adc PTR
  sta PTR
  bcc l
  inc PTR+1
  bne l
out: ldx TL_X
  rts
END-CODE
CODE SC_WHICH ( -- a | 0 ) \ the number in SC_LINE, of 2 bytes
  dex
  dex
  ldy #0
  sty 0,x
  sty 1,x
  lda SC_MASK
  lsr a
  bcc out
  ldy #4
l: lda lines,y
  cmp SC_LINE
  beq found
  dey
  bpl l
out: rts
found: lda places,y
  clc
  adc #<BESTS
  sta 0,x
  lda #>BESTS          \ all in one page
  sta 1,x
  rts
lines: .byte 8 10 16 18 20
places: .byte 5 7 9 11 13 \ in BESTS
END-CODE
: SC_TWODIGITS ( n -- )  TEXT_TWO ;
: SC_MINUTES ( seconds -- s m )  3C TEXT_DIVMOD ;
: SC-LINE ( row -- )
  DUP LN_ROW SC_CUPS SC_SAYS SC_NEW 0 HUDN C!
  SC_WHICH DUP IF @ PUT16 14 FF LN-OVER ELSE DROP THEN
  SC_LINE C@ 6 = SC_MASK C@ 1 AND AND IF BESTS PUTNUM 14 FF LN-OVER THEN
  SC_LINE C@ C = SC_MASK C@ 20 AND 0= 0= AND IF BESTS 3 + @ SC_MINUTES PUT16 3A PUTC SC_TWODIGITS 14 FF LN-OVER THEN ;
DECIMAL
