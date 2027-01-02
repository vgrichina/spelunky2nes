\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-breaks.fth: what the rays of the UFOs have broken goes, just before the creatures' turn. A boulder's walls and blocks break in the same
\ way: IG_FAR with bank 29's doors of ALTAR_BREAK and ALTAR_DROP.
HEX
7F3B CONSTANT RAY_BREAK_COUNT
7F3C CONSTANT RAY_BREAK_COL
7F40 CONSTANT RAY_BREAK_ROW
7F44 CONSTANT RAY_BREAK_BLOCK
7210 CONSTANT RAY_BREAK_C
7211 CONSTANT RAY_BREAK_R
CODE ICE-BREAKS \ only in levels 9-12: elsewhere the same places are records of area-more.fth
  lda AREA_NUMBER
  cmp #2
  bne none
  lda RAY_BREAK_COUNT
  ora RAY_BREAK_BLOCK
  beq none
  stx $7DFF            \ BL_SP of item-altar.fth: where ALTAR_BREAK and ALTAR_DROP find the data stack
  txa
  pha
  .fast RAY-BREAKS areas-breaks.fth jmp done
done: pla
  tax
none: rts
END-CODE
DECIMAL
