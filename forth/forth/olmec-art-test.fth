\ Olmec's real art in the real room of level 16, for player/test/olmec-art.js. Built like overlay-test.fth:
\ a mailbox, one command per step. New here: his appearance, his jewel as a sprite, up to two changed cells a step.
\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC. Unofficial mod, not for sale. Terms: COPYING.txt.
HEX
VARIABLE BD_GO
VARIABLE BD_DONE
VARIABLE BD_X
VARIABLE BD_Y
VARIABLE BD_CX
VARIABLE BD_CY
VARIABLE BD_RESULT
VARIABLE BD_SHOW_X
VARIABLE BD_SHOW_Y
VARIABLE BD_COMMITS
VARIABLE BD_BATCH
VARIABLE BD_FRAME      \ 0 stone, 1 half, 2 nearly free, 3 free, 4..11 sunk: 1..8 rows of tiles above the lava
VARIABLE BD_LAST       \ the frame that was prepared last
VARIABLE BD_SHOW_FRAME
VARIABLE BD_GEM        \ 1: his jewel shows
VARIABLE BD_EDITS      \ 0..2 cells to change: kind look col row, each
VARIABLE BD_K1 VARIABLE BD_L1 VARIABLE BD_C1 VARIABLE BD_R1
VARIABLE BD_K2 VARIABLE BD_L2 VARIABLE BD_C2 VARIABLE BD_R2
CODE BD_MAP
  ldy #0
loop:
  .rep 9
  lda $C600+I*256,y
  sta KIND+I*256,y
  lda $D000+I*256,y
  sta LOOK+I*256,y
  .end
  iny
  bne loop
  .rep 6
  lda $CF00+I
  sta KIND+$900+I
  lda $D900+I
  sta LOOK+$900+I
  .end
  rts
END-CODE
CODE BD_NMI
  lda BG_STATE
  cmp #2
  bne done
  jsr BG_NMI
  lda BG_STATE
  bne done
  lda BD_X
  sta BD_SHOW_X
  lda BD_X+1
  sta BD_SHOW_X+1
  lda BD_Y
  sta BD_SHOW_Y
  lda BD_Y+1
  sta BD_SHOW_Y+1
  lda BD_FRAME
  sta BD_SHOW_FRAME
  inc BD_COMMITS
  bne done
  inc BD_COMMITS+1
done: rts
END-CODE
CODE BD_JEWEL          \ one 8x16 sprite, on even columns as he is
  lda #$F8
  sta OAM
  lda BD_GEM
  beq done
  lda BD_X
  and #$FE
  clc
  adc #28
  sta OAM+3
  lda BD_X+1
  adc #0
  sta TEMP
  lda OAM+3
  sec
  sbc CAMX
  sta OAM+3
  lda TEMP
  sbc CAMX+1
  bne done
  lda BD_Y
  clc
  adc #34
  sta OAM+2
  lda BD_Y+1
  adc #0
  sta TEMP
  lda OAM+2
  sec
  sbc CAMY
  sta OAM+2
  lda TEMP
  sbc CAMY+1
  bne done
  lda OAM+2
  cmp #23
  bcc done
  cmp #215
  bcs done
  sta OAM
  lda #JEWEL_TILE
  sta OAM+1
  lda #JEWEL_ATTR
  sta OAM+2
done: lda #1
  sta OAMREADY
  rts
END-CODE
CODE BD_NEXT
  rts
END-CODE
: BD-WAIT BEGIN READY C@ 0= UNTIL ;
: BD-CHANGE
  BD_EDITS @ IF BD_K1 @ BD_L1 @ BD_C1 @ BD_R1 @ CHANGE-CELL DROP THEN
  BD_EDITS @ 1 > IF BD_K2 @ BD_L2 @ BD_C2 @ BD_R2 @ CHANGE-CELL DROP THEN ;
: BD-APPEARANCE
  BD_FRAME @ BD_LAST @ = 0= IF
    BD_FRAME @ DUP BD_LAST ! 80 * C000 + BG_PHASE_TABLE ! 1 BG_FORCE C! THEN ;
: BD-STEP
  BD-CHANGE BD-APPEARANCE
  BD_CX @ TARGETX ! BD_CY @ TARGETY ! ADVANCE-CAMERA STREAM PREPARE_STAGE_DIRTY
  BD_X @ BD_Y @ BG-BEGIN IF BD_BATCH @ DUP IF BG-PART DROP ELSE DROP THEN ELSE 0 BD_RESULT ! EXIT THEN
  SEND_STAGE BD-WAIT 0 QREADY C!   \ the stage picture has drawn them: BG-ARM asks for an empty list
  70 BG-PART IF BG-ARM ELSE 0 THEN DUP BD_RESULT !
  IF BD_JEWEL SEND_COMMIT BD-WAIT THEN
  0 BD_GO ! 1 BD_DONE +! BD_NEXT ;
: MAIN
  COLD 82 LEVEL-BANK BD_MAP 2A COLS C! 37 ROWS C!
  1A0 MAXX ! 2A1 MAXY ! 160 MAXLX ! 280 MAXLY !
  2 SPRITE_WINDOW 1+ C! 2 CHR_REGION C! FC CHR_REGION 1+ C!
  JEWEL_BASE SPRITE_BASE C! SETUP AREA-WINDOW-ON JEWEL_BANK SPRITE_CHR_NEXT 7 + C! TEST_HUD
  PACK_BANK BG_MAP_BANK C! C000 BG_PHASE_TABLE ! TEST_TILE_BASE BG_TILE_BASE !
  TEST_INDEX_BASE BG_INDEX_BASE ! TEST_DICT_BASE BG_DICT_BASE ! TEST_CHR_BASE BG_CHR_BASE C! 1 BG_PHASE_SHIFT C!
  BG-RESET -1 BD_SHOW_X ! -1 BD_SHOW_Y ! 0 BD_GO ! 0 BD_DONE ! 0 BD_COMMITS ! 30 BD_BATCH ! 0 BD_EDITS ! 0 BD_LAST ! 0 BD_FRAME !
  BG-INSTALL ['] BD_NMI NMI-HOOK! INIT_SCREEN BD-WAIT 1 ATOMIC !
  BEGIN BD_GO @ IF BD-STEP THEN AGAIN ;
DECIMAL
