\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-text.fth: letters, numbers and times into HUDBUF, for the pictures around the levels. Compiled into each bank that has some.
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
: LETTERS ( a n -- ) BEGIN DUP WHILE OVER C@ PUTC 1 - SWAP 1 + SWAP REPEAT DROP DROP ;
DECIMAL
