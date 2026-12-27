\ Fixed ice sprite calls. Bank 55 at A000 leaves the active sprite frame page in place.
HEX
CODE KING_DRAW_SLOT \ A = frame, Y = type, X = object slot
  cpy #IT_YETI
  beq ice
  cpy #T_YETI_KING
  bne plain
ice: bit GEN_FLAGS
  bvc plain
  cpx HELD
  bne free
  bit HELD+1
  bpl plain
free: pha
  cpy #T_YETI_KING
  lda #0
  ror a
yeti: sta KING_MASK
  ldy KING_GROUPS_USED
  cpy #8
  bcs skip
  lda OAMNEXT
  lsr a
  lsr a
  ora KING_MASK
  sta KING_GROUPS,y
  pla
  jsr $FFF4
  bcs done
  ldy KING_GROUPS_USED
  lda KING_GROUPS,y
  bmi wide
  lda #8
  bne check
wide: lda #32
check: sta KING_MASK
  lda KING_GROUPS,y
  asl a
  asl a
  adc KING_MASK
  cmp OAMNEXT
  bne incomplete
  inc KING_GROUPS_USED
incomplete: clc
done: rts
skip: pla
plain: jmp $FFF1         \ same frame bank's PUT_SLOT, linked after the frame code
END-CODE
CODE KING_ICE_BLOCK \ fast full, fixed-window ice cubes
  pha
  ldy AREA_NUMBER
  cpy #2
  bne slow
  lda SPRX+1
  ora SPRY+1
  bne slow
  lda SPRX
  cmp #248
  bcs slow
  lda SPRY
  cmp #23
  bcc slow
  cmp #215
  bcs slow
  ldx OAMNEXT
  cpx #BLOCK_LIMIT
  bcs slow
  lda #BLOCK_MASK
  bit WINDOW_LENT
  bne rejected
  ora WINDOW_USED
  sta WINDOW_USED
  lda SPRY
BLOCK_TOP
  lda SPRX
BLOCK_LEFT
  clc
  adc #8
BLOCK_RIGHT
BLOCK_ART
  txa
  adc #BLOCK_SIZE
  sta OAMNEXT
rejected: pla
  clc
  rts
slow: pla
  jmp $FFF5
END-CODE
CODE KING_DRAW_BEGIN
  lda AREA_NUMBER
  cmp #2
  bne onward
  lda #0
  sta KING_GROUPS_USED
onward: jmp $FFF2        \ DRAW_OLMEC
END-CODE
CODE KING_ORDER_OAM
  lda #$B7
  sta $5115
  jsr $A800
  lda #$81
  sta $5115
  rts
END-CODE
CODE KING_DRAW_END
  jsr $FFF3              \ DRAW_OLMEC_EFFECTS
  bcs full
  lda AREA_NUMBER
  cmp #2
  bne unchanged
  lda KING_GROUPS_USED
  cmp #3
  bcc unchanged
  jsr KING_ORDER_OAM
unchanged: clc
full: rts
END-CODE
