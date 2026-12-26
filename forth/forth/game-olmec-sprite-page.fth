\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
HEX
CODE OLMEC_KNEELS \ A = picture flags from OLLOOK
  and #$40
  bne still
  lda H_TIME+1
  sta TEMP
  lda H_TIME
  lsr TEMP
  ror a
  lsr TEMP
  ror a
phase: cmp #9
  bcc cave
  sbc #9
  bcs phase
cave: tay
  lda L_WORSHIP_FRAMES,y
  jmp keep
still: lda L_WORSHIP_FRAMES
keep: pha                \ all kneeling cavemen share one animation clock
  lda #L_WORSHIP_PAGE
  jsr RAM_ALIAS
  ldx #63
again: lda OTYPE,x
  cmp #IT_HAWKMANWORSHIP
  beq hawk
  cmp #IT_CAVEMANWORSHIP
  bne next
  pla
  pha
  jmp draw
hawk: lda #L_HAWK_WORSHIP
draw: stx OLMEC_N
  ldy #0
  sty GPX
  sty FACING
  jsr L_PUT_SLOT
  bcs done
  ldx OLMEC_N
next: dex
  bpl again
  clc
done: pla
  rts
END-CODE
CODE OLMEC_SPRITES
  lda MAPPER_BANK
  pha
  ldy #7
  jsr OLMEC_IN_TALL
  beq unchanged
  lda #1
  sta BG_FORCE
unchanged:
  lda #L_SPRITE_PAGE
  jsr RAM_ALIAS
  lda $7215
  pha
  jsr OLMEC_JEWEL
  jsr OLMEC_THROWN
  pla
  bcs full
  bpl full
  jsr OLMEC_KNEELS
full:
  pla
  jmp RAM_ALIAS
END-CODE
DECIMAL
