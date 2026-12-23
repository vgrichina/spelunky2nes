\ Original geometric overlay mailbox. Two physical pictures per move.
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
  inc BD_COMMITS
  bne done
  inc BD_COMMITS+1
done: rts
END-CODE
CODE BD_MARKER
  lda #100
  sec
  sbc SHAKE_DELTA
  sta OAM
  lda #0
  sta OAM+1
  sta OAM+2
  lda #120
  sta OAM+3
  lda #128
  sec
  sbc SHAKE_DELTA
  sta OAM+4
  lda #0
  sta OAM+5
  lda #1
  sta OAM+6
  lda #176
  sta OAM+7
  \ One small geometric accent follows the body in front of its tiles.
  lda #$F8
  sta OAM+8
  lda BD_X
  clc
  adc #24
  sta OAM+11
  lda BD_X+1
  adc #0
  sta TEMP
  lda OAM+11
  sec
  sbc CAMX
  sta OAM+11
  lda TEMP
  sbc CAMX+1
  bne done
  lda BD_Y
  clc
  adc #47
  sta OAM+10
  lda BD_Y+1
  adc #0
  sta TEMP
  jsr SHAKE_Y
  sta PTR
  sty PTR+1
  lda OAM+10
  sec
  sbc PTR
  sta OAM+10
  lda TEMP
  sbc PTR+1
  bne done
  lda OAM+10
  cmp #23
  bcc done
  cmp #215
  bcs done
  sta OAM+8
  lda #0
  sta OAM+9
  lda #2
  sta OAM+10
done: lda #1
  sta OAMREADY
  rts
END-CODE
CODE BD_NEXT
  rts
END-CODE
: BD-WAIT BEGIN READY C@ 0= UNTIL ;
: BD-STEP
  BD_CX @ TARGETX ! BD_CY @ TARGETY ! ADVANCE-CAMERA STREAM
  BD_X @ BD_Y @ BG-BEGIN IF BD_BATCH @ DUP IF BG-PART DROP ELSE DROP THEN ELSE 0 BD_RESULT ! EXIT THEN
  SEND_STAGE BD-WAIT
  70 BG-PART IF BG-ARM ELSE 0 THEN DUP BD_RESULT !
  IF BD_MARKER SEND_COMMIT BD-WAIT THEN
  0 BD_GO ! 1 BD_DONE +! BD_NEXT ;
: MAIN
  COLD 82 LEVEL-BANK BD_MAP 2A COLS C! 37 ROWS C!
  1A0 MAXX ! 2A1 MAXY ! 160 MAXLX ! 280 MAXLY !
  2 SPRITE_WINDOW 1+ C! 2 CHR_REGION C! FC CHR_REGION 1+ C!
  50 SPRITE_BASE C! SETUP AREA-WINDOW-ON TEST_HUD
  D8 BG_MAP_BANK C! C000 BG_PHASE_TABLE ! TEST_TILE_BASE BG_TILE_BASE !
  TEST_INDEX_BASE BG_INDEX_BASE ! C100 BG_DICT_BASE ! 0 BG_CHR_BASE C! 0 BG_PHASE_SHIFT C!
  BG-RESET -1 BD_SHOW_X ! -1 BD_SHOW_Y ! 0 BD_GO ! 0 BD_DONE ! 0 BD_COMMITS ! 30 BD_BATCH !
  BG-INSTALL ['] BD_NMI NMI-HOOK! INIT_SCREEN BD-WAIT 1 ATOMIC !
  BEGIN BD_GO @ IF BD-STEP THEN AGAIN ;
DECIMAL
