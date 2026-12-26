\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-olmec.fth: level 16, PRG bank 91, behind the finished game (forth/olmec-bank.sh, compiler/olmec-bank.js). Its room is 55 rows high.
\ KIND lies whole at 6000 as always. LOOK has room for rows 0-42 at 6910 and up; LOOK_PTR finds the rest of 42-48 at 737C, behind the list of things, which is
\ short here. Below that is lava, which nothing changes. What is drawn comes from PRG-RAM bank 2, where both maps are whole: KIND at 0, LOOK at 910,
\ by the renderer of forth/tools/tall-map.js in bank 90. All that plays changes its cells with CHANGE-CELL as in any level; L_SYNC copies the cells of
\ the queue before they are drawn. So levels 1-15 pay nothing: this bank has a step of its own, L-STEP, in the place of PLAY-STEP in game.fth.
\ The door at DFFD: 1 the generator's level is there, 2 the first picture (for INIT_SCREEN), 3 play until a wish.
HEX
CODE L_RAM2 \ PRG-RAM bank 2 at A000. Interrupts touch nothing there
  lda #2
  sta $5115
  rts
END-CODE
CODE L_ROM
  lda #$81
  sta $5115
  rts
END-CODE
CODE L_COPY \ A = pages, PTR, DEST. All of it
  stx XS
  tax
  ldy #0
l: lda (PTR),y
  sta (DEST),y
  iny
  bne l
  inc PTR+1
  inc DEST+1
  dex
  bne l
  ldx XS
  rts
END-CODE
CODE L_BOTTOM \ LOOK from 7000 on, rows 42-48: 282 bytes to where LOOK_PTR looks for them
  jsr L_RAM2
  ldy #0
l: lda $B000,y
  sta $737C,y
  iny
  bne l
r: lda $B100,y
  sta $747C,y
  iny
  cpy #26
  bne r
  jmp L_ROM
END-CODE
CODE L_TAKE \ what the generator made, before anything else is put at 7000. NEXT-RANDOM has already
  jsr L_RAM2
  lda #0
  sta PTR
  sta DEST
  lda #$60
  sta PTR+1
  lda #$A0
  sta DEST+1
  lda #18
  jsr L_COPY
  ldy #21
l: lda $7200,y
  sta $B200,y
  dey
  bpl l
  ldy #3               \ the random numbers lie over row 47, columns 20-23: the empty cave
c: lda L_CAVE+12,y
  sta $B0DA,y
  dey
  bpl c
  jmp L_BOTTOM
END-CODE
CODE L_GIVE \ all that the game has: KIND, LOOK of rows 0-48
  jsr L_RAM2
  lda #0
  sta PTR
  sta DEST
  lda #$60
  sta PTR+1
  lda #$A0
  sta DEST+1
  lda #16
  jsr L_COPY
  ldy #0
l: lda $737C,y
  sta $B000,y
  iny
  bne l
r: lda $747C,y
  sta $B100,y
  iny
  cpy #26
  bne r
  jmp L_ROM
END-CODE
CODE L_SYNC \ the cells of the queue
  lda QCOUNT
  beq done
  stx XS
  sta QN
  jsr L_RAM2
  ldx QHEAD
next: lda QUEUE+1,x
  tay
  lda QUEUE,x
  and #$7F
  jsr CELL_PTR
  ldy #0
  lda PTR
  sta DEST
  lda PTR+1
  eor #$C0             \ KIND at 6000 is mirrored at A000.
  sta DEST+1
  lda (PTR),y
  sta (DEST),y
  lda PTR
  clc
  adc #$10
  sta PTR
  sta DEST
  lda DEST+1
  adc #9
  sta DEST+1
  eor #$C0             \ LOOK uses KIND + $0910 in the mirror.
  cmp #$70
  bcc look
  clc
  adc #3               \ LOOK_PTR adds $037C when LOOK reaches $7000.
  sta PTR+1
  lda PTR
  adc #$7C
  sta PTR
  lda PTR+1
  adc #0
look: sta PTR+1
  lda (PTR),y
  sta (DEST),y
  inx
  inx
  txa
  and #63
  tax
  dec QN
  bne next
  jsr L_ROM
  ldx XS
done: rts
END-CODE
CODE L_LOOT \ the queue of what blocks leave behind goes round below the map: item-debris.fth
  lda #37
  sta $71E7
  sta $71E9
  rts
END-CODE
CODE L_NOBODY \ nothing of the background is hidden by a moving picture: BG_OLD_W, BG_OLD_H of olmec-draw.fth
  lda #0
  sta $7EF1
  sta $7EF2
  rts
END-CODE
CODE TALL-CALL ( n -- ) \ 0 all, 1 rows and columns, 2, 4 changed cells, 5 the looks of this area
  ldy 0,x
  inx
  inx
  lda #TALL_BANK
  sta $5115
  jsr TALL_DISPATCH
  jmp L_ROM
END-CODE
DECIMAL
