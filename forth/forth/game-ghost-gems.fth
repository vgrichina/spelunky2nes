\ oRubyBig, oEmeraldBig and oSapphireBig, collision with oGhost.
\ Index the generator's big gems by cell. A source is consumed when its diamond is queued,
\ including if no object slot is free until a later step. Bank 124, with PRG-RAM bank 3 at A000.
HEX
7E4B CONSTANT GHOST_LOOT_WAITING
A000 CONSTANT GG_CELLS   \ 55 rows of 64, up to ADBF. Heads and links are source number + 1.
ADC0 CONSTANT GG_LINKS   \ 160 links indexed by source number
AE60 CONSTANT GG_QUEUE   \ 160 pending source numbers. Each source can enter the queue once.
AF00 CONSTANT GG_HEAD
AF01 CONSTANT GG_TAIL
AF02 CONSTANT GG_COL
AF03 CONSTANT GG_BAND
AF04 CONSTANT GG_Y
AF05 CONSTANT GG_ROW
AF06 CONSTANT GG_END
AF07 CONSTANT GG_NEXT

CODE GHOST_REGISTER \ X = diamond slot. The native register door in bank 18.
  lda MAPPER_BANK
  pha
  lda #$92
  sta MAPPER_BANK
  sta $5116
  jsr $DFF1
  lda OFL,x            \ without its mark: IG_RECONCILE_DIAMONDS puts it behind what else the step leaves
  and #$EF
  sta OFL,x
  pla
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE

CODE GHOST_CELL \ PTR = cell at column A, row Y. X stays.
  sta PTR
  tya
  lsr a
  lsr a
  ora #$A0
  sta PTR+1
  tya
  and #3
  .rep 6
  asl a
  .end
  ora PTR
  sta PTR
  rts
END-CODE

CODE GHOST_RECORD \ Y = source number. THPTR = its record. X stays.
  lda #0
  sta THPTR+1
  tya
  .rep 2
  asl a
  rol THPTR+1
  .end
  clc
  adc #<THINGS
  sta THPTR
  lda THPTR+1
  adc #>THINGS
  sta THPTR+1
  rts
END-CODE

CODE GHOST_GEMS_INIT
  lda HLEVEL
  cmp #2
  bcc gems
  cmp #$10
  bcs gems
  ldy #$3F
slot: lda OTYPE,y        \ MOBS-INIT has already placed the giant spiders
  beq reserve
  dey
  bpl slot
  bmi gems
reserve: lda #GHOST_RESERVED
  sta OTYPE,y
gems: txa
  pha
  lda #3
  sta $5115
  lda #0
  sta GHOST_LOOT_WAITING
  sta GG_HEAD
  sta GG_TAIL
  sta PTR
  lda #$FF
  sta GG_COL
  lda #$A0
  sta PTR+1
  ldx #14
  ldy #0
  tya
clear: sta (PTR),y
  iny
  bne clear
  inc PTR+1
  dex
  bne clear
record: txa
  tay
  jsr GHOST_RECORD
  ldy #0
  lda (THPTR),y
  beq done
  cmp #IT_RUBYBIGCENTER
  beq index
  cmp #IT_EMERALDBIGCENTER
  beq index
  cmp #IT_SAPPHIREBIGCENTER
  beq index
  cmp #IT_EMERALDBIG
  bcc next
  cmp #IT_RUBYBIG+1
  bcs next
index: iny
  lda (THPTR),y
  pha
  iny
  lda (THPTR),y
  tay
  pla
  jsr GHOST_CELL
  ldy #0
  lda (PTR),y
  sta GG_LINKS,x
  txa
  clc
  adc #1
  sta (PTR),y
next: inx
  cpx #160
  bcc record
done: lda #$81
  sta $5115
  pla
  tax
  rts
END-CODE

CODE GHOST_GEM_HEIGHT \ Y = raw big gem type, A = its centre within the cell.
  cpy #IT_RUBYBIG+1
  bcc low
  lda #8
  rts
low: lda #12
  rts
END-CODE

