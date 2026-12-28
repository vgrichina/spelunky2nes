\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Class 3 carving masks follow every ordinary sprite and actor fix-up.
\ NMI may take any completed prefix of the list. Write each Y last.
  lda L_ENABLED
  ora PAUSED
  ora WISH             \ leave the sprite row as it was before a fade or another page
  bne ordinary
  lda OAMNEXT
  beq ordinary
  cmp #129
  bcs ordinary
  lda OAMREADY
  beq ordinary
  ldy #3
room: lda XOC_PATH,y
  cmp #6
  beq found
  dey
  bpl room
ordinary: jmp WAIT_SPARE_ADDR
found:
  lda #32              \ 288 is the source top of the carving
  sec
  sbc BASEY
  sta SPRY
  lda #1
  sbc BASEY+1
  bne ordinary
  lda SPRY
  cmp #23
  bcc ordinary
  cmp #135
  bcs ordinary
  lda left,y
  sec
  sbc CAMX
  sta SPRX
  lda leftHi,y
  sbc CAMX+1
  sta SPRX+1
  bmi clipped
  bne ordinary
  lda SPRX
  cmp #249
  bcs ordinary
  bcc prepare
clipped: cmp #$FF
  bne ordinary
  lda SPRX
  cmp #177
  bcc ordinary
prepare:
  lda col,y
  clc
  adc #<XOC_LOOK_TOP
  sta PTR
  lda #>XOC_LOOK_TOP
  adc #0
  sta PTR+1
  stx XSAVE
  lda OAMNEXT
  sta COLOUR_SCRATCH+23  \ first unused OAM entry
  sta COLOUR_SCRATCH+24  \ end of the list including masks
  lda #$FF
  sta COLOUR_SCRATCH+25  \ window to restore
  lda #0
  sta SPARE
  sta COLOUR_SCRATCH+22  \ cycles of this work not yet counted in SPARE, in tens
  sta COLOUR_SCRATCH+29  \ any foreground sprite using the eye row
  lda #2                 \ slot 1 belongs to the HUD
  sta FACING
  lda #$FC
  sta COLOUR_SCRATCH+21
  \ Keep the Y of each foreground sprite near the carving in the tile bytes of
  \ hidden entries 48-63. The masks end before those.
  ldy #0
count:
  lda READY
  beq early
  lda OAM,y
  cmp #239
  bcs counted
  sec
  sbc SPRY
  clc
  adc #15
  cmp #XOC_REACH
  bcs away
  ldx COLOUR_SCRATCH+21
  cpx #$C0
  bcc early              \ too crowded for any of this
  lda OAM,y
  sta OAM+1,x
  dex
  dex
  dex
  dex
  stx COLOUR_SCRATCH+21
away: lda OAM+2,y
  and #3
  cmp #XOC_EYE_PALETTE
  bne slot_used
  inc COLOUR_SCRATCH+29
slot_used: lda OAM+1,y
  and #1
  asl a
  asl a
  sta TEMP
  lda OAM+1,y
  .rep 6
  lsr a
  .end
  ora TEMP
  tax
  lda slots,x
  ora FACING
  sta FACING
counted:
  iny
  iny
  iny
  iny
  cpy COLOUR_SCRATCH+23
  bcc count
  tya
  jsr credit
  tya
  jsr credit
  lda #$1A             \ $FC + 30, low byte. An offer: 300 cycles, and 40 for each pair in the list
  sec
  sbc COLOUR_SCRATCH+21
  sta COLOUR_SCRATCH+20
  ldy #7
slot:
  lda slots,y
  bit FACING
  beq free
  dey
  bpl slot
early: jmp done
free:
  sty COLOUR_SCRATCH+26
  lda tiles,y
  sta COLOUR_SCRATCH+27
  lda COLOUR_SCRATCH+29
  beq start
  lda #XOC_EYES         \ the first pairs use the borrowed row
start: sta COLOUR_SCRATCH+28
offer:
  lda READY
  beq early
  lda COLOUR_SCRATCH+20
  jsr credit
  ldy COLOUR_SCRATCH+28
  ldx XOC_CELL,y
  lda XOC_FIRST
  clc
  adc XOC_LOOK,y
  sta TEMP
  txa
  tay
  lda (PTR),y
  cmp TEMP
  bne skip
  ldy COLOUR_SCRATCH+28
  lda XOC_X,y
  clc
  adc SPRX
  sta COLOUR_SCRATCH+30
  lda SPRX+1
  adc #0
  bne skip
  lda COLOUR_SCRATCH+30
  cmp #8
  bcc skip
  cmp #249
  bcs skip
  lda XOC_Y,y
  clc
  adc SPRY
  sta COLOUR_SCRATCH+31
  \ Quick bound: all foreground pairs that touch this span, and the most masks
  \ that share one of its lines. The compiler has counted those.
  ldy #0
  ldx COLOUR_SCRATCH+21
