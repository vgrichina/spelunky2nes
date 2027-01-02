\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ mobs-call.fth: the creatures' words on the fixed side. Their code is in the PRG banks 15, 16, 17 and 23, jumps to it at the end.
\ A new level, after POOL-INIT and HERO-INIT: MOBS-INIT, TRAPS-INIT, and set MRANDOM (4 bytes, x and w).
\ Every step: HERO-STEP, camera, WAKE-OBJECTS, TRAPS-STEP, items, MOBS-STEP. When a cell or a push block has changed:
\ 1 MDIRTY C! before the next of these. New arrows and skulls (types in mobs.fth) are ordinary slots with OFL = 1.
\ MOBS_BANK goes back to the bank that MOBS_HOME names, so set that when the level's data bank changes.
\ Without the TRAPS- words a ROM needs bank 16 only if it has cavemen, skeletons or false bones.
\ MOBS-INIT forgets what the hero holds, the exit and the shop: set MHOLDS, MEXITX, MEXITY, MTHIEF, MMURDER (mobs.fth) after it.
HEX
70D9 CONSTANT MDIRTY
70DA CONSTANT MRANDOM
VARIABLE MOBS_HOME
CODE MOBS_BANK \ A = bank for C000: first the copy that the interrupts restore, then the mapper
  sta $06CE
  sta $5116
  rts
END-CODE
CODE MOBS-INIT
  lda #$8F
  jsr MOBS_BANK
  jsr $DFFA
  lda MOBS_HOME
  jmp MOBS_BANK
END-CODE
CODE MOBS-NEW \ may stand after WAKE-OBJECTS: what it has made is then hit by things in the same step already
  lda #$8F
  jsr MOBS_BANK
  jsr $DFF4
  lda MOBS_HOME
  jmp MOBS_BANK
END-CODE
CODE TRAPS-INIT
  lda #$90
  jsr MOBS_BANK
  jsr $DFF7
  lda MOBS_HOME
  jmp MOBS_BANK
END-CODE
CODE TRAPS-STEP
  lda #$90
  jsr MOBS_BANK
  jsr $DFFA
  lda MOBS_HOME
  jmp MOBS_BANK
END-CODE
CODE MOBS-STEP \ the loop is in bank 15. For a creature of another bank it comes back with that bank in A
  lda THROTTLE         \ after a late step it asks the engine whom to leave out
  sta $720D
  lda #<CREATURE_RATE
  sta $720B
  lda #>CREATURE_RATE
  sta $720C
  lda #0
  sta CONTACT_HEAD
  lda #$8F
  jsr MOBS_BANK
  jsr $DFFD
  beq done
other: sta $06CE       \ change banks in the creature loop, mirror before mapper as in MOBS_BANK
  sta $5116
  jsr $DFFD
  bne other
  lda #$8F
  sta $06CE
  sta $5116
  jsr $DFF7
  bne other
done: lda CONTACT_HEAD
  beq swept
  lda #$FC
  jsr MOBS_BANK
  jsr $DFD0
swept: lda $702E         \ MFLY, MGONE: stunned ones that fly hit others, and the slots of those shot in this step
  ora $7025
  beq home
  txa
  pha
  lda #$97
  jsr MOBS_BANK
  jsr $DFF4
  pla
  tax
home: lda MOBS_HOME
  jmp MOBS_BANK
END-CODE
\ --- for the items' code, from any bank at C000, which is there again afterwards; not from inside MOBS-STEP or TRAPS-STEP ---
\ All use the zero page 00-3B, and MP0 .. MP5 = 7210 .. 7215 for what they are given.
CODE CREATURE_HIT_BODY \ X = its slot, 7210, 7211 = x from where, 7212 = how hard, 7213 = by what: 0 whip, 1 machete, 2 mattock, 4 thing, 5 bullet, 6 blast, 7 teleport. X stays
  lda $06CE
  pha
  lda #$97
  jsr MOBS_BANK
  jsr $DFF7
  pla
  jmp MOBS_BANK
END-CODE
CODE CREATURE_FIND \ 7210 .. 7215 = box: x, y, 2 bytes each, width, height. Y = 0, or as the last call left it for the next one: carry set, X = slot
\ After a CREATURE_HIT that made MCOUNT ($70D8) smaller, Y has to be one less
  lda $06CE
  pha
  lda #$97
  jsr MOBS_BANK
  jsr $DFFA
  pla
  jmp MOBS_BANK
END-CODE
CODE CREATURE_MAKE \ A = type, 7210 .. 7213 = x, y: X = slot, FF if there is no room. Its first speed can be changed then
  tay
  lda $06CE
  pha
  cpy #85
  bcc mines
  cpy #$E0
  bcs mines
  lda #$A8
  jsr MOBS_BANK
  tya
  jsr $DFF1
  pla
  jmp MOBS_BANK
mines:
  lda #$91
  jsr MOBS_BANK
  tya
  jsr $DFFA
  pla
  jmp MOBS_BANK
END-CODE
CODE KEEPER_ANGER \ theft or damage: anger() of reference/world.js. Y = slot of what they mind, FF the hero, FE each of them minds. X stays
  lda $06CE
  pha
  lda #$97
  jsr MOBS_BANK
  jsr $DFF1
  pla
  jmp MOBS_BANK
END-CODE
DECIMAL
