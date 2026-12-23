\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-common.fth: bank 40. New creatures of levels 5-16 in their slots, blows to them, looking for creatures, and which one's
\ step it is. Entries at the bank's end, see compiler/area-mobs.js; the words that call them: area-call.fth.
HEX
7210 CONSTANT AP0      \ what the words for others are given, 6 bytes, as MP0 .. MP5
CODE AREA_INIT \ a new level, after MOBS-INIT: is there water or lava?
  stx MSX
  lda #0
  sta AWET
  sta ASWIM
  sta MP
  sta MT
  tay
  lda #>KIND
  sta MP+1
  lda ROWS
  sta MJ
row: ldy #41
cell: lda (MP),y
  tax
  lda ALIQ,x
  ora MT
  sta MT
  dey
  bpl cell
  clc
  lda MP
  adc #42
  sta MP
  bcc same
  inc MP+1
same: dec MJ
  bne row
  lda MT
  and #3
  sta AWET
  ldx MSX
  rts
END-CODE
CODE AFIRST \ X = slot of a new one of ours: the values that do not depend on where it comes from
  lda OFL,x
  ora #8
  sta OFL,x
  ldy OTYPE,x
  lda ALIFE-AT_FIRST,y
  sta OHP,x
  lda APICS-AT_FIRST,y
  sta APIC,x
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
  rts
END-CODE
CODE AADOPT \ X = slot of a new thing of the kind creature: if it is ours, its first values and its place in the order
  lda OTYPE,x
  cmp #AT_FIRST
  bcc others
  cmp #AT_END          \ and those that are not built yet
  bcs others
  tay
  lda ALIFE-AT_FIRST,y
  beq others
  lda OEXTRA,x         \ 0 left, 1 right
  sta OFACE,x
  jsr AFIRST
  stx MSX
  lda OSOURCE,x
  sta MT
  ldy MCOUNT
loop: tya
  beq put
  ldx MORDER-1,y
  lda OSOURCE,x
  cmp MT
  bcc put
  txa
  sta MORDER,y
  dey
  jmp loop
put: ldx MSX
  txa
  sta MORDER,y
  inc MCOUNT
others: rts
END-CODE
CODE AREA_NEW \ before the creatures' turn, if CREATURE_EPOCH has changed. The mines' code does the same for the rest
  stx MSAVE
  jsr ANEW
  ldx MSAVE
  rts
END-CODE
CODE AREA_MAKE \ A = type, 7210 .. 7213 = x, y: X = slot of a new creature, without speed, FF if there is none
  pha
  jsr MCOMES
  pla
  jsr ATHING
  bcs is
  ldx #$FF
  rts
is: lda #$0B
  sta OFL,x
  jsr AFIRST
  jsr MROLL            \ which way it looks first
  asl a
  lda #0
  rol a
  sta OFACE,x
  lda AP0
  sta OXL,x
  lda AP0+1
  sta OXH,x
  lda AP0+2
  sta OYL,x
  lda AP0+3
  sta OYH,x
  txa
  ldy MCOUNT
  sta MORDER,y
  inc MCOUNT
  jmp MGOES
END-CODE
CODE AREA_HIT \ X = slot, 7210, 7211 = x from where, 7212 = how hard, 7213 = by what, see CREATURE_HIT; 7214, 7215 = speed sideways of a thing or bullet. X stays
\ One that it kills goes in its own next step
  lda OFL,x
  lsr a
  bcs wakes
  inc TDIRTY           \ asleep, and now it may have a speed: the traps look again
wakes: lda #2
  ora OSTATUS,x
  sta OSTATUS,x
  lda AP0+2
  ldy AP0+3
  cpy #5
  bne n5
  lda #4
n5: jsr ALESS
  ldy AP0+3
  cpy #4
  bcc out
  beq thing
  cpy #6
  beq blast
  bcs out
  lda AP0+4            \ a bullet: its own speed, and up by 4
  sta OVXL,x
  lda AP0+5
  sta OVXH,x
  lda #$FC
  bne up
blast: lda AP0         \ 5 away from it, and up by 6
  cmp OXL,x
  lda AP0+1
  sbc OXH,x
  lda #5
  bcc right
  lda #$FB
right: sta OVXH,x
  lda #0
  sta OVXL,x
  lda #$FA
up: sta OVYH,x
  lda #0
  sta OVYL,x
out: rts
thing: lda AP0+4       \ 0.3 of its speed
  sta OVXL,x
  lda AP0+5
  sta OVXH,x
  jmp MTHIRD
END-CODE
CODE AREA_FIND \ MOBS_FIND, for all creatures of the later levels
  sty MT2
  jsr MBOXES
  ldy MT2
  jmp AFINDS
END-CODE
CODE AREA_ONE \ the creature in slot X. A = 0: done
  jsr AHOPPER
  lda #0
  rts
END-CODE
DECIMAL