CODE GHOST_CENTRE \ A = cell, Y:A = centre plus the offset in GG_NEXT.
  ldy #0
  sty GG_END
  .rep 4
  asl a
  rol GG_END
  .end
  ora GG_NEXT
  ldy GG_END
  rts
END-CODE

CODE GHOST_GEMS \ X = ghost, or FF to retry queued diamonds before waking things. X stays.
  txa
  pha
  lda #3
  sta $5115
  cpx #$FF
  bne ghost
  jmp drain
ghost: lda OXL,x       \ centres are 8 pixels into a column; match x + 1 through x + 15
  clc
  adc #7
  tay
  lda OXH,x
  adc #0
  cmp #4
  bcc xwithin
  jmp miss
xwithin: sta PTR
  tya
  and #15
  cmp #15
  bne xcol
  jmp miss
xcol: tya
  .rep 4
  lsr PTR
  ror a
  .end
  cmp COLS
  bcc incol
  jmp miss
incol: tay
  lda OYL,x
  sta GG_Y
  clc
  adc #16              \ add a row so the first row can be reached from above
  pha
  lda OYH,x
  adc #0
  cmp #4
  bcc ywithin
  jmp missy
ywithin: sta PTR
  pla
  .rep 4
  lsr PTR
  ror a
  .end
  sta GG_ROW
  asl a
  asl a
  sta PTR
  lda GG_Y
  and #15
  tax
  lda bands,x
  ora PTR
  cpy GG_COL
  bne moved
  cmp GG_BAND
  bne moved
  jmp drain
moved: sty GG_COL
  sta GG_BAND
  lda GG_ROW
  sta GG_END
  cpx #5               \ the broad row extent is y through y + 11
  bcc rows
  inc GG_END
rows: dec GG_ROW
row: ldy GG_ROW
  cpy ROWS
  bcs rowend
  lda GG_COL
  jsr GHOST_CELL
  ldy #0
  lda (PTR),y
gem: beq rowend
  sec
  sbc #1
  tax
  stx GG_NEXT
  lda CREATED,x
  bne link
  txa
  tay
  jsr GHOST_RECORD
  ldy #0
  lda (THPTR),y
  tay
  jsr GHOST_GEM_HEIGHT
  sta PTR
  lda GG_ROW
  .rep 4
  asl a
  .end
  ora PTR
  sec
  sbc GG_Y
  clc
  adc #3
  cmp #23
  bcs link
  lda #1
  sta CREATED,x        \ the transformed source must never wake as a ruby, sapphire or emerald
  lda GG_TAIL
  tay
  txa
  sta GG_QUEUE,y
  inc GG_TAIL
link: ldx GG_NEXT
  lda GG_LINKS,x
  jmp gem
rowend: inc GG_ROW
  lda GG_ROW
  cmp GG_END
  bne row
  beq drain
missy: pla
miss: lda #$FF
  sta GG_COL
drain: ldy GG_HEAD
  cpy GG_TAIL
  beq empty
  lda #IT_DIAMOND
  jsr ALLOC_OBJ
  cmp #$FF
  beq full
  ldy GG_HEAD
  lda GG_QUEUE,y
  tay
  jsr GHOST_RECORD
  lda #8
  sta GG_NEXT
  ldy #1
  lda (THPTR),y
  jsr GHOST_CENTRE
  sta OXL,x
  tya
  sta OXH,x
  ldy #0
  lda (THPTR),y
  tay
  jsr GHOST_GEM_HEIGHT
  sta GG_NEXT
  ldy #2
  lda (THPTR),y
  jsr GHOST_CENTRE
  sta OYL,x
  tya
  sta OYH,x
  inc GG_HEAD
  lda #$81              \ register in the same step, with the normal program bank visible
  sta $5115
  jsr GHOST_REGISTER
  lda #3
  sta $5115
  jmp drain
empty: lda #0
  beq leave
full: lda #1
leave: sta GHOST_LOOT_WAITING
  lda #$81
  sta $5115
  pla
  tax
  clc
  rts
bands: .byte 0 0 0 0 0 1 1 1 1 2 2 2 3 3 3 3
END-CODE
DECIMAL
