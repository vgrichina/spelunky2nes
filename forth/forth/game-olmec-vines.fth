\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Creature eye fix-ups first, then waking vines or the optional awake gold.
\ The normal sprite list and all its CHR assignments have priority.
\ Run while the committed picture waits for NMI. NMI can take any
\ completed prefix: keep the Y byte hidden until the other bytes are set.
HEX
E3 CONSTANT VINE_SLOT  \ drawer's WINDOW_FROM, after the last normal sprite
DC CONSTANT VINE_TILE  \ drawer's WINDOW_FRAME
E4 CONSTANT VINE_AT    \ drawer's OFFSET
EA CONSTANT VINE_END_Y \ drawer's FRAMEPTR
EB CONSTANT VINE_X

CODE VINE_SLOT_BIT
  .byte 1 2 4 8 16 32 64 128
END-CODE
CODE VINE_SLOT_TILE
  .byte $00 $40 $80 $C0 $01 $41 $81 $C1
END-CODE

CODE OLMEC_VINES
  lda READY
  beq off
  lda BG_STATE
  bne body
  lda BG_FORCE
  bne off
  lda BG_SAME          \ an unchanged head needs no background transfer
  beq off
body: lda OAMNEXT
  beq off
  cmp #97             \ cap the work when more than 24 ordinary pieces are offered
  bcs off
  lda #2              \ the HUD keeps slot 1
  sta VINE_SLOT
  lda $7212
  sec
  sbc BASEY
  sta SPRY
  lda $7213
  sbc BASEY+1
  bne off
  lda $7210
  and #$FE            \ the head's horizontal phase is always even
  sec
  sbc CAMX
  sta SPRX
  lda $7211
  sbc CAMX+1
  sta SPRX+1
  txa
  pha
  ldx #63
clear: lda READY
  beq done
  lda #0
  sta 0,x         \ finished visible-object list, reused as the head's 64 line counts
  dex
  bpl clear
  ldy #0
count: lda READY
  beq done
  \ Use the actual OAM assignments, including drawings that bypass the
  \ window allocator. Never replace a bank used by a whole figure.
  lda OAM+1,y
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
  lda VINE_SLOT_BIT,x
  ora VINE_SLOT
  sta VINE_SLOT
  lda OAM,y
  sec
  sbc SPRY
  bcc above
  cmp #64
  bcs counted
  tax
  inc 0,x
  adc #16
  cmp #64
  bcc below
  bcs counted
above: cmp #241
  bcc counted
  inc 0
  adc #15             \ CMP set carry; the end is offset plus 16
below: tax
  dec 0,x
counted: iny
  iny
  iny
  iny
  cpy OAMNEXT
  bcc count
  ldy #7
free: lda VINE_SLOT_BIT,y
  bit VINE_SLOT
  beq window
  dey
  bpl free
  bmi done
window: sty VINE_SLOT
  lda VINE_SLOT_TILE,y
  sta VINE_TILE
  lda #0
  tax
prefix: sta TEMP
  lda READY
  beq done
  lda TEMP
  clc
  adc 0,x
  sta 0,x
  inx
  cpx #64
  bcc prefix
  ldy $7214
  cpy #3
  bne vines
  lda H_TIME
  and #1
  clc
  adc #3
  tay
  lda VINE_POSES,y
  sta VINE_AT
  lda BG_SAME
  ora BG_FORCE
  bne eyes
  lda LATE
  sec
  sbc COLOUR_SCRATCH+35
  cmp #2              \ one frame can be spent on the moving body
  bcs eyes
  lda SPARE
  cmp #4
  bcs finish_list
eyes: lda VINE_AT
  clc
  adc #8
  bne limit
vines: lda VINE_POSES,y
  sta VINE_AT
finish_list: lda VINE_POSES+1,y
limit: sta PIECES
try: lda READY
  beq done
  ldy VINE_AT
  lda VINE_PIECES,y
  clc
  adc SPRX
  sta VINE_X
  lda SPRX+1
  adc #0
  bne next
  lda VINE_X
  cmp #8
  bcc next
  cmp #249
  bcs next
  lda VINE_PIECES+1,y
  tax
  clc
  adc SPRY
  bcs next
  cmp #23
  bcc next
  cmp #215
  bcs next
  sta TEMP
  txa
  clc
  adc #16
  sta VINE_END_Y
room: lda READY
  beq done
  lda 0,x
  cmp #8
  bcs next
  inx
  cpx VINE_END_Y
  bcc room
  ldx VINE_PIECES+1,y
take: lda READY
  beq done
  inc 0,x
  inx
  cpx VINE_END_Y
  bcc take
  lda READY
  beq done
  lda VINE_PIECES+2,y
  ora VINE_TILE
  ldx OAMNEXT
  sta OAM+1,x
  lda VINE_PIECES+3,y
  sta OAM+2,x
  lda VINE_X
  sta OAM+3,x
  ldy VINE_SLOT
  lda VINE_RESTORE_SLOT
  bpl selected
  lda SPRITE_CHR_NEXT,y
  sta VINE_RESTORE_BANK
  sty VINE_RESTORE_SLOT
  lda #VINE_BANK
  sta SPRITE_CHR_NEXT,y
selected: lda TEMP
  sta OAM,x
  txa
  clc
  adc #4
  sta OAMNEXT
  beq done
next: lda VINE_AT
  clc
  adc #4
  sta VINE_AT
  cmp PIECES
  bcc try
done: pla
  tax
off: rts
END-CODE
DECIMAL
