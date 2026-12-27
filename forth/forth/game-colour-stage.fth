\ Queue the origin of a coloured frame only after its body was drawn.
\ Ordinary sprites can overwrite this queue at the unused end of OAM.
\ DRAW_FRAME passes the frame in Y and pushes its body entry above the return address.
  tya
  pha
  lda MAPPER_BANK
  pha
  lda OAMNEXT
  pha
  lda FACING
  pha
  lda SPRX
  pha
  lda SPRX+1
  pha
  lda SPRY
  pha
  lda SPRY+1
  pha
  tsx
  lda $109,x
  sta FRAMEPTR
  lda $10A,x
  sta FRAMEPTR+1
  jsr frame
  bcs release
  tsx
  lda OAMNEXT
  cmp $106,x
  beq noRoom
  lda COLOUR_SCRATCH+32
  sec
  sbc #8
  cmp OAMNEXT
  bcc noRoom
  tay
  sty COLOUR_SCRATCH+32
  lda $106,x
  sta OAM,y
  lda $108,x
  sta OAM+1,y
  lda $107,x
  sta OAM+2,y
  lda $105,x
  sta OAM+3,y
  lda $104,x
  sta OAM+4,y
  lda $103,x
  sta OAM+5,y
  lda $102,x
  sta OAM+6,y
  lda $101,x
  sta OAM+7,y
noRoom:
  clc
release:
  lda #0
  rol a
  sta TEMP
  tsx
  txa
  clc
  adc #10
  tax
  txs
  lsr TEMP
  rts
frame:
  jmp (FRAMEPTR)
