\ game.fth: the mines to play. Caves are made on the console, the hero walks through them to the exit.
\ Title, levels, pictures between them, status bar, interrupt. START pauses, SELECT makes a new cave.
\ Built by forth/game.sh. Banks: compiler/game-bank.js.
\ A step of the game takes two pictures, 30 steps a second as in the original. First half: pad, hero, camera, new rows.
\ Second half: blocks, spikes, exit, sprites; then the engine shows all of it at once.
HEX
CODE HERO_LATER ( pad -- ) \ the hero of levels 5-16 in bank 121: compiler/hero-later-bank.js
  lda #$F9
  ldy #$FC
  jmp IG_FAR
END-CODE
: PLAY-STEP
  PADS BUTTONS
  PAUSED C@ MODE C@ 1 = OR 0= IF HEROPAD C@ SELECT_DATA AREA_NUMBER C@ IF HERO_LATER ELSE HERO-STEP THEN CAMERA THEN
  SELECT_DATA PREPARE_STAGE_DIRTY ADVANCE-CAMERA  LIGHT-PIECES LIGHT-STEP  STREAM MAY-WRITE SEND_STAGE
  PADS PAUSED C@ 0= IF SECOND-HALF THEN
  SAY_CHANGES DRAW-SPRITES
  WAIT-READY SELECT_DATA PREPARE_DIRTY PADS SEND_COMMIT
  WAIT-SPARE ;
: MAIN
  START_BANK MOBS_HOME C! HOME START-GAME  BEGIN WISH @ IF FULFIL THEN PLAY-STEP AGAIN ;
DECIMAL
