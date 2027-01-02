\ Live objects are 24 arrays of 64 bytes, one per field. X selects a slot.
\ Flag bit 0 = awake; bit 1 = creature. Status bit 0 = rest.
HEX
80 CONSTANT GHOST_RESERVED  \ an occupied slot with no flags or list entry
EA CONSTANT FRAMEPTR
EC CONSTANT SPRX
EE CONSTANT SPRY
624 CONSTANT OBJID
625 CONSTANT OBJECT_TYPE
626 CONSTANT OBJECT_FLAGS
AC CONSTANT VISIBLE_FLAGS \ EXBYTE before moving the visible object
627 CONSTANT POINTX
629 CONSTANT POINTY
62B CONSTANT VIEWX
62D CONSTANT VIEWY
62F CONSTANT MARGIN
630 CONSTANT LIMITX
632 CONSTANT LIMITY
634 CONSTANT THIDX
635 CONSTANT TH_TYPE
636 CONSTANT CREATURE_EPOCH \ incremented only for newly created creatures
637 CONSTANT ITEM_EPOCH \ new non-creature creation records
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
AC CONSTANT AXISDELTA \ EXBYTE, while moving an object
644 CONSTANT BENCHMODE
AB CONSTANT WALKPROBE \ TILE, while moving a walker
645 CONSTANT STEPS
647 CONSTANT AWAKECOUNT
648 CONSTANT WALKCOUNT
649 CONSTANT ITEMCOUNT
64C CONSTANT ACTUAL_COUNT
64E CONSTANT RESTCOUNT
64F CONSTANT WAKECURSOR
700 CONSTANT REST_OLDLOOK
740 CONSTANT REST_COL
780 CONSTANT REST_ROW
7C0 CONSTANT REST_NEWLOOK
664 CONSTANT REST_PENDING
660 CONSTANT WAKEOLDX
662 CONSTANT WAKEOLDY
665 CONSTANT WAKEVALID
A9 CONSTANT WAKEEND  \ ILEFT, while scanning creation records
AA CONSTANT WAKEFULL \ SLOT, while scanning creation records
63D CONSTANT WAKEOLDCOL
63E CONSTANT WAKEOLDROW
63F CONSTANT WAKESTART
641 CONSTANT THCOUNT
AB CONSTANT RESTX \ TILE, while scanning support cells
A7 CONSTANT THPTR \ PTR, while scanning creation records
650 CONSTANT MINVX
654 CONSTANT MAXVX
658 CONSTANT MINVY
65C CONSTANT MAXVY
A0 BUFFER CREATED
8 BUFFER ITEM_CACHE_VALID \ stationary item cache validity, one bit per slot
VARIABLE THROTTLE_ENABLED
VARIABLE THROTTLE
VARIABLE THROTTLE_LAST
VARIABLE FOCUSX
VARIABLE FOCUSY
VARIABLE FOCUSMINX
VARIABLE FOCUSMINY
VARIABLE FOCUSMAXX
VARIABLE FOCUSMAXY
VARIABLE SKIPPED
VARIABLE DOUBLED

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
  jsr GRID_DIRTY
  .fast RESET-OBJECT-COUNTS engine-objects.fth sta OFFGRID_BITS
  .rep 7
  sta OFFGRID_BITS+1+I
  .end
  .fast RESET-OBJECT-STEP engine-objects.fth ldy #0
clear:
  .rep 6
  sta OBJECTS+I*256,y
  .end
  sta REST_OLDLOOK,y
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
CODE ALLOC_OBJ_FROM \ A = new nonzero type, X = first group of four possible slots; A and X = slot, or $FF
  sta OBJECT_TYPE
loop: lda OTYPE,x
  beq found
  lda OTYPE+1,x
  beq second
  lda OTYPE+2,x
  beq third
  lda OTYPE+3,x
  beq fourth
  txa
  clc
  adc #4
  tax
  cpx #64
  bcc loop
  lda #$FF
  tax
  rts
fourth: inx
third: inx
second: inx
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
CODE ALLOC_OBJ \ A = new nonzero type; A and X = slot, or $FF
  ldx #0
  jmp ALLOC_OBJ_FROM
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

CODE VIEW_TEST \ OBJECT_FLAGS, POINTX/Y -> A nonzero if inside logic view
  lda OBJECT_FLAGS
  and #2
  tay
  lda POINTX
  sec
  sbc LOGICX
  sta VIEWX
  lda POINTX+1
  sbc LOGICX+1
  sta VIEWX+1
  lda VIEWX
  clc
  adc margins,y
  sta VIEWX
  lda VIEWX+1
  adc #0
  cmp #1
  bcc y
  bne far
  lda VIEWX
  cmp limitsx,y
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
  adc margins,y
  sta VIEWY
  lda VIEWY+1
  adc #0
  cmp #1
  bcc near
  bne far
  lda VIEWY
  cmp limitsy,y
  bcs far
