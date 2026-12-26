\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Last sprites of level 16. The fixed art shares CHR with the ordinary
\ picture; if that picture borrowed its window or filled OAM, it has priority.
HEX
30 CONSTANT OFX_CX
32 CONSTANT OFX_CY
34 CONSTANT OFX_PATH
36 CONSTANT OFX_POS
37 CONSTANT OFX_FLIP
38 CONSTANT OFX_COUNT
39 CONSTANT OFX_LEFT
3A CONSTANT OFX_TOP
3B CONSTANT OFX_CURSOR

CODE OFX_PUT \ A = particle frame; SPRX and SPRY are its relative center
  tay
  ldx OFX_INDEX,y
  lda OFX_FRAMES,x
  bit WINDOW_LENT
  bne done
  inx
  lda OFX_FRAMES,x
  sta OFX_COUNT
  inx
piece: ldy #0
  lda OFX_FRAMES,x
  bpl down
  dey
down: clc
  adc SPRY
  sta OFX_TOP
  tya
  adc SPRY+1
  bne next
  lda OFX_TOP
  cmp #23
  bcc next
  cmp #215
  bcs next
  ldy #0
  lda OFX_FRAMES+3,x
  bpl right
  dey
right: clc
  adc SPRX
  sta OFX_LEFT
  tya
  adc SPRX+1
  bne next
  ldy OAMNEXT
  lda OFX_TOP
  sta OAM,y
  lda OFX_FRAMES+1,x
  sta OAM+1,y
  lda OFX_FRAMES+2,x
  sta OAM+2,y
  lda OFX_LEFT
  sta OAM+3,y
  tya
  clc
  adc #4
  sta OAMNEXT
  beq full
next: txa
  clc
  adc #4
  tax
  dec OFX_COUNT
  bne piece
done: clc
  rts
full: sec
  rts
END-CODE

CODE OFX_BATCH \ a table of signed offsets and frames, ending in $80
  ldy #0
more: lda (OFX_PATH),y
  cmp #$80
  beq done
  ldx OFX_FLIP
  beq signed
  eor #$FF
  clc
  adc #1
signed: ldx #0
  cmp #0
  bpl x1
  dex
x1: clc
  adc OFX_CX
  sta SPRX
  txa
  adc OFX_CX+1
  sta SPRX+1
  iny
  ldx #0
  lda (OFX_PATH),y
  bpl y1
  dex
y1: clc
  adc OFX_CY
  sta SPRY
  txa
  adc OFX_CY+1
  sta SPRY+1
  iny
  lda (OFX_PATH),y
  iny
  sty OFX_POS
  jsr OFX_PUT
  bcs full
  ldy OFX_POS
  bne more
done: clc
full: rts
END-CODE

CODE OFX_STONES
  lda OLPIC
  beq done
  clc
  adc #1
  cmp OLNEXT
  bne done
  lda #49
  sec
  sbc OLWAIT
  cmp #32
  bcs done
  tay
  clc
  lda OLX
  adc #32
  sta OFX_CX
  lda OLX+1
  adc #0
  sta OFX_CX+1
  sec
  lda OFX_CX
  sbc CAMX
  sta OFX_CX
  lda OFX_CX+1
  sbc CAMX+1
  sta OFX_CX+1
  sec
  lda OLY
  sbc BASEY
  sta OFX_CY
  lda OLY+1
  sbc BASEY+1
  sta OFX_CY+1
  lda #0
  sta OFX_FLIP
  lda OLPIC
  cmp #3
  beq lower
  cmp #2
  bne upper
  inc OFX_FLIP
upper: lda OFX_UPPER_LO,y
  sta OFX_PATH
  lda OFX_UPPER_HI,y
  bne batch
lower: lda OFX_LOWER_LO,y
  sta OFX_PATH
  lda OFX_LOWER_HI,y
batch: sta OFX_PATH+1
  jmp OFX_BATCH
done: clc
  rts
END-CODE

CODE OFX_FLASH
  lda OLFX_FLASH
  beq done
  lda #15
  sec
  sbc OLFX_FLASH
  tay
  sec
  lda OLFX_FLASH_X
  sbc CAMX
  sta OFX_CX
  lda OLFX_FLASH_X+1
  sbc CAMX+1
  sta OFX_CX+1
  sec
  lda OLFX_FLASH_Y
  sbc BASEY
  sta OFX_CY
  lda OLFX_FLASH_Y+1
  sbc BASEY+1
  sta OFX_CY+1
  lda #0
  sta OFX_FLIP
  lda OFX_FLASH_LO,y
  sta OFX_PATH
  lda OFX_FLASH_HI,y
  sta OFX_PATH+1
  jmp OFX_BATCH
done: clc
  rts
END-CODE

CODE OFX_TRAILS
  lda OLFX_COUNT
  beq done
  ldy #11
loop: lda OLFX_TTL,y
  beq next
  sty OFX_CURSOR
  sec
  lda OLFX_XL,y
  sbc CAMX
  sta SPRX
  lda OLFX_XH,y
  sbc CAMX+1
  sta SPRX+1
  sec
  lda OLFX_YL,y
  sbc BASEY
  sta SPRY
  lda OLFX_YH,y
  sbc BASEY+1
  sta SPRY+1
  lda #30
  sec
  sbc OLFX_TTL,y
  jsr OFX_PUT
  bcs full
  ldy OFX_CURSOR
next: dey
  bpl loop
done: clc
full: rts
END-CODE

CODE OLMEC_EFFECTS
  lda MAPPER_BANK
  pha
  lda #2               \ the actor's RAM at C000 while we write OAM
  jsr RAM_ALIAS
  jsr OFX_STONES
  bcs finish
  jsr OFX_FLASH
  bcs finish
  jsr OFX_TRAILS
finish: pla
  jmp RAM_ALIAS
END-CODE
DECIMAL
