\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-beasts.fth: the creatures of levels 5-15 in the game, PRG bank 67: their pictures and their place in a step. What they do is in
\ banks 40-52, forth/forth/area-*.fth. The tables and all names of the game are made by compiler/area-beasts.js. All is called through IG_FAR.
HEX
702E CONSTANT GB_FLY   \ MFLY and MGONE of mobs.fth
7025 CONSTANT GB_LEFT
7018 CONSTANT GB_EPOCH \ MEPOCH
7F6C CONSTANT GB_BODY
35 CONSTANT GB_SHOT    \ MOWN of mobs-big.fth: the bullet's slot, MBULLET has put it there
FF CONSTANT GB_NOBODY  \ in OFRAME of one that spikes or lava killed: nobody gets the kill, area-base.fth
67BC CONSTANT GB_AYB   \ AYB of area-ice.fth: bit 3 the yeti is dead, bit 2 he has been counted
CODE GB_COUNT \ X = slot of one that is dead, A = the place of its kind in XCOUNTS: it counts, and the items' code lists what it left. X stays
  tay
  inc ITEM_EPOCH
  lda OFRAME,x
  cmp #GB_NOBODY
  beq no
  clc
  lda XCOUNTS,y
  adc #1
  bcs no
  sta XCOUNTS,y
no: rts
END-CODE
CODE GB_PICTURE_A \ X = slot of a creature that is awake, type 85 to DF: its list, CPIC, and in it the picture, OFRAME. Carry set: turned round
  ldy OTYPE,x
  cpy #GB_YETI
  beq yeti
  cpy #GB_HAWK
  bne others
  lda OEXTRA,x         \ his record, AR2 of area-more.fth: bit 4 dead, bit 5 counted, or nobody's kill
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda $7F5B,y
  and #48
  eor #16
  bne hawk
  lda $7F5B,y
  ora #32
  sta $7F5B,y
  lda #GB_HAWKS
  jsr GB_COUNT
hawk: ldy #GB_HAWK
  bne others
yeti:
  lda GB_AYB,x
  and #12
  cmp #8
  bne others
  ora GB_AYB,x
  ora #4
  sta GB_AYB,x
  lda #GB_YETIS
  jsr GB_COUNT
  ldy #GB_YETI
others:
  lda CPIC,x           \ the first picture of a level comes before AREA_NEW: OEXTRA is still the side it looks to
  ora OHP,x
  bne box
  lda GB_MARK-85,y
  and #$7F
  bne list1
box: lda OEXTRA,x      \ the number of its picture box
  and #15
  clc
  adc GB_LIST-85,y
list1: tay
  cmp CPIC,x
  beq same
first: tya
  sta CPIC,x
  cmp #GB_DIES_A
  bne begins
  lda #GB_BOSSES
  jsr GB_COUNT
  ldy #GB_DIES_A
begins:
  lda #0
  sta CAT,x
  beq load
same: dec CWAIT,x
  bne list
  inc CAT,x
  lda CAT,x
  cmp GB_LENGTH_A-75,y
  bcc load
  lda GB_NEXT_A-75,y
  beq stays
  tay
  bne first
stays: dec CAT,x
  lda CAT,x
load: clc
  adc GB_START_A-75,y
  tay
  lda GB_FRAMES_A,y
  sta OFRAME,x
  lda GB_STEPS_A,y
  sta CWAIT,x
list: ldy CPIC,x
  lda OFACE,x
  and GB_TURNS_A-75,y
  cmp #1
  rts
END-CODE
CODE GB_PICTURE
  ldy AREA_NUMBER
  dey
  beq a1
  dey
  beq a2
  jmp GB_PICTURE_3
a1: jmp GB_PICTURE_1
a2: jmp GB_PICTURE_2
END-CODE
CODE GB_WOKEN \ X = slot of one that was made in this step: a mark in CPIC, it may be killed before it has a picture
  ldy OTYPE,x
  lda GB_MARK-85,y
  sta CPIC,x
  lda #0
  sta CWAIT,x
  sta OFRAME,x
  rts
END-CODE
CODE GB_GONE_A \ X = slot without a creature that had the list GTMP: it counts, and the items' code lists what it left
  ldy GTMP
  lda GB_KIND_A-75,y
  cmp #255             \ nobody's kill, or counted when it died
  beq gone
  jmp GB_COUNT
gone: inc ITEM_EPOCH
  rts
END-CODE
CODE GB_GONE
  ldy AREA_NUMBER
  dey
  beq a1
  dey
  beq a2
  jmp GB_GONE_3
a1: jmp GB_GONE_1
a2: jmp GB_GONE_2
END-CODE
CODE GB_BEFORE \ before MOBS-NEW and MOBS-STEP: new creatures of ours into the order, before those of the mines
  lda CREATURE_EPOCH
  cmp GB_EPOCH
  beq no
  lda #$A8             \ AREA_NEW
  ldy #$F3
  jmp IG_FAR
no: rts
END-CODE
\ The ice caves have no floor. Creatures and push blocks that have left the room are gone and nobody's kill (oEnemy.gml and oPushBlock.gml,
\ event 7_0). Things and the damsel stay where they are, as in the original: under the picture, asleep.
CODE GB_FALLEN \ X does not stay
  lda ROWS
  cmp #38
  beq ice
  rts
