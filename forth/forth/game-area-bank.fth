\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-area-bank.fth: the same code in each data bank of an area, 2 and 72-75, behind the area's block of tables at D800. Its door is at DFFD.
\ compiler/game-areas.js has the block's places (A_ names) and compiles this with the words and places of the finished game.
HEX
CODE A_LOAD
  ldy #A_COPIED-1
l: lda A_BLOCK,y
  sta A_TABLES,y
  dey
  bpl l
  lda A_FRAMEBANK
  sta A_FRAMES
  clc
  adc #1
  sta A_FRAMES+1
  lda A_NUMBER
  sta AREA_NUMBER
  lda A_SPRITES
  sta SPRITE_BASE
  lda #0
  sta SPRITE_BASE+1
  lda A_REGION
  sta CHR_REGION
  sta SPRITE_WINDOW+1
  lda A_HUD
  sta CHR_REGION+1
  rts
END-CODE
CODE A_RESTING \ things that lie still become part of the background, if the cell is empty; the first one shows: they are laid from the last to the first
  stx GSAVE
  lda #<THINGS
  sta DEST
  lda #>THINGS
  sta DEST+1
  ldy #0
find: lda (DEST),y
  beq back
  lda DEST
  clc
  adc #4
  sta DEST
  bcc find
  inc DEST+1
  bne find
back: lda DEST
  cmp #<THINGS
  bne before
  lda DEST+1
  cmp #>THINGS
  beq end
before: lda DEST
  sec
  sbc #4
  sta DEST
  bcs here
  dec DEST+1
here: ldy #0
  lda (DEST),y
  tax
  lda WAKES,x          \ the items' code does it later for its own
  bne skip
  lda A_RESTLOOKS,x    \ its look
  beq skip
  sta TEMP
  cpx #T_DICE
  bne cell
  ldy #3               \ dice show 1-6
  clc
  adc (DEST),y
  sec
  sbc #1
  sta TEMP
cell: ldy #2
  lda (DEST),y
  sta $5205
  lda COLS
  sta $5206
  dey
  lda $5205
  clc
  adc (DEST),y
  sta PTR
  lda $5206
  adc #>KIND
  sta PTR+1
  ldy #0
  lda (PTR),y
  bne skip
  lda PTR
  clc
  adc #$10
  sta PTR
  lda PTR+1
  adc #9
  sta PTR+1
  lda TEMP
  sta (PTR),y
skip: jmp back
end: ldx GSAVE
  rts
END-CODE
CODE A_HEIGHT \ after SIZES, which knows 34 rows
  lda GEN_ROWS
  sta ROWS
  cmp #38
  bne motion
  lda #40
motion: sta MOTION_ROWS
  lda ROWS
  sta $5205
  lda #16
  sta $5206
  lda $5205
  sec
  sbc #$CF
  sta MAXY
  lda $5206
  sbc #0
  sta MAXY+1
  lda $5205
  sec
  sbc #$F0
  sta MAXLY
  lda $5206
  sbc #0
  sta MAXLY+1
  rts
END-CODE
CODE A_OLMEC \ Y = what: level 16 has more to do, forth/forth/game-olmec.fth. A bank that is left like this is not come back to
  .rep 6
  dex
  .end
  sty 4,x              \ number, word, bank
  lda #0
  sta 5,x
  sta 1,x
  lda #<A_TITLEDOOR
  sta 2,x
  lda #>A_TITLEDOOR
  sta 3,x
  lda #A_OLMECBANK
  sta 0,x
  jmp A_WITHBANK
END-CODE
CODE A_DOOR ( n -- )
  lda 0,x
  inx
  inx
  tay
  beq load
  dey
  beq rest
  dey
  beq window
  dey
  beq height
  dey
  bne play
  inx
  inx
  ldy #2
  lda A_NUMBER
  cmp #4
  beq olmec
  jmp A_INITSCREEN
play: ldy #3
olmec: jmp A_OLMEC
load: jmp A_LOAD
rest: jsr A_RESTING
  ldy #1
  lda A_NUMBER
  cmp #4
  beq olmec
  rts
window: jmp A_WINDOW
height: jmp A_HEIGHT
END-CODE
DECIMAL
