\ Generic tall-room fixture. The host requests a 42- or 55-row room.
HEX
VARIABLE TR_ROWS
VARIABLE TR_ATOMIC
VARIABLE REQUEST
VARIABLE ACCEPTED
VARIABLE TR_GO
VARIABLE TR_DONE
CODE TR_START
  rts
END-CODE
CODE TR_EDIT_START
  rts
END-CODE
CODE TR_EDIT_END
  rts
END-CODE
CODE TR_STREAM_START
  rts
END-CODE
CODE TR_STREAM_END
  rts
END-CODE
CODE TR_DIRTY_START
  rts
END-CODE
CODE TR_DIRTY_END
  rts
END-CODE

\ Both source planes are in the synthetic fixture's level ROM. Copy
\ precisely ROWS*42 bytes into each chosen PRG-RAM plane.
CODE TR_COPY_DIRECT
  ldx $5206
  ldy #0
  cpx #0
  beq tail
page: lda (DEST),y
  sta (PTR),y
  iny
  bne page
  inc DEST+1
  inc PTR+1
  dex
  bne page
tail: cpy $5205
  beq done
  lda (DEST),y
  sta (PTR),y
  iny
  bne tail
done: rts
END-CODE
CODE TR_MAP_DIRECT
  stx XS
  lda MAPPER_BANK
  jsr RAM_ALIAS
  lda ROWS
  sta $5205
  lda #42
  sta $5206
  lda #0
  sta DEST
  sta PTR
  lda #$C6
  sta DEST+1
  lda #$60
  sta PTR+1
  jsr TR_COPY_DIRECT
  lda #0
  sta DEST
  lda #$10
  sta PTR
  lda #$D0
  sta DEST+1
  lda #$69
  sta PTR+1
  jsr TR_COPY_DIRECT
  ldx XS
  rts
END-CODE
\ TALL-LOADER-BEGIN
CODE TR_COPY_TALL
  ldx $5206
  ldy #0
  cpx #0
  beq tail
page: lda (DEST),y
  jsr TALL_WRITE
  iny
  bne page
  inc DEST+1
  inc PTR+1
  dex
  bne page
tail: cpy $5205
  beq done
  lda (DEST),y
  jsr TALL_WRITE
  iny
  bne tail
done: rts
END-CODE
CODE TR_MAP_TALL
  stx XS
  lda ROWS
  sta $5205
  lda #42
  sta $5206
  lda #0
  sta DEST
  sta PTR
  lda #$C6
  sta DEST+1
  lda #$C0
  sta PTR+1
  jsr TR_COPY_TALL
  lda #0
  sta DEST
  lda #$10
  sta PTR
  lda #$D0
  sta DEST+1
  lda #$C9
  sta PTR+1
  jsr TR_COPY_TALL
  ldx XS
  rts
END-CODE
\ TALL-LOADER-END

: TR-SET-MODE
  TR_ATOMIC @ IF 1 ATOMIC ! 10 CAMSTEP ! THEN ;
: TR-SEND
  ATOMIC @ IF
    SEND_STAGE BEGIN READY C@ 0= UNTIL
    0 QREADY C! SEND_COMMIT
  ELSE SEND THEN ;

: TR-DIRECT
  TR_MAP_DIRECT SETUP TEST_HUD INIT_SCREEN WAIT-NMI TR-SET-MODE
  BEGIN
    TR_EDIT_START
    REQUEST @ IF
      NEWKIND C@ NEWLOOK C@ CELLX C@ CELLY C@ CHANGE-CELL ACCEPTED !
      0 REQUEST !
    THEN
    TR_EDIT_END
    TR_STREAM_START TEST_SHAKE_REQUEST ADVANCE-CAMERA STREAM TR_STREAM_END
    TR_DIRTY_START ATOMIC @ IF PREPARE_STAGE_DIRTY ELSE PREPARE_DIRTY THEN TR_DIRTY_END
    TR-SEND
    1 TR_DONE +!
    WAIT-NMI
  AGAIN ;
\ TALL-LOOP-BEGIN
: TR-TALL
  TR_MAP_TALL SETUP TEST_HUD 0 TALL-CALL WAIT-NMI TR-SET-MODE
  BEGIN
    TR_EDIT_START
    REQUEST @ IF
      NEWKIND C@ NEWLOOK C@ CELLX C@ CELLY C@ 3 TALL-CALL ACCEPTED !
      0 REQUEST !
    THEN
    TR_EDIT_END
    TR_STREAM_START TEST_SHAKE_REQUEST ADVANCE-CAMERA 1 TALL-CALL TR_STREAM_END
    TR_DIRTY_START ATOMIC @ IF 4 ELSE 2 THEN TALL-CALL TR_DIRTY_END
    TR-SEND
    1 TR_DONE +!
    WAIT-NMI
  AGAIN ;
\ TALL-LOOP-END
: MAIN
  COLD TEST_SHAKE_ORDERS
  0 TR_ROWS ! 0 TR_ATOMIC ! 0 REQUEST ! 0 TR_DONE ! 0 TR_GO ! 0 TEST_SHAKE !
  TR_START
  BEGIN TR_GO @ UNTIL
  82 LEVEL-BANK
  2A COLS C! TR_ROWS C@ ROWS C!
  TR_ROWS @ 10 * DUP CF - MAXY ! F0 - MAXLY !
  1A0 MAXX ! 160 MAXLX !
  2A TR_ROWS @ U< IF TR-TALL ELSE TR-DIRECT THEN ;
DECIMAL
