\ Live objects are 24 arrays of 64 bytes, one per field. X selects a slot.
\ Flag bit 0 = awake; bit 1 = creature. Status bit 0 = rest.
HEX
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
644 CONSTANT BENCHMODE
64D CONSTANT WALKPROBE
645 CONSTANT STEPS
647 CONSTANT AWAKECOUNT
648 CONSTANT WALKCOUNT
649 CONSTANT ITEMCOUNT
64A CONSTANT CONTACTS
64C CONSTANT ACTUAL_COUNT
64E CONSTANT RESTCOUNT
64F CONSTANT WAKECURSOR
660 CONSTANT WAKEOLDX
662 CONSTANT WAKEOLDY
FD CONSTANT WAKEVALID
FE CONSTANT WAKEEND
FF CONSTANT WAKEFULL
63D CONSTANT WAKEOLDCOL
63E CONSTANT WAKEOLDROW
63F CONSTANT WAKESTART
641 CONSTANT THCOUNT
E6 CONSTANT RESTX
E8 CONSTANT THPTR
650 CONSTANT MINVX
654 CONSTANT MAXVX
658 CONSTANT MINVY
65C CONSTANT MAXVY
A0 BUFFER CREATED

74A0 CONSTANT OTYPE
74E0 CONSTANT OFL
7520 CONSTANT OXL
7560 CONSTANT OXH
75A0 CONSTANT OYL
75E0 CONSTANT OYH
7620 CONSTANT OVXL
7660 CONSTANT OVXH
76A0 CONSTANT OVYL
76E0 CONSTANT OVYH
7720 CONSTANT OSTATUS
7760 CONSTANT OTIMERL
77A0 CONSTANT OTIMERH
77E0 CONSTANT OHP
7820 CONSTANT OFACE
7860 CONSTANT OFRAME
78A0 CONSTANT OANIM
78E0 CONSTANT OHOLDER
7920 CONSTANT OXF
7960 CONSTANT OYF
79A0 CONSTANT OWIDTH
79E0 CONSTANT OHEIGHT
7A20 CONSTANT OEXTRA
7A60 CONSTANT OSOURCE
CODE POOL-INIT
  lda #$FF
  sta KINDROW
  lda #0
  sta ROTATE
  sta BENCHMODE
  sta WAKECURSOR
  sta WAKEVALID
  sta THCOUNT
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

CODE SELECT_OBJ \ A -> X slot
  tax
  rts
END-CODE
CODE ALLOC_OBJ \ A = new nonzero type; A and X = slot, or $FF
  sta OBJECT_TYPE
  ldx #0
loop: lda OTYPE,x
  beq found
  inx
  cpx #64
  bcc loop
  lda #$FF
  tax
  rts
found: lda #0
  .rep 24
  sta OBJECTS+I*64,x
  .end
  lda OBJECT_TYPE
  sta OTYPE,x
  lda #1
  sta OFL,x
  lda #2
  sta OSTATUS,x
  lda #8
  sta OWIDTH,x
  lda #16
  sta OHEIGHT,x
  lda #$FF
  sta OSOURCE,x
  txa
  rts
END-CODE
CODE OBJECT-NEW ( type -- slot|-1 )
  lda 0,x
  beq fail
  stx XS
  jsr ALLOC_OBJ
  ldx XS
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
: OBJECT-AT ( slot -- type-address ) OBJECTS + ;
: OBJECT-FIELD ( slot field -- address ) 40 * + OBJECTS + ;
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

CODE OBJECT_VISIBLE \ X = slot, A=nonzero inside the logic rectangle
  lda OFL,x
  sta OBJECT_FLAGS
  and #2
  tay
  lda OXL,x
  cmp MINVX,y
  lda OXH,x
  sbc MINVX+1,y
  bcc far
  lda OXL,x
  cmp MAXVX,y
  lda OXH,x
  sbc MAXVX+1,y
  bcs far
  lda OYL,x
  cmp MINVY,y
  lda OYH,x
  sbc MINVY+1,y
  bcc far
  lda OYL,x
  cmp MAXVY,y
  lda OYH,x
  sbc MAXVY+1,y
  bcs far
  lda #1
  rts
far: lda #0
  rts
END-CODE
CODE UPDATE_AWAKE
  jsr VIEW_BOUNDS
  ldx #0
  stx AWAKECOUNT
loop: lda OTYPE,x
  beq next
  jsr OBJECT_VISIBLE
  beq asleep
  inc AWAKECOUNT
  lda OBJECT_FLAGS
  ora #1
  bne store
asleep: lda OBJECT_FLAGS
  and #$FE
store: sta OFL,x
next: inx
  cpx #64
  bcc loop
  rts
END-CODE
CODE WAKE_THINGS \ stationary: 40 creation records; movement checks entering strips.
  lda WAKECURSOR
  sta WAKESTART
  clc
  adc #40
  sta WAKEEND
  cmp #160
  bcc cursor
  lda #0
