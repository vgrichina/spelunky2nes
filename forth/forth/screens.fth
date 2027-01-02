\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ screens.fth: what the title room (title.fth), the scores (scores.fth) and the walk between the levels (between.fth) have in common: a picture of the
\ banks 81-84 on the screen, its colours, the steps. Compiled into the bank of each,
\ behind their RAM: screens-ram.fth, or between-ram.fth.
HEX
HIDE
CODE TL_COPY ( src dst n -- ) \ 0-255 bytes
  lda 4,x
  sta PTR
  lda 5,x
  sta PTR+1
  lda 2,x
  sta DEST
  lda 3,x
  sta DEST+1
  ldy 0,x
  beq done
l: dey
  lda (PTR),y
  sta (DEST),y
  tya
  bne l
done: txa
  clc
  adc #6
  tax
  rts
END-CODE
CODE TL_FILL ( c dst n -- ) \ 0-256 bytes
  lda 2,x
  sta DEST
  lda 3,x
  sta DEST+1
  lda 0,x
  ora 1,x
  beq done
  ldy 0,x
  lda 4,x
l: dey
  sta (DEST),y
  bne l
done: txa
  clc
  adc #6
  tax
  rts
END-CODE
CODE TL_COLOURS \ A = darkness 0-4: every step takes one row of the colour table off
  sta TL_LEVEL
  asl a
  asl a
  asl a
  asl a
  sta TEMP
  ldy #31
l: lda TL_PAL,y
  jsr PALETTE_SHADE
  sta TL_NOW,y
  dey
  bpl l
  lda #1
  sta TL_PALGO
  rts
END-CODE
CODE TL_DARKER \ A = darkness, more than 4 is 4
  cmp #5
  bcc few
  lda #4
few: cmp TL_LEVEL
  beq same
  jmp TL_COLOURS
same: rts
END-CODE
CODE TL_DARK ( n -- )
  lda 0,x
  inx
  inx
  jmp TL_DARKER
END-CODE
: TL_FADE_OUT ( door-step -- ) \ shade the last four steps
  FF AND 1B - DUP 0 > IF TL_DARK ELSE DROP THEN ;
: TL-FADE-IN  TL_LEVEL C@ DUP IF 1- TL_DARK ELSE DROP THEN ;
: TL-FADE-TWO WAIT-TICK WAIT-TICK ;
: TL_ALLBLACK  F TL_NOW 20 TL_FILL 1 TL_PALGO C! ;
CODE TL_OFF \ the screen is off while the picture is written; the interrupt goes on, but only counts and plays
  lda #0
  sta LOADMASK
  sta NMIHOOK+1
  lda #<A_SOUND_TICK
  sta NMIHOOK
  lda #>A_SOUND_TICK
  sta NMIHOOK+1
  lda #0
  sta $2001
  sta $5204
  bit $2002
  lda #2
  sta $5104
  rts
END-CODE
CODE TL_ON
  lda #1
  sta $5104
  bit $2002
  lda #0
  sta $2006
  sta $2006
  sta $2005
  sta $2005
  sta NMIHOOK+1
  lda #<TL_NMI
  sta NMIHOOK
  lda #>TL_NMI
  sta NMIHOOK+1
  lda #$1E
  sta LOADMASK         \ from the next interrupt on
  lda TICKS
w: cmp TICKS
  beq w
  lda TICKS
  sta TL_LAST
  rts
END-CODE
: TL_RECORD ( record -- page bank )
  FF AND D1 SWAP
  BEGIN DUP 3 U< 0= WHILE 3 - SWAP 1+ SWAP REPEAT
  9 UM* DROP SWAP ;
CODE TL_SCREEN_CELLS ( page -- ) \ four pages each of tiles and attributes
  lda 0,x
  sta PTR+1
  inx
  inx
  stx XSAVE
  lda #$20
  sta $2006
  lda #0
  sta $2006
  sta PTR
  sta DEST
  tay
  lda #$5C
  sta DEST+1
  ldx #4
name: lda (PTR),y
  sta $2007
  iny
  bne name
  inc PTR+1
  dex
  bne name
  ldx #4
attr: lda (PTR),y
  sta (DEST),y
  iny
  bne attr
  inc PTR+1
  inc DEST+1
  dex
  bne attr
  ldx XSAVE
  rts
END-CODE
: SCREEN_LOAD ( record -- ) \ TL_OFF has been called
  TL_RECORD 5115 C!
  A0 + DUP TL_SCREEN_CELLS 8 + 100 UM* DROP TL_PAL 20 TL_COPY
  81 5115 C! ;
: TL_ALARM ( a -- f ) \ true in the step in which it ends
  DUP C@ DUP IF 1- DUP ROT C! 0= ELSE SWAP DROP THEN ;
: TL_EDGES  0 PADPRESSED C! 0 PADRELEASED C! 0 PADREPEATED C! ;
CODE TL_REST \ until two pictures have gone since the step began; the pad is read in each
w: lda TICKS
  cmp TL_LAST
  beq w
  jsr PADS
l: lda TICKS
  sec
  sbc TL_LAST
  cmp #2
  bcc l
  lda TICKS
  sta TL_LAST
  jmp PADS
END-CODE
: TL_WIPE \ the light and the levels take this RAM as empty
  0 6600 100 TL_FILL 0 6700 100 TL_FILL 0 6800 10 TL_FILL ;
DECIMAL