near: lda #1
  rts
far: lda #0
  rts
margins: .byte 16 0 20
limitsx: .byte $60 0 $58
limitsy: .byte $10 0 $08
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
  sta VISIBLE_FLAGS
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
FAST-WORDS r3-items-geometry.fth
CODE UPDATE_AWAKE
  .fast UPDATE-AWAKE r3-items-objects.fth rts
END-CODE
EDGE 2 + CONSTANT STEP_FACE
CODE THING_RECORD \ A = record index, THPTR = record address.
  ldy #0
  sty THPTR+1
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
  rts
END-CODE
CODE WAKE_THINGS \ stationary: forty records; while moving, also check entering strips.
  .fast RECORD-WAKE r3-items-objects.fth rts
END-CODE
CODE STEP_WALKER
  .fast WALKER-STEP r3-items-objects.fth rts
END-CODE
CODE STEP_ITEM
  .fast FIXTURE-FALL r3-items-objects.fth rts
END-CODE

\ The tile overlay owns exactly one cell while OFL bit 2 is set.
\ All four metadata arrays are per slot; LOOK edits keep KIND unchanged.
CODE REST_INVALIDATE_CACHE \ X slot, no changes to the map epoch.
  txa
  and #7
  tay
  lda masks,y
  sta TEMP
  txa
  lsr a
  lsr a
  lsr a
  tay
  lda ITEM_CACHE_VALID,y
  and TEMP
  sta ITEM_CACHE_VALID,y
  rts
masks: .byte 254 253 251 247 239 223 191 127
END-CODE
CODE REST_OCCUPIED \ Carry set if a slot already owns CELLX/CELLY.
  ldy #0
loop: lda OFL,y
  and #4
  beq next
  lda REST_COL,y
  and #$3F
  cmp CELLX
  bne next
  lda REST_ROW,y
  and #$3F
  cmp CELLY
  beq found            \ equal leaves the carry set
next: iny
  cpy #64
  bcc loop
  clc
found: rts
END-CODE
CODE REST_LOOK_UP \ Carry set and PTR at LOOK for an empty cell.
  lda CELLX
  ldy CELLY
  jsr CELL_PTR
  bcc done
  ldy #0
  lda (PTR),y
  bne solid
  jsr LOOK_PTR
  sec
done: rts
solid: clc
  rts
END-CODE
CODE REST_OVERLAY_RESULT
  lda TEMP
  lsr a
  rts
END-CODE
CODE REST_PLACE_LOOK \ X slot, CELLX/CELLY, NEWLOOK. Carry set on success.
  .fast PLACE-OVERLAY r3-items-objects.fth jmp REST_OVERLAY_RESULT
END-CODE
CODE REST_REMOVE_SLOT \ X slot. Carry set if restored or no overlay remains.
  .fast REMOVE-OVERLAY r3-items-objects.fth jmp REST_OVERLAY_RESULT
END-CODE
CODE REST-LOOK ( type -- look )
  jsr SELECT_DATA
  ldy 0,x
  lda $D700,y
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE REST-PLACE-LOOK ( slot col row look -- ok )
  lda 1,x
  ora 3,x
  ora 5,x
  ora 7,x
  bne bad
  lda 6,x
  cmp #64
  bcs bad
  stx XS
  lda 0,x
  sta NEWLOOK
  lda 2,x
  sta CELLY
  lda 4,x
  sta CELLX
  lda 6,x
  tax
  jsr REST_PLACE_LOOK
  lda #0
  sbc #0
  eor #$FF
  ldx XS
  jmp result
bad: lda #0
result: inx
  inx
  inx
  inx
  inx
  inx
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE REST-PLACE-AT ( slot col row -- ok )
  lda 1,x
  ora 3,x
  ora 5,x
  bne bad
  lda 4,x
  cmp #64
  bcs bad
  stx XS
  lda 0,x
  sta CELLY
  lda 2,x
  sta CELLX
  lda 4,x
  tax
  jsr SELECT_DATA
  ldy OTYPE,x
  lda $D700,y
  sta NEWLOOK
  jsr REST_PLACE_LOOK
  lda #0
  sbc #0
  eor #$FF
  ldx XS
  jmp result
bad: lda #0
result: inx
  inx
  inx
  inx
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE REST-PLACE ( slot -- ok ) \ use the cell containing the object's origin.
  lda 1,x
  bne bad
  lda 0,x
  cmp #64
  bcs bad
  stx XS
  tax
  jsr SELECT_DATA
  ldy OTYPE,x
  lda $D700,y
  sta NEWLOOK
  lda OXL,x
  ldy OXH,x
  jsr PIXEL_CELL
  sta CELLX
  lda OYL,x
  ldy OYH,x
  jsr PIXEL_CELL
  sta CELLY
  jsr REST_PLACE_LOOK
  lda #0
  sbc #0
  eor #$FF
  ldx XS
  jmp result