cursor: sta WAKECURSOR
  lda #0
  sta WAKEFULL
  lda WAKEVALID
  beq first
  lda LOGICX
  cmp WAKEOLDX
  bne changed
  lda LOGICX+1
  cmp WAKEOLDX+1
  bne changed
  lda LOGICY
  cmp WAKEOLDY
  bne changed
  lda LOGICY+1
  cmp WAKEOLDY+1
  beq stationary
changed: lda WAKEOLDX
  ldy WAKEOLDX+1
  jsr PIXEL_CELL
  sta WAKEOLDCOL
  lda WAKEOLDY
  ldy WAKEOLDY+1
  jsr PIXEL_CELL
  sta WAKEOLDROW
  lda #1
  sta WAKEFULL
  bne full
first: lda #2
  sta WAKEFULL
full: lda #1
  sta WAKEVALID
  lda LOGICX
  sta WAKEOLDX
  lda LOGICX+1
  sta WAKEOLDX+1
  lda LOGICY
  sta WAKEOLDY
  lda LOGICY+1
  sta WAKEOLDY+1
  lda #0
  beq start
stationary: lda THCOUNT
  beq done
  lda WAKESTART
  cmp THCOUNT
  bcc start
  lda #0
  sta WAKECURSOR
  sta WAKESTART
  lda #40
  sta WAKEEND
  lda #0
start: sta THIDX
  lda #0
  sta THPTR+1
  lda THIDX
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
loop: ldy #0
  lda (THPTR),y
  beq endlist
  sta TH_TYPE
  ldy THIDX
  lda CREATED,y
  bne next
  lda WAKEFULL
  cmp #1
  bne candidate
  lda THIDX
  cmp WAKESTART
  bcc strip
  cmp WAKEEND
  bcc candidate
strip: ldy #1
  lda (THPTR),y
  sec
  sbc WAKEOLDCOL
  beq candidate
  cmp #19
  bcs candidate
  iny
  lda (THPTR),y
  sec
  sbc WAKEOLDROW
  beq candidate
  cmp #14
  bcc next
candidate:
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
  beq next
  ldy THIDX
  lda #1
  sta CREATED,y
  lda OBJECT_FLAGS
  ora #1
  sta OFL,x
  lda POINTX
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
next: lda THPTR
  clc
  adc #4
  sta THPTR
  bcc nohigh
  inc THPTR+1
nohigh: inc THIDX
  lda WAKEFULL
  bne fullscan
  lda THIDX
  cmp WAKEEND
  bcc loop
  rts
fullscan: lda THIDX
  cmp #160
  bcc loop
  sta THCOUNT
  rts
endlist: lda THIDX
  sta THCOUNT
  lda WAKECURSOR
  cmp THCOUNT
  bcc done
  lda #0
  sta WAKECURSOR
done: rts
END-CODE

CODE STEP_WALKER \ 1px synthetic walker on an aligned 8x16 box
  lda #0
  sta WALKPROBE
  lda OVXH,x
  sta AXISDELTA
  bmi left
  lda OXL,x
  clc
  adc #8
  sta EDGE
  and #15
  beq checkright
  lda OSTATUS,x
  and #2
  beq move
checkright: lda OXL,x
  clc
  adc #8
  lda OXH,x
  adc #0
  jmp foot
left: lda OXL,x
  sec
  sbc #1
  sta EDGE
  and #15
  cmp #15
  beq checkleft
  lda OSTATUS,x
  and #2
  beq move
checkleft: lda OXL,x
  sec
  sbc #1
  lda OXH,x
  sbc #0
foot: tay
  lda #1
  sta WALKPROBE
  lda EDGE
  jsr PIXEL_CELL
  sta WCOL
  lda OYL,x
  clc
  adc #16
  sta TEMP
  lda OYH,x
  adc #0
  tay
  lda TEMP
  jsr PIXEL_CELL
  sta WROW
  tay
  lda WCOL
  jsr SOLID_AT
  beq turn
  lda OSTATUS,x
  and #$FD
  sta OSTATUS,x
  lda EDGE
  and #15
  ldy AXISDELTA
  bmi leftedge
  cmp #0
  bne move
  beq wall
leftedge: cmp #15
  bne move
wall: lda #2
  sta WALKPROBE
  ldy WROW
  dey
  lda WCOL
  jsr SOLID_AT
  bne turn
move: lda AXISDELTA
  bmi backward
  inc OXL,x
  bne done
  inc OXH,x
  rts
backward: lda OXL,x
  bne low
  dec OXH,x
low: dec OXL,x
  rts
turn: lda OVXL,x
  eor #$FF
  clc
  adc #1
  sta OVXL,x
  lda OVXH,x
  eor #$FF
  adc #0
  sta OVXH,x
  lda OFACE,x
  eor #1
  sta OFACE,x
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
done: rts
END-CODE

CODE STEP_ITEM \ 8px synthetic item, downward 8.8 velocity
  lda OVYL,x
  clc
  adc #64
  sta OVYL,x
  sta TEMP
  lda OVYH,x
  adc #0
  cmp #4
  bcc speed
  lda #0
  sta OVYL,x
  sta TEMP
  lda #4
