\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-gone.fth: a creature that is killed counts at once, before something new gets its slot. compiler/game-link.js puts the calls behind
\ those of CREATURE_HIT and CREATURE_MAKE.
HEX
CODE GONE \ X = slot without a creature that had a picture: it was killed
  and #$7F
  tay
  lda #0
  sta OANIM,x
  lda OFL,x            \ the items' code has its own use for this field
  and #16
  bne full
  clc
  lda kind-1,y
  bmi full
  tay
  lda KILLS,y
  adc #1
  bcs full
  sta KILLS,y
full: rts
kind: .byte 1 1 0 0 0 2 2 2 $FF $FF $FF $FF $FF $FF $FF $FF $FF $FF $FF $FF 3 3 3 3 $FF $FF $FF $FF $FF
END-CODE
CODE HIT_GONE \ after CREATURE_HIT: X = the slot
  lda OTYPE,x
  bne no
  lda OANIM,x
  beq no
  jmp GONE
no: rts
END-CODE
CODE MADE \ X = slot of a snake or a spider that came out of a jar, FF if there was no room: a mark as in WOKEN
  cpx #$FF
  beq no
  lda #$86
  ldy OTYPE,x
  cpy #T_SNAKE
  bne s
  lda #$81
s: sta OANIM,x
no: rts
END-CODE
DECIMAL
