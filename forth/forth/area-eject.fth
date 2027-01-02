\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-eject.fth: `eject` in reference/area-ice.js, the alien thrown out of a wreck. Bank 48, before area-king.fth.
\ MSTAT 0 rises, 2 on his parachute; AYA 0 left, 1 right, 2 neither; AYB = 256ths of y; MTIME = steps of his pictures
HEX
CODE ALANDS \ an alien instead of him, 8 left of and 12 above the place seen
  lda #$F0
  ldy #$EC
  jsr APUT
  lda #AT_ALIEN
  ldy #AQ_ALIEN
  jsr ABORN
  bcc no
  .fast EJECT-WALKS areas-events.fth asl a
no: ldx AMINE
  lda #$FF             \ no kill: game-beasts.fth
  sta OFRAME,x
  jmp MREMOVE
END-CODE
CODE EJECTTIMES \ how long his pictures stay, 3 a step
  .byte 5 30 5
END-CODE
CODE EJECT_MOVES
  .fast EJECT-DRIFT r3-areas-eject.fth rts
END-CODE
CODE EJECT_UNDER_ROCK
  .fast EJECT-HEADROOM r3-areas-eject.fth lda MD
  lsr a
  rts
END-CODE
CODE EJECT_ON_GROUND \ carry set: solid 6 below his middle
  lda #0
  ldy #6
  jsr APUT
  lda #0
  tay
  jmp AHITS
END-CODE
CODE EJECT_AT_WALL \ carry set: solid 8 to the side that he drifts to
  ldy AYA,x
  lda beside,y
  ldy #0
  jsr APUT
  lda #0
  tay
  jmp AHITS
beside: .byte $F8 8
END-CODE
CODE EJECT_MEETS
  .fast EJECT-OVERLAPS r3-areas-eject.fth lda MD
  lsr a
  rts
END-CODE
CODE EJECT_STOMPED
  .fast EJECT-STOMP r3-areas-eject.fth lda MD
  lsr a
  rts
END-CODE
CODE EJECT_BITES
  .fast EJECT-BITES areas-motion.fth jmp ABITE
END-CODE
CODE AFALLER \ the alien thrown out, slot X. The rule: forth/stitch/eject.fth
  .fast FALLER eject.fth rts
END-CODE
DECIMAL
