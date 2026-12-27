\ The hero page numbers and the last, lowest-priority layer of the OAM list.
HEX
CODE HERO_FRAME_BANKS
  .byte HERO_FRAME_BANK_0 HERO_FRAME_BANK_1 HERO_FRAME_BANK_2 HERO_FRAME_BANK_3 HERO_FRAME_BANK_4
END-CODE
CODE DAMSEL_FRAME_BANKS
  .byte DAMSEL_FRAME_BANK_0 DAMSEL_FRAME_BANK_1 DAMSEL_FRAME_BANK_2 DAMSEL_FRAME_BANK_3 DAMSEL_FRAME_BANK_4
END-CODE
CODE MAP_HERO_FRAMES
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE
CODE HERO_COSTUME_BANK
  ldy AREA_NUMBER
  lda HHERO
  cmp #1
  bne normal
  lda DAMSEL_FRAME_BANKS,y
  bne ready
normal: lda HERO_FRAME_BANKS,y
ready: jmp MAP_HERO_FRAMES
END-CODE
\ Keep the sprite frames at C000. The doors here are installed by compiler/game-link.js.
CODE DRAW_COLD_CHAIN
  lda #$FB
  sta $5115
  jsr $AFFA
  lda #$81
  sta $5115
  rts
END-CODE
CODE DRAW_COLD_EFFECTS
  pha
  lda #$FB
  sta $5115
  pla
  jsr $AFFD
  lda #$81
  sta $5115
  rts
END-CODE
\ The ball and chain, game-ball.fth: X stays.
CODE BALL_LEASH
  lda #$FB
  sta $5115
  jsr $AFF4
  lda #$81
  sta $5115
  rts
END-CODE
CODE BALL_TUG
  lda #$FB
  sta $5115
  jsr $AFF7
  lda #$81
  sta $5115
  rts
END-CODE
CODE DRAW_HERO_EXTRA
  jsr HERO_COSTUME_BANK
  jsr HERO_EXTRA_DRAW
  lda A_FRAMES
  jmp MAP_HERO_FRAMES
END-CODE
CODE DRAW_PRIMARY_HERO \ X/Y: native DRAW_FRAME address, identical in all drawing banks
  stx PTR
  sty PTR+1
  lda MAPPER_BANK
  pha
  lda A_FRAMES
  jsr MAP_HERO_FRAMES
  lda FRAMENO
  jsr frame
  pla
  jmp MAP_HERO_FRAMES  \ preserve the draw's carry
frame: jmp (PTR)
END-CODE
CODE BLINK_BEGIN
  lda #0
  sta BLINK_GROUPS
  sta BLINK_GROUPS+1
  rts
END-CODE
CODE BLINK_MARK \ A = class, X and Y = first and past-last byte offsets
  sta TEMP
  lda MAPPER_BANK
  pha
  lda #$98
  jsr MAP_HERO_FRAMES
  lda TEMP
  jsr BLINK_END_NATIVE
  pla
  jmp MAP_HERO_FRAMES
END-CODE
CODE BLINK_END
  lda #0
  jmp BLINK_MARK
END-CODE
CODE DRAW_TUNNEL_HEAD \ offer optional side equipment
  lda HERO_LAYER_BUDGET
  beq done
  jsr HERO_COSTUME_BANK
  jsr HERO_HEAD_DRAW
  lda A_FRAMES
  jmp MAP_HERO_FRAMES
done: rts
END-CODE
DECIMAL