bad: lda #0
result: sta 0,x
  sta 1,x
  rts
END-CODE
CODE REST-REMOVE ( slot -- ok )
  lda 1,x
  bne bad
  lda 0,x
  cmp #64
  bcs bad
  stx XS
  tax
  jsr REST_REMOVE_SLOT
  lda #0
  sbc #0
  eor #$FF
  ldx XS
  jmp result
bad: lda #0
result: sta 0,x
  sta 1,x
  rts
END-CODE
LIST: OBJECT-TRY-FREE ( slot -- ok )
  DUP REST-REMOVE IF OBJECT-AT 0 SWAP C! -1 ELSE DROP 0 THEN ;
: OBJECT-FREE ( slot -- ) OBJECT-TRY-FREE DROP ;

CODE WAKE_REST \ current dirty coordinates are still queued; invalidate affected support.
  lda QCOUNT
  ora REST_PENDING
  beq done
  lda #0
  sta REST_PENDING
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
  lda OSTATUS,x
  and #4
  bne wake
  lda QCOUNT
  beq next
  lda OFL,x
  and #4
  beq ordinary
  lda REST_ROW,x
  bpl ordinary
  and #$3F
  sta WROW
  lda REST_ROW,x
  and #$40
  beq packed_col
  inc WROW
packed_col: lda REST_COL,x
  and #$3F
  sta WCOL
  lda REST_COL,x
  and #$40
  beq packed_span
  dec WCOL
packed_span: lda WCOL
  sta RESTX
  lda REST_COL,x
  bpl support
  inc RESTX
  jmp support
ordinary: lda OYL,x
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
support: lda QCOUNT
  sta ILEFT
  ldy QHEAD
cell: lda QUEUE,y
  bpl skip
  and #$7F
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
wake: jsr REST_REMOVE_SLOT
  bcc pending
  lda OSTATUS,x
  and #$FA
  sta OSTATUS,x
  jmp next
pending: lda OSTATUS,x
  ora #4
  sta OSTATUS,x
  lda #1
  sta REST_PENDING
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
LIST: WAKE-OBJECT? ( slot -- ok )
  DUP REST-REMOVE IF
    OSTATUS + DUP C@ FA AND SWAP C! -1
  ELSE DROP 0 THEN ;
: WAKE-OBJECT ( slot -- ) WAKE-OBJECT? DROP ;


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


\ Overload hysteresis: a late picture activates thirty-two steps of far-creature
\ alternating service. Near means within 128 pixels on both axes.
CODE THROTTLE_BOUNDS
  stx XS
  ldx #0
axis: lda FOCUSX,x
  sec
  sbc #128
  sta FOCUSMINX,x
  lda FOCUSX+1,x
  sbc #0
  bcs low
  lda #0
  sta FOCUSMINX,x
low: sta FOCUSMINX+1,x
  lda FOCUSX,x
  clc
  adc #129
  sta FOCUSMAXX,x
  lda FOCUSX+1,x
  adc #0
  sta FOCUSMAXX+1,x
  inx
  inx
  cpx #4
  bcc axis
  ldx XS
  rts
END-CODE
CODE THROTTLE-STEP
  lda THROTTLE_ENABLED
  bne enabled
  sta THROTTLE
  rts
enabled: lda LATE
  cmp THROTTLE_LAST
  beq quiet
  sta THROTTLE_LAST
  lda #32
  sta THROTTLE
  bne bounds
quiet: lda THROTTLE
  beq done
  dec THROTTLE
  beq done
bounds: jsr THROTTLE_BOUNDS
done: rts
END-CODE
CODE CREATURE_RATE \ X slot, A=0 skip, 1 full, 2 double movement
  lda THROTTLE
  beq near
  lda OXL,x
  cmp FOCUSMINX
  lda OXH,x
  sbc FOCUSMINX+1
  bcc far
  lda OXL,x
  cmp FOCUSMAXX
  lda OXH,x
  sbc FOCUSMAXX+1
  bcs far
  lda OYL,x
  cmp FOCUSMINY
  lda OYH,x
  sbc FOCUSMINY+1
  bcc far
  lda OYL,x
  cmp FOCUSMAXY
  lda OYH,x
  sbc FOCUSMAXY+1
  bcs far
near: lda #1
  rts
far: txa
  eor STEPS
  and #1
  eor #1
  asl a
  rts
END-CODE
CODE CREATURE-RATE ( slot -- rate )
  lda 1,x
  bne bad
  lda 0,x
  cmp #64
  bcs bad
  stx XS
  tax
  jsr CREATURE_RATE
  ldx XS
  jmp result
bad: lda #0
result: sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE

DUMMY CONSTANT STEP_RATE
CODE STEP_OBJECTS
  .fast FIXTURE-MOTION r3-items-objects.fth rts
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
  jsr SELECT_DATA
  jsr STEP_OBJECTS
  ldx XS
  rts
END-CODE
DECIMAL
