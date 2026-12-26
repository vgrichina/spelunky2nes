\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-call.fth: the words of mobs-call.fth that also know the creatures of levels 5-16. A ROM with these levels takes them
\ instead of those of the same name: forth/areas-mobs.sh cuts those out, and puts this file behind mobs-call.fth.
\ A type from 85 to $DF that the mines' loop does not know is ours; its code begins in bank 40.
HEX
CODE MOBS-INIT
  lda #$8F
  jsr MOBS_BANK
  jsr $DFFA
  lda #$A8
  jsr MOBS_BANK
  jsr $DFEE
  lda #$AD
  jsr MOBS_BANK
  jsr $DFEE
  lda MOBS_HOME
  jmp MOBS_BANK
END-CODE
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
  lda #$8F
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
DECIMAL
