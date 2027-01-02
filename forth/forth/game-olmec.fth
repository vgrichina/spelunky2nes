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
CODE L_COPY ( source destination bytes -- )
  lda 4,x
  sta PTR
  lda 5,x
  sta PTR+1
  lda 2,x
  sta DEST
  lda 3,x
  sta DEST+1
  stx XS
  lda 1,x
  beq last
  tax
  ldy #0
page: lda (PTR),y
  sta (DEST),y
  iny
  bne page
  inc PTR+1
  inc DEST+1
  dex
  bne page
last: ldx XS
  lda 0,x
  tax
  ldy #0
  txa
  beq done
rest: lda (PTR),y
  sta (DEST),y
  iny
  dex
  bne rest
done: ldx XS
  .rep 6
  inx
  .end
  rts
END-CODE

: L-MIRROR-TAIL ( src dest -- )
  PTR @ >R DEST @ >R
  11A L_COPY
  R> DEST ! R> PTR ! ;

: L_BOTTOM
  L_RAM2 B000 737C L-MIRROR-TAIL L_ROM ;

: L-COPY-REVERSE ( src dest count -- )
  FOR OVER R@ 1- + C@ OVER R@ 1- + C! NEXT 2DROP ;

LIST: L-MIRROR-END
  7200 B200 16 L-COPY-REVERSE
  L_CAVE C + B0DA 4 L-COPY-REVERSE ;

LIST: L_TAKE
  L_RAM2 6000 A000 1200 L_COPY L-MIRROR-END L_BOTTOM ;
LIST: L_GIVE
  L_RAM2 6000 A000 1000 L_COPY 737C B000 L-MIRROR-TAIL L_ROM ;
QUEUE 1 + CONSTANT L_QUEUE_ROW
FAST-WORDS whole-olmec-room.fth
CODE L_SYNC
  .fast SYNC-ROOM-CELLS r3-olmec-room.fth rts
copy_cell:
  ldy #0
  lda (PTR),y
  sta (DEST),y
  rts
END-CODE
71E7 CONSTANT L_LOOT_HEAD
71E9 CONSTANT L_LOOT_TAIL
7EF1 CONSTANT L_OLD_BODY_SIZE
CODE L_LOOT \ the queue of what blocks leave behind: item-debris.fth
  .fast INIT-LOOT olmec-room.fth rts
END-CODE
CODE L_NOBODY \ clear the previous body rectangle
  .fast CLEAR-BODY olmec-room.fth rts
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
