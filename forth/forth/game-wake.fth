\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-wake.fth: WAKE_THINGS for the game, in the place of that of objects.fth (compiler/game-link.js). It looks through all things of the
\ level only when the window has come to another cell. Those near it that are not there yet go into a list of 15, and only these are looked
\ at in the other steps. More of them: all are looked at in each step. Some levels have more things than the 64 slots: with fewer than 16
\ free, IG_REMOVED bit 7 asks IG_GIVE_BACK of item-native.fth for more, before the blast or the step that needs them.
HEX
F BUFFER NEARBY        \ numbers of things
VARIABLE WAKESUM       \ how many slots were in use when it asked for more the last time
VARIABLE NEARN         \ how many; 16 = too many. The high byte keeps the allocation cursor for this pass.
CODE WAKE_THINGS
  lda #0
  sta NEARN+1
  jsr SELECT_DATA
  lda LOGICX
  ldy LOGICX+1
  jsr PIXEL_CELL
  sec
  sbc #3
  sta WALKPROBE
  lda LOGICY
  ldy LOGICY+1
  jsr PIXEL_CELL
  sec
  sbc #3
  sta AXISDELTA
  lda WAKEVALID
  beq all
  lda WALKPROBE
  cmp WAKEOLDCOL
  bne all
  lda AXISDELTA
  cmp WAKEOLDROW
  bne all
  ldy NEARN
  cpy #$10
  beq all
  lda $71DA            \ IG_COUNT
  clc
  adc $70D8            \ MCOUNT
  cmp #48
  bcc calm
  cmp WAKESUM          \ once for each new number: if nothing can give a slot back, asking costs time
  beq calm
  sta WAKESUM
  lda #$80
  sta $71E6
calm: ldy #0
few: cpy NEARN
  bcs out
  sty WAKESTART
  lda NEARBY,y
  sta THIDX
  tay
  lda CREATED,y
  bne had
  sta THPTR+1
  tya
  asl a
  rol THPTR+1
  asl a
  rol THPTR+1
  clc
  adc #<THINGS
  sta THPTR
  lda THPTR+1
  adc #>THINGS
  sta THPTR+1
  jsr try
had: ldy WAKESTART
  iny
  bne few
out: rts
all: lda $71DA            \ IG_COUNT
  clc
  adc $70D8            \ MCOUNT
  cmp #48
  bcc many
  lda #$80
  sta $71E6
many: lda #1
  sta WAKEVALID
  lda WALKPROBE
  sta WAKEOLDCOL
  lda AXISDELTA
  sta WAKEOLDROW
  lda #0
  sta NEARN
  tax                   \ X is the record number, Y its offset within 64 records.
  tay
  lda #<THINGS
  sta THPTR
  lda #>THINGS
  sta THPTR+1
loop: lda CREATED,x      \ the terminator has no slot, and CREATED is clear there
  bne step0
  lda (THPTR),y
  beq end
  iny
  lda (THPTR),y
  sec
  sbc WALKPROBE
  cmp #25
  bcs step1
  iny
  lda (THPTR),y
  sec
  sbc AXISDELTA
  cmp #20
  bcs step2
  stx THIDX
  sty WAKESTART
  ldy NEARN
  cpy #$10
  beq look
  inc NEARN
  cpy #$F
  beq look
  txa
  sta NEARBY,y
look: lda THPTR+1     \ Restore the base of the 64 records after this candidate.
  pha
  lda WAKESTART
  sec
  sbc #2
  clc
  adc #<THINGS
  sta THPTR
  bcc record
  inc THPTR+1
record: jsr try
  pla
  sta THPTR+1
  lda #<THINGS
  sta THPTR
  ldy WAKESTART
  ldx THIDX
  jmp step2
step0: iny
step1: iny
step2: iny
  iny
  beq page
next: inx
  cpx #160
  bcc loop
end: rts
page: inc THPTR+1
  bne next
try: ldy #0            \ THIDX, THPTR: it comes to be, if it is in the window
  lda (THPTR),y
  sta TH_TYPE
  tay
  lda $D600,y
  sta OBJECT_FLAGS
  lda #16               \ Convert a cell to pixels. Interrupts leave the multiplier alone.
  sta $5206
  ldy #1
  lda (THPTR),y
  sta $5205
  ldy TH_TYPE
  lda $5205
  clc
  adc $D400,y
  sta POINTX
  lda $5206
  adc #0
  sta POINTX+1
  ldy #2
  lda (THPTR),y
  sta $5205
  ldy TH_TYPE
  lda $5205
  clc
  adc $D500,y
  sta POINTY
  lda $5206
  adc #0
  sta POINTY+1
  jsr VIEW_TEST
  beq no
  lda TH_TYPE
  ldx NEARN+1
  jsr ALLOC_OBJ_FROM
  cmp #$FF
  bne ok
  lda #$C0             \ full: this one again, when IG_GIVE_BACK has made room
  sta $71E6
  rts
ok:
  and #$FC             \ Groups before this slot are full. This pass only adds objects.
  sta NEARN+1
  ldy THIDX
  lda #1
  sta CREATED,y
  lda OBJECT_FLAGS
  ora #1
  sta OFL,x
  and #2
  beq item
  inc CREATURE_EPOCH
  jmp put
item: inc ITEM_EPOCH
put: lda POINTX
  sta OXL,x
  lda POINTX+1
  sta OXH,x
  lda POINTY
  sta OYL,x
  lda POINTY+1
  sta OYH,x
  ldy #3
  lda (THPTR),y
  sta OEXTRA,x
  lda THIDX
  sta OSOURCE,x
no: rts
END-CODE
CODE WAKE_FAR \ for game-blast.fth in bank 29
  jsr WAKE_THINGS
  lda #157
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE
DECIMAL