near:
  inx
  inx
  inx
  inx
  beq bound
  lda OAM+1,x
  sec
  sbc COLOUR_SCRATCH+31
  clc
  adc #15
  cmp #31
  bcs near
  iny
  bne near
skip: jmp next
bound:
  tya
  ldy COLOUR_SCRATCH+28
  clc
  adc XOC_SPAN,y
  cmp #9
  bcc admit
  \ Close to eight: count the sixteen lines themselves.
  lda #90
  jsr credit
  lda #0
  ldx #15
wipe: sta COLOUR_SCRATCH,x
  dex
  bpl wipe
  ldy COLOUR_SCRATCH+21
  bne nextNear
fore: lda OAM+1,y
  jsr edges
nextNear:
  iny
  iny
  iny
  iny
  beq foreDone
  lda READY
  bne fore
  beq skip
foreDone:
  ldy COLOUR_SCRATCH+23
  bne masks
own: lda OAM,y
  jsr edges
  iny
  iny
  iny
  iny
masks: lda READY
  beq skip
  cpy COLOUR_SCRATCH+24
  bcc own
  ldx #0
  txa
line: clc
  adc COLOUR_SCRATCH,x
  cmp #8
  bcs skip
  inx
  cpx #16
  bcc line
admit:
  lda READY
  beq skip
  ldx COLOUR_SCRATCH+24
  ldy COLOUR_SCRATCH+28
  lda XOC_TILE,y
  ora COLOUR_SCRATCH+27
  sta OAM+1,x
  lda XOC_PAL,y
  sta OAM+2,x
  lda COLOUR_SCRATCH+30
  sta OAM+3,x
  lda COLOUR_SCRATCH+25
  bpl selected
  ldy COLOUR_SCRATCH+26
  lda SPRITE_CHR_NEXT,y
  sta COLOUR_SCRATCH+32
  sty COLOUR_SCRATCH+25
  lda #XOC_CHR
  sta SPRITE_CHR_NEXT,y
selected:
  ldy COLOUR_SCRATCH+28
  lda XOC_PAL,y
  cmp #XOC_EYE_PALETTE
  bne show
  lda XOC_INK
  and #1
  bne show
  inc XOC_INK          \ publish the ink before this piece's Y
show:
  lda COLOUR_SCRATCH+31
  sta OAM,x
  txa
  clc
  adc #4
  sta COLOUR_SCRATCH+24
next:
  inc COLOUR_SCRATCH+28
  lda COLOUR_SCRATCH+28
  cmp #XOC_COUNT
  bcc offer
done:
  lda READY
  beq out
  ldy #150
rest:
  lda READY
  beq out
  dey
  bne rest
  inc SPARE
  bne done
out:
  lda XOC_INK
  and #$80
  sta XOC_INK          \ discard a request started just as the NMI took OAM
  ldy COLOUR_SCRATCH+25
  bmi restoreX
  lda COLOUR_SCRATCH+32
  sta SPRITE_CHR_NEXT,y
restoreX:              \ the next list hides all entries behind it before it is sent
  ldx XSAVE
  rts
credit: \ A = tens of cycles
  clc
  adc COLOUR_SCRATCH+22
  bcs piece
  cmp #150
  bcc part
piece: sbc #150
  inc SPARE
part: sta COLOUR_SCRATCH+22
  rts
edges: \ A = the Y of a pair: +1 where it enters this span, -1 below its end
  sec
  sbc COLOUR_SCRATCH+31
  clc
  adc #15
  cmp #31
  bcs apart
  sbc #14              \ carry is clear: 15 less
  tax
  beq top
  bpl enter
  and #15
  tax
  dec COLOUR_SCRATCH,x
top: inc COLOUR_SCRATCH
apart: rts
enter: inc COLOUR_SCRATCH,x
  rts
left: .byte 48 208 112 16
leftHi: .byte 0 0 1 2
col: .byte 0 10 20 30
slots: .byte 1 2 4 8 16 32 64 128
tiles: .byte 0 $40 $80 $C0 1 $41 $81 $C1
