\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-far.fth: bank 24, with the boulder: rare ends of a step that began in bank 23. The zero page is as that one left it.
HEX
CODE MSHOT \ the hero is in the way of a bullet
  .fast SHOT-HERO mobs-contact.fth rts
END-CODE
FAST-WORDS mobs-contact.fth
FAST-WORDS mobs-position.fth
CODE MK_HURT
  jmp MHURT
END-CODE
CODE MKSIDE
  .fast KEEPER-SIDE r3-mobs-keeper-contact.fth rts
END-CODE
CODE MKCONTACT_LOAD \ reload the keeper's terrain and distance after other creatures move
  .fast KEEPER-RELOAD r3-mobs-keeper-contact.fth rts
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