speed: sta OVYH,x
  sta AXISDELTA
  lda OYF,x
  clc
  adc TEMP
  sta OYF,x
  lda AXISDELTA
  adc #0
  beq done
  sta AXISDELTA
  lda OHEIGHT,x
  sec
  sbc #1
  clc
  adc OYL,x
  and #15
  clc
  adc AXISDELTA
  cmp #16
  bcs crossing
move: lda OYL,x
  clc
  adc AXISDELTA
  sta OYL,x
  bcc done
  inc OYH,x
  rts
crossing: lda OHEIGHT,x
  sec
  sbc #1
  clc
  adc AXISDELTA
  clc
  adc OYL,x
  sta TEMP
  lda OYH,x
  adc #0
  tay
  lda TEMP
  jsr PIXEL_CELL
  sta WROW
  lda OXL,x
  sta EDGE
  ldy OXH,x
  jsr PIXEL_CELL
  sta WCOL
  ldy WROW
  jsr SOLID_AT
  bne landed
  lda EDGE
  and #15
  cmp #9
  bcc move
  lda WCOL
  clc
  adc #1
  ldy WROW
  jsr SOLID_AT
  beq move
landed: lda WROW
  asl a
  asl a
  asl a
  asl a
  sec
  sbc OHEIGHT,x
  sta OYL,x
  php
  lda WROW
  lsr a
  lsr a
  lsr a
  lsr a
  plp
  sbc #0
  sta OYH,x
  lda #0
  sta OVYL,x
  sta OVYH,x
  sta OYF,x
  lda OSTATUS,x
  ora #1
  sta OSTATUS,x
done: rts
END-CODE

CODE WAKE_REST \ current dirty coordinates are still queued; invalidate affected support.
  lda QCOUNT
  beq done
  ldx #0
loop: lda OTYPE,x
  beq next
  lda OFL,x
  and #2
  beq item
  lda OSTATUS,x
  ora #2
  sta OSTATUS,x
  bne next
item: lda OSTATUS,x
  and #1
  beq next
  lda OYL,x
  clc
  adc OHEIGHT,x
  sta TEMP
  lda OYH,x
  adc #0
  tay
  lda TEMP
  jsr PIXEL_CELL
  sta WROW
  lda OXL,x
  ldy OXH,x
  jsr PIXEL_CELL
  sta WCOL
  lda OWIDTH,x
  sec
  sbc #1
  clc
  adc OXL,x
  sta TEMP
  lda OXH,x
  adc #0
  tay
  lda TEMP
  jsr PIXEL_CELL
  sta RESTX
  lda QCOUNT
  sta ILEFT
  ldy QHEAD
cell: lda QUEUE,y
  cmp WCOL
  bcc skip
  cmp RESTX
  bcc row
  bne skip
row: lda QUEUE+1,y
  cmp WROW
  beq wake
skip: iny
  iny
  tya
  and #63
  tay
  dec ILEFT
  bne cell
  beq next
wake: lda OSTATUS,x
  and #$FE
  sta OSTATUS,x
  lda OFL,x
  and #$FB
  sta OFL,x
next: inx
  cpx #64
  bcc loop
done: rts
END-CODE
CODE WAKE-REST
  stx XS
  jsr WAKE_REST
  ldx XS
  rts
END-CODE
CODE WAKE-OBJECT ( slot -- )
  ldy 0,x
  lda OSTATUS,y
  and #$FE
  sta OSTATUS,y
  lda OFL,y
  and #$FB
  sta OFL,y
  inx
  inx
  rts
END-CODE


CODE BENCH_CREATURE \ target workload: about 900 cycles INCLUDING dummy motion.
  lda BENCHMODE
  beq done
  ldy WALKPROBE
  lda waits,y
  tay
loop: dey
  bne loop
done: rts
waits: .byte 137 113 93
END-CODE

CODE STEP_OBJECTS
  jsr VIEW_BOUNDS
  ldx #0
  stx AWAKECOUNT
  stx WALKCOUNT
  stx ITEMCOUNT
  stx RESTCOUNT
loop: lda OTYPE,x
  beq next
  lda OSTATUS,x
  and #1
  beq live
  inc RESTCOUNT
  jmp next
live: jsr OBJECT_VISIBLE
  beq sleep
  inc AWAKECOUNT
  lda OBJECT_FLAGS
  ora #1
  sta OFL,x
  and #2
  beq item
  jsr STEP_WALKER
  jsr BENCH_CREATURE
  inc WALKCOUNT
  jmp next
item: jsr STEP_ITEM
  inc ITEMCOUNT
  jmp next
sleep: lda OBJECT_FLAGS
  and #$FE
  sta OFL,x
next: inx
  cpx #64
  bcc loop
  rts
END-CODE
CODE WAKE-OBJECTS
  stx XS
  jsr WAKE_REST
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
