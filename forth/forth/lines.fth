\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ lines.fth: a line of a picture on the screen anew, with letters over it, one line a picture: for the walk between the levels (between.fth)
\ and the scores (scores.fth). Compiled into the bank of each, LN_BANK. Their hook at TL_NMI is not longer than 70 bytes (hex) then.
HEX
HIDE
CODE LN_SEND \ runs at LN_SENDS: TL_ROW to the line whose place BT_TO has written into it; X is lost
  ldy #2
  sty $5104
  lda #0
  sta TL_ROWGO
  lda #$20
  sta $2006
  lda #0
  sta $2006
  ldx #0
letter: lda TL_ROW,x
  sta $2007
  lda TL_ROW+32,x
  sta $5C00,x
  inx
  cpx #32
  bne letter
  lda #1
  sta $5104
  rts
END-CODE
CODE LN_GET \ runs at LN_GETS, as it takes this bank away: A = bank, PTR = letters, DEST = ExRAM bytes
  sta MAPPER_BANK
  sta $5116
  ldy #31
l: lda (PTR),y
  sta TL_ROW,y
  lda (DEST),y
  sta TL_ROW+32,y
  dey
  bpl l
  lda #LN_BANK
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE
CODE LN_COPIES
  ldy #$37
s: lda LN_SEND,y
  sta LN_SENDS,y
  dey
  bpl s
  ldy #$27
g: lda LN_GET,y
  sta LN_GETS,y
  dey
  bpl g
  rts
END-CODE
: LN_FROM ( record -- )
  TL_RECORD LN_RECORD C! C0 + LN_PLACE C! ;
CODE LN_AT \ A = line: its place into LN_SENDS, and that in the picture into PTR and DEST
  pha
  lsr a
  lsr a
  lsr a
  sta TEMP
  ora #$20
  sta LN_SENDS+$0B
  lda TEMP
  ora #$5C
  sta LN_SENDS+$21
  lda TEMP
  clc
  adc LN_PLACE
  sta PTR+1
  adc #4
  sta DEST+1
  pla
  .rep 5
  asl a
  .end
  sta LN_SENDS+$10
  sta LN_SENDS+$20
  sta PTR
  sta DEST
  rts
END-CODE
CODE LN_ROW ( row -- ) \ this line of the picture into TL_ROW, and its place into LN_SENDS
  lda 0,x
  inx
  inx
  jsr LN_AT
  lda LN_RECORD
  jmp LN_GETS
END-CODE
: LN_TEXT ( a n col attr -- ) \ over TL_ROW
  >R FF AND TL_ROW + SWAP FF AND
  2DUP >R >R TL_COPY R> R>
  SWAP 20 + SWAP R> ROT ROT TL_FILL ;
: LN-OVER ( col attr -- ) \ what the words of game-text.fth have made
  HUDBUF ROT ROT HUDN C@ ROT ROT LN_TEXT 0 HUDN C! ;

CODE LN_NOW \ the line at once: the screen is off
  stx TL_X
  jsr LN_SENDS
  ldx TL_X
  rts
END-CODE
CODE LN_HALF \ the first of the two pictures of a step has gone
w: lda TICKS
  cmp TL_LAST
  beq w
  jmp PADS
END-CODE
DECIMAL
