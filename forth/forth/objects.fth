\ Object records occupy 24 bytes each at $74A0. Type zero marks a free slot.
\ Flag bit 0 = awake; bit 1 = creature (asymmetric wake margin).
\ Bytes 18-23 are engine-owned: subpixels x/y, box width/height, extra, source index.
HEX
E6 CONSTANT OBJ
E8 CONSTANT THPTR
EA CONSTANT FRAMEPTR
EC CONSTANT SPRX
EE CONSTANT SPRY
624 CONSTANT OBJID
625 CONSTANT OBJECT_TYPE
626 CONSTANT OBJECT_FLAGS
627 CONSTANT POINTX
629 CONSTANT POINTY
62B CONSTANT VIEWX
62D CONSTANT VIEWY
62F CONSTANT MARGIN
630 CONSTANT LIMITX
632 CONSTANT LIMITY
634 CONSTANT THIDX
635 CONSTANT TH_TYPE
636 CONSTANT TH_EXTRA
E1 CONSTANT LOOPID
E2 CONSTANT LOOPCOUNT
639 CONSTANT DUMMY
DB CONSTANT OAMNEXT
63B CONSTANT ROTATE
63C CONSTANT FIRSTOBJ
DD CONSTANT PIECES
DE CONSTANT FACING
63F CONSTANT ATTR
E4 CONSTANT OFFSET
E5 CONSTANT TILEBYTE
642 CONSTANT AXISDELTA
644 CONSTANT STEP_PHASE
645 CONSTANT STEPS
647 CONSTANT AWAKECOUNT
648 CONSTANT WALKCOUNT
649 CONSTANT ITEMCOUNT
64A CONSTANT CONTACTS
64C CONSTANT ACTUAL_COUNT
64D CONSTANT OBJECT_LIMIT
650 CONSTANT MINVX
654 CONSTANT MAXVX
658 CONSTANT MINVY
65C CONSTANT MAXVY
A0 BUFFER CREATED
CODE OBJ_LOW
  .rep 64
  .byte <OBJECTS+I*24
  .end
END-CODE
CODE OBJ_HIGH
  .rep 64
  .byte >OBJECTS+I*24
  .end
END-CODE
CODE SELECT_OBJ \ A = slot
  tay
  lda OBJ_LOW,y
  sta OBJ
  lda OBJ_HIGH,y
  sta OBJ+1
  rts
END-CODE
CODE OBJECT-AT ( slot -- address )
  ldy 0,x
  lda OBJ_LOW,y
  sta 0,x
  lda OBJ_HIGH,y
  sta 1,x
  rts
END-CODE
CODE POOL-INIT
  lda #$FF
  sta KINDROW
  lda #0
  sta ROTATE
  sta STEP_PHASE
  sta STEPS
  sta STEPS+1
  sta OAMREADY
  ldy #0
clear:
  .rep 6
  sta OBJECTS+I*256,y
  .end
  iny
  bne clear
  ldy #0
again: sta CREATED,y
  iny
  cpy #160
  bne again
  rts
END-CODE
CODE ALLOC_OBJ \ A = new nonzero type, return A=slot or $FF if full
  sta OBJECT_TYPE
  lda #0
  sta OBJID
loop: lda OBJID
  jsr SELECT_OBJ
  ldy #0
  lda (OBJ),y
  beq found
  inc OBJID
  lda OBJID
  cmp #64
  bcc loop
  lda #$FF
  rts
found: lda #0
  ldy #23
clear: sta (OBJ),y
  dey
  bpl clear
  iny
  lda OBJECT_TYPE
  sta (OBJ),y
  ldy #1
  lda #1
  sta (OBJ),y
  ldy #20
  lda #8
  sta (OBJ),y
  iny
  lda #16
  sta (OBJ),y
  ldy #23
  lda #$FF
  sta (OBJ),y
  lda OBJID
  rts
END-CODE
CODE OBJECT-NEW ( type -- slot|-1 )
  lda 0,x
  beq fail
  jsr ALLOC_OBJ
  sta 0,x
  lda #0
  ldy 0,x
  cpy #$FF
  bne result
fail: lda #$FF
  sta 0,x
result: sta 1,x
  rts
