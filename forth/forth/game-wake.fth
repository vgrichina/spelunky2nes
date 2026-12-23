\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-wake.fth: WAKE_THINGS for the game, in the place of that of objects.fth (compiler/game-link.js). It looks through all things of the
\ level only when the window has come to another cell. Those near it that are not there yet go into a list of 15, and only these are looked
\ at in the other steps. More of them: all are looked at in each step.
HEX
F BUFFER NEARBY        \ numbers of things
VARIABLE NEARN         \ how many; 16 = too many
CODE WAKE_THINGS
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
  ldy #0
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
all: lda #1
  sta WAKEVALID
  lda WALKPROBE
  sta WAKEOLDCOL
  lda AXISDELTA
  sta WAKEOLDROW
  lda #0
  sta NEARN
  sta THIDX
  lda #<THINGS
  sta THPTR
  lda #>THINGS
  sta THPTR+1
loop: ldy #0
  lda (THPTR),y
  beq out
  ldy THIDX
  lda CREATED,y
  bne next
  ldy #1
  lda (THPTR),y
  sec
  sbc WALKPROBE
  cmp #25
  bcs next
  iny
  lda (THPTR),y
  sec
  sbc AXISDELTA
  cmp #20
  bcs next
  ldy NEARN
  cpy #$10
  beq look
  inc NEARN
  cpy #$F
  beq look
  lda THIDX
  sta NEARBY,y
look: jsr try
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
  rts
try: ldy #0            \ THIDX, THPTR: it comes to be, if it is in the window
  lda (THPTR),y
  sta TH_TYPE
  tay
  lda $D600,y
  sta OBJECT_FLAGS
  ldy #1
  lda (THPTR),y
  jsr place
  ldy TH_TYPE
  lda $D400,y
  jsr off
  sta POINTX
  stx POINTX+1
  ldy #2
  lda (THPTR),y
  jsr place
  ldy TH_TYPE
  lda $D500,y
  jsr off
  sta POINTY
  stx POINTY+1
  jsr VIEW_TEST
  beq no
  lda TH_TYPE
  jsr ALLOC_OBJ
  cmp #$FF
  beq no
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
place: pha             \ times 16: TEMP low, X high
  lsr a
  lsr a
  lsr a
  lsr a
  tax
  pla
  asl a
  asl a
  asl a
  asl a
  sta TEMP
  rts
off: clc
  adc TEMP
  bcc o
  inx
o: rts
END-CODE
CODE WAKE_FAR \ for game-blast.fth in bank 29
  jsr WAKE_THINGS
  lda #157
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE
DECIMAL
