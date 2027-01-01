\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-breaks.fth: what the rays of the UFOs have broken goes, just before the creatures' turn. A boulder's walls and blocks break in the same
\ way: IG_FAR with bank 29's doors of ALTAR_BREAK and ALTAR_DROP.
HEX
CODE ICE-BREAKS \ only in levels 9-12: elsewhere the same places are records of area-more.fth
  lda AREA_NUMBER
  cmp #2
  bne none1
  lda $7F3B            \ ABREAKN of area-ufo.fth
  ora $7F44
  beq none
  stx $7DFF            \ BL_SP of item-altar.fth: where ALTAR_BREAK and ALTAR_DROP find the data stack
  txa
  pha
loop: ldy $7F3B
  beq block
  dey
  sty $7F3B
  lda $7F3C,y
  sta $7210
  lda $7F40,y
  sta $7211
  lda #$9D
  ldy #$F6
  jsr IG_FAR
  jmp loop
block: ldy $7F44
  beq done
  dey
  sty $7210
  lda #0
  sta $7F44
  lda #$9D
  ldy #$F3
  jsr IG_FAR
done: lda #1
  sta $70D9            \ MDIRTY
  pla
  tax
none: rts
none1: rts
END-CODE
DECIMAL