END-CODE
: OBJECT-FREE ( slot -- ) OBJECT-AT 0 SWAP C! ;
CODE VIEW_TEST \ OBJECT_FLAGS, POINTX/Y -> A nonzero if inside logic view
  lda OBJECT_FLAGS
  and #2
  beq item
  lda #20
  sta MARGIN
  lda #$58          \ 320+20+4 = 344
  sta LIMITX
  lda #1
  sta LIMITX+1
  lda #8            \ 240+20+4 = 264
  sta LIMITY
  lda #1
  bne bounds
item: lda #16
  sta MARGIN
  lda #$60          \ 320+32 = 352
  sta LIMITX
  lda #1
  sta LIMITX+1
  lda #$10          \ 240+32 = 272
  sta LIMITY
  lda #1
bounds: sta LIMITY+1
  lda POINTX
  sec
  sbc LOGICX
  sta VIEWX
  lda POINTX+1
  sbc LOGICX+1
  sta VIEWX+1
  lda VIEWX
  clc
  adc MARGIN
  sta VIEWX
  lda VIEWX+1
  adc #0
  cmp LIMITX+1
  bcc y
  bne far
  lda VIEWX
  cmp LIMITX
  bcs far
y: lda POINTY
  sec
  sbc LOGICY
  sta VIEWY
  lda POINTY+1
  sbc LOGICY+1
  sta VIEWY+1
  lda VIEWY
  clc
  adc MARGIN
  sta VIEWY
  lda VIEWY+1
  adc #0
  cmp LIMITY+1
  bcc near
  bne far
  lda VIEWY
  cmp LIMITY
  bcs far
near: lda #1
  rts
far: lda #0
  rts
END-CODE
CODE OBJECT_POINT
  ldy #1
  lda (OBJ),y
  sta OBJECT_FLAGS
  iny
  lda (OBJ),y
  sta POINTX
  iny
  lda (OBJ),y
  sta POINTX+1
  iny
  lda (OBJ),y
  sta POINTY
  iny
  lda (OBJ),y
  sta POINTY+1
  rts
END-CODE

CODE VIEW_BOUNDS \ computed once per logic step; bounds are half-open and clamped to 0
  ldx #0
loop: lda LOGICX
  sec
  sbc margins,x
  sta MINVX,x
  lda LOGICX+1
  sbc #0
  bcs minx
  lda #0
  sta MINVX,x
minx: sta MINVX+1,x
  lda LOGICY
  sec
  sbc margins,x
  sta MINVY,x
  lda LOGICY+1
  sbc #0
  bcs miny
  lda #0
  sta MINVY,x
miny: sta MINVY+1,x
  lda LOGICX
  clc
  adc maxxs,x
  sta MAXVX,x
  lda LOGICX+1
  adc #1
  sta MAXVX+1,x
  lda LOGICY
  clc
  adc maxys,x
  sta MAXVY,x
  lda LOGICY+1
  adc maxyhi,x
  sta MAXVY+1,x
  inx
  inx
  cpx #4
  bcc loop
  rts
margins: .byte 16 0 20 0
maxxs: .byte 80 0 68 0
maxys: .byte 0 0 244 0
maxyhi: .byte 1 0 0 0
END-CODE
CODE OBJECT_VISIBLE \ fast bounds test, flag bit 1 selects the margin.
  ldy #1
  lda (OBJ),y
  sta OBJECT_FLAGS
  and #2
  tax
  iny
  lda (OBJ),y
  cmp MINVX,x
  iny
  lda (OBJ),y
  sbc MINVX+1,x
  bcc far
  dey
  lda (OBJ),y
  cmp MAXVX,x
  iny
  lda (OBJ),y
  sbc MAXVX+1,x
  bcs far
  iny
  lda (OBJ),y
  cmp MINVY,x
  iny
  lda (OBJ),y
  sbc MINVY+1,x
  bcc far
  dey
  lda (OBJ),y
  cmp MAXVY,x
  iny
  lda (OBJ),y
  sbc MAXVY+1,x
  bcs far
  lda #1
  rts
far: lda #0
  rts
END-CODE

CODE UPDATE_AWAKE \ sleep in place; live state survives when the view moves away
  jsr VIEW_BOUNDS
  lda #0
  sta LOOPID
  sta AWAKECOUNT
loop: lda LOOPID
  jsr SELECT_OBJ
  ldy #0
  lda (OBJ),y
  beq next
  jsr OBJECT_VISIBLE
  beq asleep
  inc AWAKECOUNT
  lda OBJECT_FLAGS
  ora #1
  bne store
