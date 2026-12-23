\ Combined tall map and opaque panel fixture. Both edits go through the
\ normal tall map entry before the stage picture. The banked dirty renderer
\ automatically clips tiles under the currently published panel.
HEX
8 BUFFER BD_EDITS
VARIABLE BD_EDIT_OK
CODE BD_EDIT_END
  rts
END-CODE
CODE BD_STREAM_END
  rts
END-CODE
CODE BD_DIRTY_END
  rts
END-CODE
CODE BD_FIRST_END
  rts
END-CODE
CODE BD_SECOND_START
  rts
END-CODE
CODE BD_SECOND_END
  rts
END-CODE
CODE BD_FINISH_START
  rts
END-CODE
\ Expand the four-byte mailbox record directly to the same five Forth
\ stack cells consumed by operation 3. No intermediate stack shuffling.
CODE BD-EDIT ( addr -- ok )
  lda 0,x
  sta PTR
  lda 1,x
  sta PTR+1
  .rep 8
  dex
  .end
  lda #0
  sta 1,x
  sta 3,x
  sta 5,x
  sta 7,x
  sta 9,x
  ldy #0
  lda (PTR),y
  sta 8,x
  iny
  lda (PTR),y
  sta 6,x
  iny
  lda (PTR),y
  sta 4,x
  iny
  lda (PTR),y
  sta 2,x
  lda #3
  sta 0,x
  jmp TALL_CALL
END-CODE
: BD-STEP
  BD_EDITS BD-EDIT BD_EDITS 4 + BD-EDIT AND BD_EDIT_OK ! BD_EDIT_END
  BD_CX @ TARGETX ! BD_CY @ TARGETY ! TEST_SHAKE_REQUEST ADVANCE-CAMERA 1 TALL-CALL BD_STREAM_END
  4 TALL-CALL BD_DIRTY_END
  BD_X @ BD_Y @ BG-BEGIN IF BD_BATCH @ DUP IF BG-PART DROP ELSE DROP THEN ELSE 0 BD_RESULT ! EXIT THEN
  SEND_STAGE BD_FIRST_END BD-WAIT
  BD_SECOND_START 0 QREADY C!
  70 BG-PART IF BG-ARM ELSE 0 THEN DUP BD_RESULT !
  IF BD_MARKER SEND_COMMIT BD_SECOND_END BD-WAIT THEN
  BD_FINISH_START 0 BD_GO ! 1 BD_DONE +! BD_NEXT ;
: MAIN
  COLD TEST_SHAKE_ORDERS 0 TEST_SHAKE ! 82 LEVEL-BANK 2A COLS C! 37 ROWS C! TR_MAP_TALL
  1A0 MAXX ! 2A1 MAXY ! 160 MAXLX ! 280 MAXLY !
  2 SPRITE_WINDOW 1+ C! 2 CHR_REGION C! FC CHR_REGION 1+ C!
  50 SPRITE_BASE C! SETUP AREA-WINDOW-ON TEST_HUD
  D8 BG_MAP_BANK C! C000 BG_PHASE_TABLE ! TEST_TILE_BASE BG_TILE_BASE !
  TEST_INDEX_BASE BG_INDEX_BASE ! C100 BG_DICT_BASE ! 0 BG_CHR_BASE C! 0 BG_PHASE_SHIFT C!
  BG-RESET -1 BD_SHOW_X ! -1 BD_SHOW_Y ! 0 BD_GO ! 0 BD_DONE ! 0 BD_COMMITS ! 28 BD_BATCH !
  BG-INSTALL ['] BD_NMI NMI-HOOK! 5 TALL-CALL 0 TALL-CALL BD-WAIT 1 ATOMIC !
  BEGIN BD_GO @ IF BD-STEP THEN AGAIN ;
DECIMAL
