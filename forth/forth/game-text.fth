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
CODE PUT_DIGITS \ append N0 to HUDBUF
  stx GSAVE
  ldy HUDN
  jsr DIGITS
  sty HUDN
  ldx GSAVE
  rts
END-CODE
: PUTNUM ( a -- ) \ the three bytes there
  DUP 2 + C@ N0 2 + C! @ N0 ! PUT_DIGITS ;
: PUT16 ( u -- )
  N0 ! 0 N0 2 + C! PUT_DIGITS ;
CODE TEXT_DIVMOD ( u divisor -- rem quot ) \ unsigned, divisor nonzero
  lda #0
  sta TEMP
  sta TEMP+1
  ldy #16
bit: asl 2,x
  rol 3,x
  rol TEMP
  rol TEMP+1
  lda TEMP
  cmp 0,x
  lda TEMP+1
  sbc 1,x
  bcc next
  sta TEMP+1
  lda TEMP
  sec
  sbc 0,x
  sta TEMP
  inc 2,x
next: dey
  bne bit
  lda 2,x
  ldy TEMP
  sty 2,x
  sta 0,x
  lda 3,x
  ldy TEMP+1
  sty 3,x
  sta 1,x
  rts
END-CODE
: TEXT_SECONDS ( steps -- rem seconds )
  DUP DUP + + 64 TEXT_DIVMOD ;
: TEXT_TWO ( n -- ) \ two digit positions
  A TEXT_DIVMOD 30 OR PUTC 30 OR PUTC ;
: PUTTIME ( a -- ) \ minutes, then steps below 2000
  DUP @ PUT16 3A PUTC 2 + @ TEXT_SECONDS SWAP N0 ! TEXT_TWO ;
: LETTERS ( a n -- ) BEGIN DUP WHILE OVER C@ PUTC 1 - SWAP 1 + SWAP REPEAT DROP DROP ;
DECIMAL
