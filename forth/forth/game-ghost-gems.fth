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
AF08 CONSTANT GG_ENTRY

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

PTR 1 + CONSTANT GG_PTR_HI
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
  .fast EMPTY-GEM-INDEX gamea-ghost.fth ldx #14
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
  .fast SCAN-GEM-ROWS r3-game-ghost.fth jmp drain
missy: pla
miss: lda #$FF
  sta GG_COL
drain:
  .fast DRAIN-DIAMONDS r3-game-ghost.fth lda #$81
  sta $5115
  pla
  tax
  clc
  rts
read_gem_row: ldy GG_ROW
  lda GG_COL
  jsr GHOST_CELL
  ldy #0
  lda (PTR),y
  rts
select_gem: tax
  rts
new_diamond: lda #IT_DIAMOND
  jsr ALLOC_OBJ
  cmp #$FF
  rts
register_diamond:
  lda #$81
  sta $5115
  jsr GHOST_REGISTER
  lda #3
  sta $5115
  rts
bands: .byte 0 0 0 0 0 1 1 1 1 2 2 2 3 3 3 3
END-CODE
DECIMAL
