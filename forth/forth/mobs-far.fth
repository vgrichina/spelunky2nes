\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-far.fth: bank 24, with the boulder: rare ends of a step that began in bank 23. The zero page is as that one left it.
HEX
CODE MSHOT \ the hero is in the way of a bullet
  .fast SHOT-HERO mobs-contact.fth rts
END-CODE
CODE MKSIDE \ the hero beside the shopkeeper: he throws him, or only hurts him if there is no room above
  lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne out
  jsr head
  bcc throws
  jmp MHURT
throws: lda MSTAT,x
  cmp #3
  beq out
  .fast KEEPER-THROWS mobs-contact.fth jmp MLOSE
head: lda MFX          \ carry set: solid at (x+8, y-4)
  and #8
  beq l
  lda #$22
  bne m
l: lda #$44
m: ldy MFY
  cpy #4
  bcs same
  and #$F0
  bne t
same: and #$0F
t: and MW0
  bne solid
  lda MNB
  beq free
  lda #8
  ldy #$FC
  jmp MPOINT
solid: sec
out: rts
free: clc
  rts
END-CODE
CODE MKCONTACT_LOAD \ set up the keeper's box and terrain again after all creatures have moved
  .fast KEEPER-TERRAIN mobs-position.fth lda MUNAL
  beq dist
  jsr MNEAR
dist: jmp MDIST
END-CODE
CODE MOBS_ONE \ the creature in slot X, a bullet or the shopkeeper. A = 0: done
  lda OTYPE,x
  cmp #MT_BULLET
  bne k
  jsr MSHOT
  lda #0
  rts
k: jsr MKSIDE
  lda #0
  rts
END-CODE
DECIMAL
