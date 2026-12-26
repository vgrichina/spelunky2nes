\ game.fth: the mines to play. Caves are made on the console, the hero walks through them to the exit.
\ Title, levels, pictures between them, status bar, interrupt. START pauses (pause.fth), SELECT there makes a new cave.
\ Built by forth/game.sh. Banks: compiler/game-bank.js.
\ A step of the game takes two pictures, 30 steps a second as in the original. First half: pad, hero, camera, new rows.
\ Second half: blocks, spikes, exit, sprites; then the engine shows all of it at once.
HEX
CODE LIT-STAGE
  ldy #$F1
  lda L_ENABLED
  bne lit
  jmp PREPARE_STAGE_DIRTY
lit: jmp LIGHT_DOOR
END-CODE
CODE LIGHT-STEP ( pieces -- ) \ the light, if the level is dark, then the new rows
  lda 0,x
  sta LIGHT_GIVEN
  inx
  inx
  ldy #$EB
  lda L_ENABLED
  bne lit
  jmp STREAM
lit: jmp LIGHT_DOOR
END-CODE
CODE LIT-COMMIT
  lda QCOUNT
  bne work
  sta QREADY
  rts
work: ldy #$F4
  lda L_ENABLED
  bne lit
  jmp PREPARE_DIRTY
lit: lda L_RUNS         \ one vblank does not hold much light and changed cells too: then they go with the first half of the next step
  asl a
  adc L_TOTAL
  cmp #16
  bcc few
  lda #0
  sta QREADY
  rts
few: jmp LIGHT_DOOR
END-CODE
: PLAY-STEP
  HERO-PART
  SELECT_DATA LIT-STAGE ADVANCE-CAMERA  LIGHT-PIECES LIGHT-STEP  MAY-WRITE SEND_STAGE
  REST-PART
  WAIT-READY SELECT_DATA LIT-COMMIT PADS SEND_COMMIT
  WAIT-SPARE ;
: MAIN
  START_BANK MOBS_HOME C! HOME START-GAME  BEGIN WISH @ IF FULFIL THEN PLAY-STEP AGAIN ;
DECIMAL
