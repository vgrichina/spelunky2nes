\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ screens.fth: what the title room (title.fth), the scores (scores.fth) and the walk between the levels (between.fth) have in common: a picture of the
\ banks 81-84 on the screen, its colours, the steps. Compiled into the bank of each. RAM 6640-66CF, 6740-680F, 660C and 6621 here.
HEX
HIDE
660C CONSTANT TL_LEVEL   \ darkness on the screen, 0 none - 4 black
6621 CONSTANT TL_LAST    \ tick in which the step began
6640 CONSTANT TL_OAM     \ for the interrupt: sprites, colours, a line
6641 CONSTANT TL_PALGO
6642 CONSTANT TL_ROWGO
6643 CONSTANT TL_X
6650 CONSTANT TL_PAL     \ as in the picture
6670 CONSTANT TL_NOW     \ darkened
6690 CONSTANT TL_ROW     \ a line of the picture: 32 letters, 32 ExRAM bytes
6740 CONSTANT TL_NMI     \ up to 680F: a copy of the picture's hook, as its bank is not there in every NMI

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
CODE TL_FADE_OUT ( door-step -- ) \ shade the last four steps of the existing door animation
  lda 0,x
  inx
  inx
  sec
  sbc #27
  bcc done
  beq done
  jmp TL_DARKER
done: rts
END-CODE
: TL-FADE-IN  TL_LEVEL C@ DUP IF 1- TL_DARK ELSE DROP THEN ;
: TL-FADE-TWO WAIT-TICK WAIT-TICK ;
CODE TL_ALLBLACK
  lda #$0F
  ldy #31
l: sta TL_NOW,y
  dey
  bpl l
  lda #1
  sta TL_PALGO
  rts
END-CODE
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
CODE SCREEN_LOAD ( record -- ) \ name table, ExRAM, colours; TL_OFF has been called. Records: three in a bank, from 81 on
  ldy #$D1
  lda 0,x
bank: cmp #3
  bcc has
  sbc #3
  iny
  bne bank
has: sty $5115         \ nothing at A000-BFFF is called meanwhile
  tay
  lda places,y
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
  ldy #31
colour: lda (PTR),y
  sta TL_PAL,y
  dey
  bpl colour
  lda #$81
  sta $5115
  ldx XSAVE
  rts
places: .byte $A0 $A9 $B2
END-CODE
CODE TL_ALARM ( a -- f ) \ true in the step in which it ends
  lda 0,x
  sta PTR
  lda 1,x
  sta PTR+1
  ldy #0
  sty 0,x
  sty 1,x
  lda (PTR),y
  beq no
  sec
  sbc #1
  sta (PTR),y
  bne no
  dey
  sty 0,x
  sty 1,x
no: rts
END-CODE
CODE TL_EDGES
  lda #0
  sta PADPRESSED
  sta PADRELEASED
  sta PADREPEATED
  rts
END-CODE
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
CODE TL_WIPE \ his RAM, 6600-680F: the light's and others' in the levels, who take it as empty
  lda #0
  tay
l: sta $6600,y
  sta $6700,y
  iny
  bne l
  ldy #15
m: sta $6800,y
  dey
  bpl m
  rts
END-CODE
DECIMAL
