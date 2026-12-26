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
CODE MI_CLEAR \ A = whip bit or explosion mask bit
  eor #$FF
  sta MI_PLACE+1
  stx MI_X
  ldy $70D8            \ MCOUNT
  beq none
l: ldx $702F,y          \ MORDER - 1
  lda MI_BY
  cmp #6
  bne whip
  lda OFL,x
  bpl next
  lda REST_OLDLOOK,x
  and MI_PLACE+1
  sta REST_OLDLOOK,x
  jmp next
whip: lda OFL,x
  and MI_PLACE+1
  sta OFL,x
next: dey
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
  lda MI_BY
  cmp #6
  beq blast
  lda OFL,x
  bit MI_PLACE+1
  bne next
  ora MI_PLACE+1
  sta OFL,x
  jmp hit
blast: lda OFL,x
  bmi valid
  ora #$80
  sta OFL,x
  lda #0
  sta REST_OLDLOOK,x
valid: lda REST_OLDLOOK,x
  bit MI_PLACE+1
  bne next
  ora MI_PLACE+1
  sta REST_OLDLOOK,x
hit: lda MI_FROM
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
  lda $70D8            \ MCOUNT: one that dies leaves the order, and the next takes its place
  pha
  jsr CREATURE_HIT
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
  lda #6
  sta MI_BY
  lda $2E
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
  \ A low-byte rejection proves no overlap. An uncertain slot still uses MI_HITS.
  lda AREA_NUMBER
  bne hit
  ldy $70D8            \ MCOUNT
  beq clear
  stx MI_X
  lda BOX2
  sec
  sbc #BLAST_LEFT
  sta MI_PLACE
  lda BOX2+2
  sec
  sbc #BLAST_TOP
  sta MI_PLACE+1
  lda SIZE2
  clc
  adc #BLAST_WIDE
  sta TEMP
  lda SIZE2+2
  clc
  adc #BLAST_HIGH
  sta MI_X+1
scan: ldx $702F,y       \ MORDER - 1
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
  ldx MI_X
clear:
  .rep 4
  lda BOX2+I
  sta $7210+I
  .end
  lda SIZE2
  sta $7214
  lda SIZE2+2
  sta $7215
  rts
found: ldx MI_X
hit: lda $2E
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
