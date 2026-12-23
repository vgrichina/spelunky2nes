\ MMC5 front-end screen loader. Bank 80 at C000. Screen records in banks 81..86.
\ During a screen the game is halted, IRQ and NMI are disabled, PRG-RAM bank 0.
\ Use the game's existing PTR/DEST scratch cells and the beginning of its map.
HEX
6000 CONSTANT FR_SCREEN
6001 CONSTANT FR_BASE
6002 CONSTANT FR_WIDTH
6003 CONSTANT FR_ADDR
6005 CONSTANT FR_ATTR
6006 CONSTANT FR_VALUE       \ unsigned 32-bit input, little endian
600A CONSTANT FR_QUOT        \ private decimal division workspace
600E CONSTANT FR_TEXT        \ 12 ASCII cells, left aligned and space padded
601A CONSTANT FR_PAD
601B CONSTANT FR_EDGE
601C CONSTANT FR_REMAINDER
601D CONSTANT FR_COUNT
601E CONSTANT FR_MODE
601F CONSTANT FR_EVENT
A7 CONSTANT FR_PTR           \ existing engine PTR
AD CONSTANT FR_DEST          \ existing engine DEST
HIDE
CODE FR_WAIT
loop: bit $2002
  bpl loop
  rts
END-CODE
CODE FR_SCROLL
  bit $2002
  lda #0
  sta $2006
  sta $2006
  sta $2005
  sta $2005
  rts
END-CODE
CODE FR_MAP_PACK \ FR_SCREEN -> screen data at A000 or B000; PTR = start
  lda FR_SCREEN
  lsr a
  clc
  adc #$D1
  sta $5115
  lda FR_SCREEN
  and #1
  asl a
  asl a
  asl a
  asl a
  ora #$A0
  sta FR_BASE
  sta FR_PTR+1
  lda #0
  sta FR_PTR
  rts
END-CODE
CODE FR_UNMAP_PACK
  lda #$81
  sta $5115
  rts
END-CODE
CODE FR_LOAD \ A = screen number; carry set on success. X/Y scratch.
  cmp #FR_SCREEN_COUNT
  bcc valid
  clc
  rts
valid: sta FR_SCREEN
  sei
  lda #0
  sta $2000
  sta $5204
  jsr FR_WAIT
  lda #0
  sta $2001
  sta $5105
  lda #2
  sta $5104
  jsr FR_MAP_PACK
  lda #$20
  sta $2006
  lda #0
  sta $2006
  ldx #4
  ldy #0
name: lda (FR_PTR),y
  sta $2007
  iny
  bne name
  inc FR_PTR+1
  dex
  bne name
  lda #$5C
  sta FR_DEST+1
  lda #0
  sta FR_DEST
  ldx #4
attrs: lda (FR_PTR),y
  sta (FR_DEST),y
  iny
  bne attrs
  inc FR_PTR+1
  inc FR_DEST+1
  dex
  bne attrs
  lda #$3F
  sta $2006
  lda #0
  sta $2006
palette: lda (FR_PTR),y
  sta $2007
  iny
  cpy #32
  bne palette
  lda (FR_PTR),y
  sta $5130
  lda #1
  sta $5101
  sta $5104
  lda #0
  sta $5127
  sta $512B
  jsr FR_UNMAP_PACK
  jsr FR_WAIT
  jsr FR_SCROLL
  lda #$0A
  sta $2001
  sec
  rts
END-CODE
CODE FR_FIELD \ A = field index; retrieve metadata; carry set if valid
  pha
  jsr FR_MAP_PACK
  lda FR_BASE
  clc
  adc #8
  sta FR_PTR+1
  ldy #$21
  lda (FR_PTR),y
  sta FR_COUNT
  pla
  cmp FR_COUNT
  bcs absent
  asl a
  asl a
  clc
  adc #$22
  tay
  lda (FR_PTR),y
  sta FR_ADDR
  iny
  lda (FR_PTR),y
  sta FR_ADDR+1
  iny
  lda (FR_PTR),y
  sta FR_WIDTH
  iny
  lda (FR_PTR),y
  sta FR_ATTR
  jsr FR_UNMAP_PACK
  sec
  rts