asleep: lda OBJECT_FLAGS
  and #$FE
store: ldy #1
  sta (OBJ),y
next: inc LOOPID
  lda LOOPID
  cmp #64
  bcc loop
  rts
END-CODE
CODE WAKE_THINGS \ ordered creation records, offsets and category supplied by data bank
  lda #<THINGS
  sta THPTR
  lda #>THINGS
  sta THPTR+1
  lda #0
  sta THIDX
loop: ldy #0
  lda (THPTR),y
  beq done
  sta TH_TYPE
  ldy THIDX
  lda CREATED,y
  bne next
  ldy TH_TYPE
  lda $D600,y
  sta OBJECT_FLAGS
  ldy #1
  lda (THPTR),y
  sta POINTX
  lda #0
  sta POINTX+1
  .rep 4
  asl POINTX
  rol POINTX+1
  .end
  ldy TH_TYPE
  lda $D400,y
  clc
  adc POINTX
  sta POINTX
  lda POINTX+1
  adc #0
  sta POINTX+1
  ldy #2
  lda (THPTR),y
  sta POINTY
  lda #0
  sta POINTY+1
  .rep 4
  asl POINTY
  rol POINTY+1
  .end
  ldy TH_TYPE
  lda $D500,y
  clc
  adc POINTY
  sta POINTY
  lda POINTY+1
  adc #0
  sta POINTY+1
  jsr VIEW_TEST
  beq next
  lda TH_TYPE
  jsr ALLOC_OBJ
  cmp #$FF
  beq done
  ldy THIDX
  lda #1
  sta CREATED,y
  ldy #1
  lda OBJECT_FLAGS
  ora #1
  sta (OBJ),y
  iny
  lda POINTX
  sta (OBJ),y
  iny
  lda POINTX+1
  sta (OBJ),y
  iny
  lda POINTY
  sta (OBJ),y
  iny
  lda POINTY+1
  sta (OBJ),y
  ldy #3
  lda (THPTR),y
  ldy #22
  sta (OBJ),y
  iny
  lda THIDX
  sta (OBJ),y
next: lda THPTR
  clc
  adc #4
  sta THPTR
  bcc nohigh
  inc THPTR+1
nohigh: inc THIDX
  lda THIDX
  cmp #160
  bcc loop
done: rts
END-CODE
CODE OBJECT_BOX
  ldy #2
  .rep 4
  lda (OBJ),y
  sta BOX+I
  iny
  .end
  ldy #20
  lda (OBJ),y
  sta BOXSIZE
  iny
  lda (OBJ),y
  sta BOXSIZE+2
  rts
END-CODE
CODE STORE_BOX
  ldy #2
  .rep 4
  lda BOX+I
  sta (OBJ),y
  iny
  .end
  rts
END-CODE
CODE STEP_WALKER \ synthetic 1px walker with an aligned 8x16 collision box.
  ldy #7
  lda (OBJ),y
  sta AXISDELTA
  bmi left
  ldy #2
  lda (OBJ),y
  clc
  adc #8
  sta EDGE
  iny
  lda (OBJ),y
  adc #0
  jmp foot
left: ldy #2
  lda (OBJ),y
  sec
  sbc #1
  sta EDGE
  iny
  lda (OBJ),y
  sbc #0
foot: tay
  lda EDGE
  jsr PIXEL_CELL
  sta WCOL
  ldy #4
  lda (OBJ),y
  clc
  adc #16
  sta TEMP
  iny
  lda (OBJ),y
  adc #0
  tay
  lda TEMP
  jsr PIXEL_CELL
  sta WROW
  tay
  lda WCOL
  jsr SOLID_AT
  beq turn
  \ At a crossed grid edge, also check the new body tile.
  lda EDGE
  and #15
  ldy AXISDELTA
  bmi leftedge
  cmp #0
  bne move
  beq wall
leftedge: cmp #15
  bne move
wall: ldy WROW
  dey
  lda WCOL
  jsr SOLID_AT
  bne turn
move: ldy #2
  lda AXISDELTA
  bmi backward
  lda (OBJ),y
  clc
  adc #1
  sta (OBJ),y
  bcc done
  iny
  lda (OBJ),y
  adc #0
  sta (OBJ),y
  rts
backward: lda (OBJ),y
  sec
  sbc #1
  sta (OBJ),y
  bcs done
  iny
  lda (OBJ),y
  sbc #0
  sta (OBJ),y
  rts
