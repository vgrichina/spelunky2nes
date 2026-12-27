\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-play.fth: the parts of a step that do not look at the level's data, which SELECT_DATA of PLAY-STEP in game.fth puts in the place of this bank, 21.
HEX
CODE HERO_LATER ( pad -- ) \ the hero of levels 5-16 in bank 121: compiler/hero-later-bank.js
  lda #$F9
  ldy #$FC
  jmp IG_FAR
END-CODE
: HERO-PART
  PADS BUTTONS
  PAUSED C@ MODE C@ 1 = OR 0= IF HEROPAD C@ AREA_NUMBER C@ IF HERO_LATER ELSE ['] HERO-STEP WITH-LEVEL THEN CAMERA THEN ;
CODE REST-RASTER-STEP
  lda AREA_NUMBER
  bne done
  lda HFLAGS
  and #1
  bne done
  lda REST_RASTER
  bne work
  lda H_TIME
  and #7
  bne done
work:
  lda #$B7
  ldy #$FC
  jmp IG_FAR
done: rts
END-CODE
: REST-PART
  PADS PAUSED C@ 0= IF SECOND-HALF THEN
  SAY_CHANGES TURN_THINGS
  \ The pause page takes its saved sprite list after the raster actor is restored.
  PAUSED C@ IF REST-RASTER-STEP DARKER ELSE DARKER REST-RASTER-STEP THEN
  DRAW-SPRITES ;
DECIMAL
