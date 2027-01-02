\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-call.fth: the words of mobs-call.fth that also know the creatures of levels 5-16. A ROM with these levels takes them
\ instead of those of the same name: forth/areas-mobs.sh cuts those out, and puts this file behind mobs-call.fth.
\ A type from 85 to $DF that the mines' loop does not know is ours; its code begins in bank 40.
HEX
CODE LAVA_INIT \ a new level with lava that spurts, after the map and its list and before the first roll in play. MOBS-INIT calls it for levels 13-15; level 16 calls it itself
  lda $06CE
  pha
  lda #$B4
  jsr MOBS_BANK
  jsr $DFF1
  pla
  jmp MOBS_BANK
END-CODE
CODE LAVA_SPURTS \ level 16 calls it itself, between OLMEC-STEP and OLMEC-BALLS
  lda $06CE
  pha
  lda MDIRTY           \ magma takes its first step at once: it must know where the blocks are now
  beq known
  txa
  pha
  lda #$8F
  jsr MOBS_BANK
  jsr $DFEB            \ MCHANGED
  pla
  tax
known: lda #$B4
  jsr MOBS_BANK
  jsr $DFF4
  pla
  jmp MOBS_BANK
END-CODE
: LAVA-INIT LAVA_INIT ;
: LAVA-SPURTS LAVA_SPURTS ;
CODE MINES_INIT
  lda #$8F
  jsr MOBS_BANK
  jmp $DFFA
END-CODE
CODE LATER_INIT
  lda #$A8
  jsr MOBS_BANK
  jmp $DFEE
END-CODE
CODE CELLS_INIT
  lda #$AD
  jsr MOBS_BANK
  jmp $DFEE
END-CODE
CODE MOBS_RESTORE_HOME
  lda MOBS_HOME
  jmp MOBS_BANK
END-CODE
LIST: INIT-AREA-MOBS
  MINES_INIT LATER_INIT CELLS_INIT
  AREA_NUMBER C@ 3 = IF LAVA_INIT THEN
  MOBS_RESTORE_HOME ;
: MOBS-INIT INIT-AREA-MOBS ;
CODE MOBS_AREANEW \ then bank 15
  lda CREATURE_EPOCH
  cmp $7018            \ MEPOCH
  beq none
  lda #$A8
  jsr MOBS_BANK
  jsr $DFF4
none: lda #$8F
  jmp MOBS_BANK
END-CODE
CODE MOBS-NEW
  jsr MOBS_AREANEW
  jsr $DFF4
  lda MOBS_HOME
  jmp MOBS_BANK
END-CODE
CODE CREATURE_HIT \ as in mobs-call.fth; of a thing (4) or bullet (5) also 7214, 7215 = its speed sideways
  lda $06CE
  pha
  ldy #$97
  lda OTYPE,x
  cmp #85
  bcc mines
  cmp #$E0
  bcs mines
  ldy #$A8
  cmp #$C6             \ a magma man
  bne mines
  ldy #$B4
mines: tya
  jsr MOBS_BANK
  jsr $DFF7
  pla
  jmp MOBS_BANK
END-CODE
CODE MOBS-STEP
  lda THROTTLE
  sta $720D
  lda #<CREATURE_RATE
  sta $720B
  lda #>CREATURE_RATE
  sta $720C
  jsr MOBS_AREANEW
  lda AREA_NUMBER
  beq first
  lda #$AD             \ spear traps, falling blocks
  jsr MOBS_BANK
  jsr $DFF4
  lda AREA_NUMBER
  cmp #3
  bne nolava
  jsr LAVA_SPURTS
nolava: lda #$8F
  jsr MOBS_BANK
first: jsr $DFFD
back: beq done
  tay
  lda OTYPE,x
  cmp #85
  bcc mines
  cmp #$E0
  bcs mines
  lda $7F77            \ a spear is out
  beq ours
  lda #$AD
  jsr MOBS_BANK
  jsr $DFF7
ours: ldy #$A8
mines: tya
other: jsr MOBS_BANK
  jsr $DFFD
  bne other
  lda #$8F
  jsr MOBS_BANK
  jsr $DFF7
  jmp back
done: lda $702E
  ora $7025
  beq last
  txa                  \ stunned ones that fly hit others: bank 40 finds them
  pha
  lda #$FF
  sta $7F6C
hits: lda #$A8
  jsr MOBS_BANK
  jsr $DFEB
  bcc none
  jsr CREATURE_HIT
  jmp hits
none: pla
  tax
last: lda AREA_NUMBER
  beq home
  lda #$AD             \ what nothing holds any more
  jsr MOBS_BANK
  jsr $DFFA
home: lda MOBS_HOME
  jmp MOBS_BANK
END-CODE
CODE CREATURE_FIND
  lda $06CE
  pha
  lda AREA_NUMBER
  beq mines
  lda #$A8
  bne there
mines: lda #$97
there: jsr MOBS_BANK
  jsr $DFFA
  pla
  jmp MOBS_BANK
END-CODE
CODE CREATURE_MAKE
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
mines: lda #$91
  jsr MOBS_BANK
  tya
  jsr $DFFA
  pla
  jmp MOBS_BANK
END-CODE
CODE MAGMA-STEP \ level 16 only: magma and its men, after OLMEC-BALLS. The bank at C000 is the same again
  lda $06CE
  pha
  lda #$B4
  jsr MOBS_BANK
  jsr $DFFA
  pla
  jmp MOBS_BANK
END-CODE
CODE CREATURE_RISES \ for OLMEC-WAKES, before the creatures' turn. X = slot of one who kneels, A = what he becomes there: a hawkman, or a caveman who runs to the
  pha                  \ right. The old slot is free then, whatever happens. X = the new one, FF if there is none
  lda $7520,x          \ OXL, OXH, OYL, OYH
  sta $7210
  lda $7560,x
  sta $7211
  lda $75A0,x
  sta $7212
  lda $75E0,x
  sta $7213
  lda #0
  sta OTYPE,x
  pla
  pha
  jsr CREATURE_MAKE
  pla
  cpx #$FF
  beq out
  cmp #85
  bcs hawk
  lda #2
  sta $7920,x          \ MSTAT
  lda #1
  sta $7820,x          \ OFACE
  lda #3               \ MOBS_MAKE does not know cavemen: in the mines they come out of the level's list
  sta $77E0,x          \ OHP
  lda #128             \ 2.5
  sta $7620,x          \ OVXL
  lda #2
  sta $7660,x          \ OVXH
out: rts
hawk: lda $06CE
  pha
  lda #$B2
  jsr MOBS_BANK
  jsr $DFF7
  pla
  jmp MOBS_BANK
END-CODE
DECIMAL
