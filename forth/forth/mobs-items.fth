\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-items.fth: what the items' code calls for creatures (build/hero/H8a2-ABI.md), on the fixed side, after mobs-call.fth.
\ It takes the place of item-mobs-test.fth. 0000-003B, where the items have their numbers, is put aside and brought back.
\ Web balls in flight are left alone; in the reference a blow or a blast ends them.
\ Whip hits use OFL bit 5. Creature slots never use the resting-item overlay;
\ REST_OLDLOOK is their eight-bit blast-hit mask, valid when OFL bit 7 is set.
\ Allocating or transforming a creature resets OFL, invalidating stale masks.
DECIMAL
31 CONSTANT BLAST_LEFT
31 CONSTANT BLAST_TOP
35 CONSTANT BLAST_WIDE
35 CONSTANT BLAST_HIGH
HEX
VARIABLE MOBS_WEAPON   \ 0 whip, 1 machete, 2 mattock
VARIABLE MI_X
VARIABLE MI_PLACE      \ in the order of creatures; MI_PLACE + 1: hit-mask bit
VARIABLE MI_FROM       \ x where the blow comes from
VARIABLE MI_BY         \ as for CREATURE_HIT; MI_BY + 1: how hard
3C BUFFER MI_KEEP
7210 CONSTANT MI_HIT_X
7212 CONSTANT MI_HIT_FORCE
7213 CONSTANT MI_HIT_KIND
7212 CONSTANT MI_HIT_Y
7214 CONSTANT MI_HIT_W
7215 CONSTANT MI_HIT_H
70D8 CONSTANT MI_COUNT
BOX2 2 + CONSTANT MI_BOX_Y
SIZE2 2 + CONSTANT MI_BOX_HEIGHT
0A CONSTANT MI_BLAST_SLOT
2E CONSTANT MI_BLAST_BIT
CODE MI_AWAY
  stx MI_X
  ldx #$0E
l:
  .rep 4
  lda I*15,x
  sta MI_KEEP+I*15,x
  .end
  dex
  bpl l
  ldx MI_X
  rts
END-CODE
CODE MI_BACK
  ldx #$0E
l:
  .rep 4
  lda MI_KEEP+I*15,x
  sta I*15,x
  .end
  dex
  bpl l
  ldx MI_X
  rts
END-CODE
CODE MI_CLEAR_CONTACT
  .fast CLEAR-CONTACT r3-mobs2-item-contact.fth rts
END-CODE
CODE MI_MARK_CONTACT
  .fast MARK-CONTACT r3-mobs2-item-contact.fth rts
END-CODE
CODE MI_CLEAR \ A = whip bit or explosion mask bit
  eor #$FF
  sta MI_PLACE+1
  stx MI_X
  ldy $70D8            \ MCOUNT
  beq none
l: ldx $702F,y          \ MORDER - 1
  jsr MI_CLEAR_CONTACT
  dey
  bne l
none: ldx MI_X
  rts
END-CODE
CODE MI_HITS \ A = whip bit or explosion mask bit: each creature once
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
  jsr MI_MARK_CONTACT
  lda MI_X+1
  beq next
  .fast ITEM-HIT-ARGS mobs-items.fth lda $70D8 \ MCOUNT: a dead creature leaves the order
  pha
  jsr CREATURE_HIT
  jsr HIT_GONE
  pla
  cmp $70D8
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
  lda #0
  sta MI_BY
  lda #$20
  jmp MI_CLEAR
END-CODE
CODE MOBS-WHIP-BOX
  .fast WHIP-ORIGIN mobs-items.fth lda #$20
  jmp MI_HITS
END-CODE
CODE MOBS-BLAST-BEGIN
  lda #6
  sta MI_BY
  lda $2E
  jmp MI_CLEAR
END-CODE
CODE MOBS-BLAST-BOX
  .fast HIT-BLAST-BOX r3-mobs-item-hits.fth rts
MI_BLAST_SCAN:
  ldy MI_COUNT
  stx MI_X
scan: ldx $702F,y
  lda OXL,x
  sec
  sbc MI_PLACE
  cmp TEMP
  bcs next
  lda OYL,x
  sec
  sbc MI_PLACE+1
  cmp MI_X+1
  bcc found
next: dey
  bne scan
  tya
  beq result
found: lda #1
result: sta TEMP
  ldx MI_X
  rts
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
  jsr MADE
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