ice: ldy IG_CREATURES
  beq blocks
  dey
loop: ldx IG_CORDER,y
  lda OYH,x
  cmp #2               \ y = 608
  bne next
  lda OYL,x
  cmp #$60
  bcc next
  cpx HELD
  beq next
  lda OTYPE,x
  cmp #GB_LADY
  beq next
  cmp #$E3         \ he, looks and bullets are no oEnemy; $FF has gone already
  beq next
  cmp #$E4
  beq next
  cmp #$E6
  bcs next
  lda #$FF             \ as MREMOVE
  sta OTYPE,x
  lda #0
  sta OFL,x
  lda #32              \ a picture that GONE of game-gone.fth does not count
  sta OANIM,x
  sta GB_LEFT
  lda #GB_NOBODY
  sta OFRAME,x
next: dey
  bpl loop
blocks: ldx #0
b: txa
  lsr a
  lsr a
  cmp LOOSE
  bcs end
  lda H_BLOCKS+3,x
  cmp #2
  bne n
  lda H_BLOCKS+2,x
  cmp #$60
  bcs out
n: inx
  inx
  inx
  inx
  bne b
end: rts
out: txa               \ as BLOCK-OUT of game-block.fth: the others move up
  pha
  lsr a
  lsr a
  tay
l: iny
  cpy H_BLOCKCOUNT
  bcs last
  lda BSTAT,y
  sta BSTAT-1,y
  lda BFALL,y
  sta BFALL-1,y
  lda BOLDX,y
  sta BOLDX-1,y
  lda BUNDER,y
  sta BUNDER-1,y
  lda BCOL,y
  sta BCOL-1,y
  lda BROW,y
  sta BROW-1,y
  .rep 4
  lda H_BLOCKS+4+I,x
  sta H_BLOCKS+I,x
  .end
  inx
  inx
  inx
  inx
  bcc l
last: dec H_BLOCKCOUNT
  dec LOOSE
  jsr BLOCKS_REBUILD
  lda #1
  sta GRIDMOVED
  pla
  tax
  jmp b
END-CODE
CODE GB_AFTER \ behind MOBS-STEP: who fell out of the room is gone, stunned ones that fly hit others
  txa
  pha
  jsr GB_FALLEN
  lda GB_FLY
  ora GB_LEFT
  beq none
  lda #$FF
  sta GB_BODY
hits: lda #$A8         \ AREA_BODIES
  ldy #$EA
  jsr IG_FAR
  bcc none
  jsr CREATURE_HIT
  jmp hits
none: pla
  tax
  rts
END-CODE
CODE GB_BULLET \ X = slot of a bullet, 7210 .. 7215 = the box that it swept: carry clear: hits nobody. Else X = whom, or the bullet itself: all is done
  ldy #0
who: jsr CREATURE_FIND
  bcc none
  tya
  pha
  ldy GB_SHOT
  lda OTYPE,x
  cmp #GB_LADY
  beq hits
  lda OEXTRA,y         \ a shopkeeper's bullets hit damsels only
  bpl hits
  pla
  tay                  \ 1 or more
  bne who
hits: pla
  lda OTYPE,x
  cmp #85
  bcc mines
  cmp #$E0
  bcs mines
  lda OXL,y
  sta $7210
  lda OXH,y
  sta $7211
  lda #4
  sta $7212
  lda #5
  sta $7213
  lda OVXL,y
  sta $7214
  lda OVXH,y
  sta $7215
  tya
  pha
  jsr CREATURE_HIT
  pla
  sta GB_SHOT
  tax
mines: sec
none: rts
END-CODE
CODE GB_TRAP \ X = slot of a creature of types 85-DF: its box for TTEST of mobs-traps.fth, 2 .. 6 = TB .. TR1. Carry set: it has none. X stays
  lda OTYPE,x
  sec
  sbc #85
  tay
  lda OEXTRA,x
  and #15
  clc
  adc GB_TBASE,y
  tay
  lda GB_TWIDE,y
  beq none
  sta 4
  lda GB_TRIGHT,y
  clc
  adc OXL,x
  sta 2
  lda OXH,x
  adc #0
  sta 3
  lda GB_TTOP,y
  clc
  adc OYL,x
  sta 5
  lda OYH,x
  adc #0
  sta 6
  lda GB_THIGH,y       \ its last line first
  clc
  adc 5
  pha
  lda 6
  adc #0
  tay
  .rep 4
  lsr 6
  ror 5
  .end
  sty 6
  pla
  .rep 4
  lsr 6
  ror a
  .end
  sta 6
  clc
  rts
none: sec
  rts
END-CODE
CODE GB_INIT \ a new level, after MOBS-INIT
  ldy #0               \ the generator has used 66E8-67FC
  tya
l: sta $66E8,y
  iny
  bne l
  ldy #$14
m: sta $67E8,y
  dey
  bpl m
  lda #$A8             \ AREA_INIT
  ldy #$ED
  jsr IG_FAR
  lda AREA_NUMBER
  cmp #3
  bne no
  lda #$B4             \ ALAVA of area-spurts.fth
  ldy #$F0
  jmp IG_FAR
no: rts
END-CODE
DECIMAL
