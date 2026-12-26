\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-hud.fth: the status bar as a level begins, in bank 7.
HEX
\ --- status bar: lines 8-23 of page 1. Hearts, bombs, ropes, money; seed and level ---
CODE STATUS_TEXT \ PPU address, length, letters; tiles below 20 are the icons
  .byte $20 $22 14 0 1 32 32 4 5 32 32 8 9 32 32 12 13
  .byte $20 $42 27 2 3 32 32 6 7 32 32 10 11 32 32 14 15 32 32 32 32 32 32 32 32 32 32 32 32 32
  .byte 0
END-CODE
CODE DIGIT \ low half of A
  and #15
  cmp #10
  bcc d
  adc #6
d: adc #$30
  sta $2007
  rts
END-CODE
CODE STATUS
  stx GSAVE
  lda #$55
  sta $5105
  lda #$20
  sta $2006
  ldy #0
  sty $2006
  ldx #128
clear: sta $2007       \ 20 is a space too
  dex
  bne clear
  lda #$23
  sta $2006
  lda #$C0
  sta $2006
  ldy #0
  lda AREA_NUMBER
  bne inks
  ldy #8
inks: ldx #8
palette: lda HUD_INKS,y
  sta $2007
  iny
  dex
  bne palette
  ldy #0
next: lda STATUS_TEXT,y
  beq end
  sta $2006
  iny
  lda STATUS_TEXT,y
  sta $2006
  iny
  ldx STATUS_TEXT,y
  iny
l: lda STATUS_TEXT,y
  cmp #8                 \ heart and bomb glyphs
  bcs letter
  lda AREA_NUMBER
  bne icon
  lda STATUS_TEXT,y
  cmp #4
  bcc heart
  clc
  adc #MINE_BOMB_OFFSET
  bne letter
heart: lda #$20          \ the mine heart is in OAM
  bne letter
icon: lda STATUS_TEXT,y
letter: sta $2007
  iny
  dex
  bne l
  beq next
end: lda #$20
  sta $2006
  lda #$37
  sta $2006
  ldx #3
seed: lda HEAD,x
  lsr a
  lsr a
  lsr a
  lsr a
  jsr DIGIT
  lda HEAD,x
  jsr DIGIT
  dex
  bpl seed
  stx SHOWNHP          \ all numbers are new
  stx SHOWNBOMBS
  stx SHOWNROPES
  stx SHOWNMONEY+2
  stx SHOWNPAUSE
  inx
  stx SHOWNMODE
  ldx GSAVE
more: jsr SAY_CHANGES
  lda HUDLEN
  beq all
  lda HUDAT+1
  sta $2006
  lda HUDAT
  sta $2006
  ldy #0
w: lda HUDBUF,y
  sta $2007
  iny
  cpy HUDLEN
  bcc w
  lda #0
  sta HUDLEN
  beq more
all: sta $5105
  rts
END-CODE
DECIMAL
