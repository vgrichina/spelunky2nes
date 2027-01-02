\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-blast.fth: a blast also throws and hurts what the picture has never been near (oExplosion.gml: every instance that it touches). Things
\ of the level come to be when the picture comes near, game-wake.fth; so a new explosion wakes those within two cells of it. In bank 29.
HEX
VARIABLE BLAST_AT      \ column, row
VARIABLE BLAST_SLOT
BLAST_AT 1 + CONSTANT BLAST_ROW
LOGICX 1 + CONSTANT LOGICX_HI
LOGICY 1 + CONSTANT LOGICY_HI
CODE BLAST_WAKE \ X = slot of the new explosion, its place is set. X stays
  stx BLAST_SLOT
  lda OXL,x            \ 47 pixels around it are in the picture or 16 beside it: all is there already
  sec
  sbc LOGICX
  tay
  lda OXH,x
  sbc LOGICX+1
  cpy #32
  sbc #0
  bne far
  lda OYL,x
  sec
  sbc LOGICY
  tay
  lda OYH,x
  sbc LOGICY+1
  bne far
  tya
  sec
  sbc #32
  cmp #176
  bcs far
  rts
far:
  .fast BLAST-SEARCH gamea-blast.fth lda #<THINGS
  sta THPTR
  lda #>THINGS
  sta THPTR+1
loop: ldy #0
  lda (THPTR),y
  beq end
  ldy THIDX
  lda CREATED,y
  bne next
  ldy #1
  lda (THPTR),y
  sec
  sbc BLAST_AT
  cmp #5
  bcs next
  iny
  lda (THPTR),y
  sec
  sbc BLAST_AT+1
  cmp #5
  bcs next
  ldy NEARN
  cpy #15
  bcs next
  lda THIDX
  sta NEARBY,y
  inc NEARN
next: lda THPTR
  clc
  adc #4
  sta THPTR
  bcc page
  inc THPTR+1
page: inc THIDX
  lda THIDX
  cmp #160
  bcc loop
end: lda NEARN
  beq done
  ldx #3               \ WAKE_THINGS, with the blast in the middle of the picture
k: lda LOGICX,x
  pha
  dex
  bpl k
  ldx BLAST_SLOT
  .fast CENTRED-BLAST gamea-blast.fth ldx #0
b: pla
  sta LOGICX,x
  inx
  cpx #4
  bcc b
done: ldx BLAST_SLOT
  rts
END-CODE
DECIMAL