turn: ldy #6
  lda (OBJ),y
  eor #$FF
  clc
  adc #1
  sta (OBJ),y
  iny
  lda (OBJ),y
  eor #$FF
  adc #0
  sta (OBJ),y
  ldy #14
  lda (OBJ),y
  eor #1
  sta (OBJ),y
done: rts
END-CODE
CODE STEP_ITEM \ synthetic falling body, 8.8 acceleration and subpixel position.
  ldy #8
  lda (OBJ),y
  clc
  adc #64
  sta (OBJ),y
  sta TEMP
  iny
  lda (OBJ),y
  adc #0
  cmp #4
  bcc speed
  lda #4
  ldy #8
  pha
  lda #0
  sta (OBJ),y
  sta TEMP
  iny
  pla
speed: sta (OBJ),y
  sta AXISDELTA
  ldy #19
  lda (OBJ),y
  clc
  adc TEMP
  sta (OBJ),y
  lda AXISDELTA
  adc #0
  beq done
  sta AXISDELTA
  ldy #21
  lda (OBJ),y
  sec
  sbc #1
  ldy #4
  clc
  adc (OBJ),y
  and #15
  clc
  adc AXISDELTA
  cmp #16
  bcs crossing
move: lda (OBJ),y
  clc
  adc AXISDELTA
  sta (OBJ),y
  bcc done
  iny
  lda (OBJ),y
  adc #0
  sta (OBJ),y
  rts
crossing: ldy #21
  lda (OBJ),y
  sec
  sbc #1
  clc
  adc AXISDELTA
  ldy #4
  clc
  adc (OBJ),y
  sta TEMP
  iny
  lda (OBJ),y
  adc #0
  tay
  lda TEMP
  jsr PIXEL_CELL
  sta WROW
  ldy #2
  lda (OBJ),y
  sta EDGE
  iny
  lda (OBJ),y
  sta EDGE+1
  tay
  lda EDGE
  jsr PIXEL_CELL
  sta WCOL
  ldy WROW
  jsr SOLID_AT
  bne landed
  \ The 8px fixture may straddle a cell; test its other column too.
  lda EDGE
  and #15
  cmp #9
  bcc clear
  lda WCOL
  clc
  adc #1
  ldy WROW
  jsr SOLID_AT
  bne landed
clear: ldy #4
  jmp move
landed: lda WROW
  asl a
  asl a
  asl a
  asl a
  sta TEMP
  lda WROW
  lsr a
  lsr a
  lsr a
  lsr a
  sta EDGE+1
  ldy #21
  lda TEMP
  sec
  sbc (OBJ),y
  ldy #4
  sta (OBJ),y
  iny
  lda EDGE+1
  sbc #0
  sta (OBJ),y
  ldy #8
  lda #0
  sta (OBJ),y
  iny
  sta (OBJ),y
  ldy #19
  sta (OBJ),y
done: rts
END-CODE
CODE STEP_OBJECTS
  jsr VIEW_BOUNDS
  lda #0
  sta AWAKECOUNT
  sta LOOPID
  sta WALKCOUNT
  sta ITEMCOUNT
  lda #<OBJECTS
  sta OBJ
  lda #>OBJECTS
  sta OBJ+1
loop:
  ldy #0
  lda (OBJ),y
  beq next
  jsr OBJECT_VISIBLE
  beq sleep
  inc AWAKECOUNT
  lda OBJECT_FLAGS
  ora #1
  ldy #1
  sta (OBJ),y
  and #2
  beq item
  jsr STEP_WALKER
  inc WALKCOUNT
  jmp next
item: jsr STEP_ITEM
  inc ITEMCOUNT
  jmp next
sleep: lda OBJECT_FLAGS
  and #$FE
  ldy #1
  sta (OBJ),y
next: lda OBJ
  clc
  adc #24
  sta OBJ
  bcc advance
  inc OBJ+1
advance: inc LOOPID
  lda LOOPID
  cmp #64
  bcc loop
  rts
END-CODE
\ Public machine-code wrappers preserve Forth's X register.
CODE WAKE-OBJECTS
  stx XS
  jsr WAKE_THINGS
  ldx XS
  rts
END-CODE
CODE MOVE-OBJECTS
  stx XS
  jsr STEP_OBJECTS
  ldx XS
  rts
END-CODE
DECIMAL
