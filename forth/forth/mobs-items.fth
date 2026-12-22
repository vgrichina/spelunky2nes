\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-items.fth: what the items' code calls for creatures (build/hero/H8a2-ABI.md), on the fixed side, after mobs-call.fth.
\ It takes the place of item-mobs-test.fth. 0000-003B, where the items have their numbers, is put aside and brought back.
\ Web balls in flight are left alone; in the reference a blow or a blast ends them.
\ Who was hit already is noted in OFL of the creature: bit 5 by this whip, bits 6 and 7 by the blasts with IG_BLAST_BIT 1 and 2.
HEX
VARIABLE MOBS_WEAPON   \ 0 whip, 1 machete, 2 mattock
VARIABLE MI_X
VARIABLE MI_PLACE      \ in the order of creatures; MI_PLACE + 1: the bit in OFL
VARIABLE MI_FROM       \ x where the blow comes from
VARIABLE MI_BY         \ as for CREATURE_HIT; MI_BY + 1: how hard
3C BUFFER MI_KEEP
CODE MI_AWAY
  stx MI_X
  ldx #$3B
l: lda 0,x
  sta MI_KEEP,x
  dex
  bpl l
  ldx MI_X
  rts
END-CODE
CODE MI_BACK
  ldx #$3B
l: lda MI_KEEP,x
  sta 0,x
  dex
  bpl l
  ldx MI_X
  rts
END-CODE
CODE MI_CLEAR \ A = bit of OFL
  eor #$FF
  sta MI_PLACE+1
  stx MI_X
  ldy $68D8            \ MCOUNT
  beq none
l: ldx $682F,y          \ MORDER - 1
  lda OFL,x
  and MI_PLACE+1
  sta OFL,x
  dey
  bne l
none: ldx MI_X
  rts
END-CODE
CODE MI_BLASTBIT \ A = bit of OFL
  lda $2E              \ IG_BLAST_BIT
  lsr a
  lda #$40
  bcs one
  asl a
one: rts
END-CODE
CODE MI_HITS \ A = bit of OFL: every creature in BOX2, SIZE2 once
  sta MI_PLACE+1
  lda #0
  sta MI_PLACE
  jsr MI_AWAY
next: ldx #3
b: lda BOX2,x
  sta $7210,x
  dex
  bpl b
  lda SIZE2
  sta $7214
  lda SIZE2+2
  sta $7215
  ldy MI_PLACE
  jsr CREATURE_FIND
  bcc over
  sty MI_PLACE
  lda OFL,x
  bit MI_PLACE+1
  bne next
  ora MI_PLACE+1
  sta OFL,x
  lda MI_FROM
  sta $7210
  lda MI_FROM+1
  sta $7211
  lda MI_BY
  sta $7213
  cmp #6
  bne hard
  lda OTYPE,x
  cmp #8               \ the damsel
  bne hard
  lda #100
  bne h
hard: lda MI_BY+1
h: sta $7212
  lda $68D8            \ MCOUNT: one that dies leaves the order, and the next takes its place
  pha
  jsr CREATURE_HIT
  pla
  cmp $68D8
  beq stays
  dec MI_PLACE
stays:  lda MI_BY
  cmp #6
  bne next
  cpx $71D8            \ a blast takes it out of his hands
  bne next
  lda #$FF
  sta $71D8
  sta $71D9
  bne next
over: jmp MI_BACK
END-CODE
CODE MOBS-WHIP-BEGIN
  lda #$20
  jmp MI_CLEAR
END-CODE
CODE MOBS-WHIP-BOX
  lda H_X
  sta MI_FROM
  lda H_X+1
  sta MI_FROM+1
  ldy #1
  lda MOBS_WEAPON
  sta MI_BY
  beq w
  iny
w: sty MI_BY+1
  lda #$20
  jmp MI_HITS
END-CODE
CODE MOBS-BLAST-BEGIN
  jsr MI_BLASTBIT
  jmp MI_CLEAR
END-CODE
CODE MOBS-BLAST-BOX
  ldy $0A              \ IG_SLOT: the explosion
  lda OXL,y
  sta MI_FROM
  lda OXH,y
  sta MI_FROM+1
  lda #6
  sta MI_BY
  lda #30
  sta MI_BY+1
  jsr MI_BLASTBIT
  jmp MI_HITS
END-CODE
CODE MOBS-ITEM-SPAWN \ ( type x y vx vy -- slot | -1 )
  jsr MI_AWAY
  lda 4,x
  sta $7212
  lda 5,x
  sta $7213
  lda 6,x
  sta $7210
  lda 7,x
  sta $7211
  lda 8,x
  jsr CREATURE_MAKE
  txa
  tay
  jsr MI_BACK
  cpy #$FF
  beq full
  lda 0,x
  sta OVYL,y
  lda 1,x
  sta OVYH,y
  lda 2,x
  sta OVXL,y
  lda 3,x
  sta OVXH,y
  lda #0
  beq h
full: tya
h: sta 9,x
  sty 8,x
  txa
  clc
  adc #8
  tax
  rts
END-CODE
DECIMAL
