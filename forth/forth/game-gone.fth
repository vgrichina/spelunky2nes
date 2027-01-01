\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-gone.fth: a creature that is killed counts at once, before something new gets its slot. compiler/game-link.js puts the calls behind
\ those of CREATURE_HIT and CREATURE_MAKE.
HEX
CODE CREATURE_HIT \ fixed doorway used by the creatures and the items. X and carry come back.
  lda #$FB
  ldy #$E7            \ FX_CREATURE_HIT in bank 123
  jmp IG_FAR
END-CODE
CODE GONE \ X = slot without a creature that had a picture: it was killed
  sta GTMP
  lda #$FC
  ldy #$D5
  jmp IG_FAR
END-CODE
CODE TALLY \ A = heading: one more in KILLS, up to 255
  tay
  clc
  lda KILLS,y
  adc #1
  bcs full
  sta KILLS,y
full: rts
END-CODE
CODE GONE_BODY
  lda GTMP
  pha
  lda H_ATTACHED_COUNT \ no bomb with paste may stick to what gets this slot next
  beq loose
  txa
  pha
  ldx #GPX             \ as a data stack
  sta 0,x
  jsr ITEM_GAME_DETACH
  pla
  tax
loose: pla
  and #$7F
  sta GTMP
  lda #$FB
  ldy #$AE             \ FX_SPILL in bank 123: its blood
  jsr IG_FAR
  lda #0
  sta OANIM,x
  .fast GONE-COUNTS gone.fth rts   \ the rule: forth/stitch/gone.fth
END-CODE
CODE HIT_GONE \ after CREATURE_HIT: X = the slot
  lda OTYPE,x
  beq dead
  cmp #T_SHOPKEEPER    \ he may have dropped his gun and gold: the items' code moves them in this very step
  bne no
  inc ITEM_EPOCH
  rts
dead:
  lda OANIM,x
  beq no
  jmp GONE
no: rts
END-CODE
CODE MADE \ X = slot of a snake or a spider that came out of a jar, FF if there was no room: a mark as in WOKEN
  cpx #$FF
  beq no
  lda #$81
  ldy OTYPE,x
  cpy #T_SNAKE
  beq s
  lda #$C7
  cpy #$E3            \ a ghost
  beq s
  lda #$86
s: sta OANIM,x
  lda #0               \ CWAIT of game-mobs.fth
  sta OTIMERH,x
no: rts
END-CODE
DECIMAL
HEX
CODE ANIMATE \ the hero's picture: POSE of game-pose.fth, in bank 22
  lda #$96
  ldy #$F9
  jmp IG_FAR
END-CODE
DECIMAL