absent: jsr FR_UNMAP_PACK
  clc
  rts
END-CODE
CODE FR_PUT_TEXT \ metadata loaded. Bounded vblank copy of nametable and ExRAM.
  jsr FR_WAIT
  lda #2
  sta $5104
  lda FR_ADDR+1
  sta $2006
  clc
  adc #$3C
  sta FR_DEST+1
  lda FR_ADDR
  sta $2006
  sta FR_DEST
  ldy #0
loop: lda FR_TEXT,y
  cmp #32
  bcc space
  cmp #96
  bcc store
space: lda #32
store: sta $2007
  lda FR_ATTR
  sta (FR_DEST),y
  iny
  cpy FR_WIDTH
  bcc loop
  lda #1
  sta $5104
  jsr FR_SCROLL
  sec
  rts
END-CODE
CODE FR_TEXT_FIELD \ A = index, FR_TEXT contains space-padded ASCII
  jsr FR_FIELD
  bcc done
  jsr FR_PUT_TEXT
done: rts
END-CODE
CODE FR_FORMAT \ FR_VALUE and FR_WIDTH -> right-aligned decimal ASCII
  ldx #3
copy: lda FR_VALUE,x
  sta FR_QUOT,x
  dex
  bpl copy
  ldy FR_WIDTH
  dey
digit: lda #0
  sta FR_REMAINDER
  ldx #32
bitloop: asl FR_QUOT
  rol FR_QUOT+1
  rol FR_QUOT+2
  rol FR_QUOT+3
  rol FR_REMAINDER
  lda FR_REMAINDER
  cmp #10
  bcc nextbit
  sbc #10
  sta FR_REMAINDER
  inc FR_QUOT
nextbit: dex
  bne bitloop
  lda FR_REMAINDER
  clc
  adc #'0'
  sta FR_TEXT,y
  dey
  lda FR_QUOT
  ora FR_QUOT+1
  ora FR_QUOT+2
  ora FR_QUOT+3
  beq spaces
  cpy #255
  bne digit
  ldy FR_WIDTH
  dey
  lda #'#'
  bne fill
spaces: lda #32
fill: cpy #255
  beq done
  sta FR_TEXT,y
  dey
  bne fill
  sta FR_TEXT,y
done: rts
END-CODE
CODE FR_NUMBER_FIELD \ A = index, unsigned value at FR_VALUE
  jsr FR_FIELD
  bcc done
  jsr FR_FORMAT
  jsr FR_PUT_TEXT
done: rts
END-CODE
CODE FR_SAMPLE_PAD \ same bit ordering as game PAD, double-read stable
  jsr read
  pha
  jsr read
  sta FR_COUNT
  pla
  cmp FR_COUNT
  bne unstable
  eor FR_PAD
  and FR_COUNT
  sta FR_EDGE
  lda FR_COUNT
  sta FR_PAD
  rts
unstable: lda #0
  sta FR_EDGE
  rts
read: lda #1
  sta $4016
  lsr a
  sta $4016
  sta FR_REMAINDER
  .rep 8
  lda $4016
  lsr a
  rol FR_REMAINDER
  .end
  lda FR_REMAINDER
  rts
END-CODE
CODE FR_VIEW_TICK \ test/browser-independent pack cycling on A or left/right
  jsr FR_WAIT
  jsr FR_SAMPLE_PAD
  lda FR_EDGE
  and #$81
  bne next
  lda FR_EDGE
  and #2
  beq idle
  lda FR_SCREEN
  bne previous
  lda #FR_SCREEN_COUNT
previous: sec
  sbc #1
  jmp FR_LOAD
next: lda FR_SCREEN
  clc
  adc #1
  cmp #FR_SCREEN_COUNT
  bcc load
  lda #0
load: jmp FR_LOAD
idle: rts
END-CODE
SHOW
DECIMAL
