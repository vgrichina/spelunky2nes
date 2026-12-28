\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Level 16's play loop and the adapter for the existing Olmec actor.
DECIMAL
CODE L-MIRROR-MAP
  ldy #15
  jmp OLMEC_DOOR
END-CODE

CODE L_INTRO_VIEW ( x -- x ) \ the actor's camera adds up to 32 pixels to the wake window
  lda 0,x
  cmp #64
  bcc half
  sbc #32
  bcs set
half: lsr a
set: sta LOGICX
  lda #0
  sta LOGICX+1
  lda #144
  sta LOGICY
  lda #1
  sta LOGICY+1
  rts
END-CODE

: L-FIGHT-INIT
  255 OL_SCAN_LOOSE C!
  255 HEND C! 400 LOGICY !
  304 496 OLMEC-INIT L-MIRROR-MAP L_MAKER OLMEC-MAKES L_GOLD_DROP OLMEC-GOLD
  L_RISER DUP IF OLMEC-WAKES ELSE DROP THEN
  L-LAVA-INIT
  217 BG_MAP_BANK C! L_TILE_BASE BG_TILE_BASE !
  L_ATTR_BASE BG_INDEX_BASE !
  1 BG_PHASE_SHIFT C! BG_RESET 1 OLMEC_RASTER C! ;

: L-CELL
  OLMEC-CELL IF CHANGE-CELL IF OLMEC-CELL-DONE THEN ELSE 2DROP 2DROP THEN ;

CODE L-WIN \ count the kill in this bank and open the door
  lda #40
  sta HEND
  lda #34
  sta HEND+1
  inc KILLSUM
  bne done
  inc KILLSUM+1
done: rts
END-CODE

CODE L_ROPE_WET \ rope end in slot X. Carry set in a lava cell below the surface line.
  lda OYH,x
  cmp #3                \ the first lava in this room begins at row 48
  bcc dry
  sta PTR
  lda OYL,x
  .rep 4
  lsr PTR
  ror a
  .end
  tay
  clc
  lda OXL,x
  adc #4
  pha
  lda OXH,x
  adc #0
  sta PTR
  pla
  .rep 4
  lsr PTR
  ror a
  .end
  jsr CELL_PTR
  bcc dry
  ldy #0
  lda (PTR),y
  cmp #IK_LAVA
  beq wet
  cmp #IK_LAVATOP
  beq surface
  cmp #IK_LAVASPURT
  bne dry
surface: lda OYL,x
  and #15
  beq dry
wet: sec
  rts
dry: clc
  rts
END-CODE

CODE L_FRAY \ same compact rope and timer as GB_FRAYS of the Temple
  lda OFRAME,x
  beq out
  jsr L_ROPE_WET
  bcc dry
  lda OTYPE,x
  cmp #IT_ROPEEND
  bne more
  lda #IT_ROPE
  sta OTYPE,x
  lda #8
  sta OSTATUS,x
more: jsr piece
  lda OFRAME,x
  beq lit
  jsr L_ROPE_WET
  bcs more
lit: lda #$86
  sta OANIM,x
  rts
dry: lda OANIM,x
  beq out
  cmp #$81
  bne count
  lda #$88
  sta OANIM,x
  bne piece
count: dec OANIM,x
  rts
piece: dec OFRAME,x
  sec
  lda OYL,x
  sbc #8
  sta OYL,x
  bcs same
  dec OYH,x
same: lda #1
  sta H_COL_DIRTY
out: rts
END-CODE

CODE L_ROPES
  lda H_ROPECOUNT
  beq done
  txa
  pha
  ldy IG_COUNT
  beq finish
loop: dey
  ldx IG_ORDER,y
  lda OTYPE,x
  cmp #IT_ROPEEND
  beq rope
  cmp #IT_ROPE
  bne next
rope: lda OSTATUS,x
  bmi next
  tya
  pha
  jsr L_FRAY
  pla
  tay
next: cpy #0
  bne loop
finish: pla
  tax
done: rts
END-CODE

: L-BOSS-STEP
  OLMEC-STEP L-LAVA-SPURTS OLMEC-BALLS L-MAGMA-STEP OLMEC-CRASH L_ROPES L-CELL L-CELL
  OLMEC-TOLD DUP 8 AND IF 59 MUSIC_START THEN
  16 AND IF L-WIN THEN ;

CODE L-BODY
  jsr OLMEC_LOOK          \ positions at $7210, picture number at $7214
  beq phase
  sta BG_FORCE
phase: lda $7214         \ phase descriptor at $C000 + 128 * picture
  lsr a
  tay
  lda #0
  ror a
  sta BG_PHASE_TABLE
  tya
  ora #$C0
  sta BG_PHASE_TABLE+1
  dex
  dex
  dex
  dex
  .rep 2
  lda $7210+I
  sta 2+I,x
  lda $7212+I
  sta I,x
  .end
  jsr BG_BEGIN
  lda 0,x
  beq done
  lda #112               \ replace BG_BEGIN's flag with BG_PART's tile limit
  sta 0,x
  lda #0
  sta 1,x
  jsr BG_PART
  lda 0,x
  beq done
  inx
  inx
  jsr BG_ARM
done: inx
  inx
  rts
END-CODE

HEX
5FA CONSTANT VINE_RESTORE_SLOT
5FB CONSTANT VINE_RESTORE_BANK
CODE L-VINES-WAIT
  lda $7214
  cmp #3
  beq accents
  bcs wait
  lda $7213
  cmp #1             \ only his waking stone is at this height
  bne wait
accents: lda #$FF
  sta VINE_RESTORE_SLOT
  jsr OLMEC_VINES
  jsr L_WAIT_SPARE
  ldy VINE_RESTORE_SLOT
  bmi done
  lda VINE_RESTORE_BANK
  sta SPRITE_CHR_NEXT,y
done: rts
wait: jmp L_WAIT_SPARE
END-CODE
DECIMAL

: L-STEP
  PADS BUTTONS
  PAUSED C@ MODE C@ 1 = OR 0= IF
    OLMEC-PUSH
    OLMEC-ASLEEP? IF 0 ELSE HEROPAD C@ THEN HERO_LATER CAMERA
    OLMEC-ASLEEP? IF
      OLMEC-CAMERA TARGETY !
      \ The scripted view includes a 32-pixel camera margin. Creatures use the view before that margin.
      L_RISER IF L_INTRO_VIEW THEN
      TARGETX !
    THEN
    \ He falls 10 pixels a step, and in the original the view goes with him. BG_ARM refuses his body only when two columns
    \ come in one step, so 10 is allowed when the picture has 8 or less to go sideways: one column at most.
    TARGETX @ CAMX @ - 8 + 17 U< IF 10 ELSE 8 THEN CAMSTEP !
  THEN
  \ Only TALL-CALL may advance the streamed rows and columns in this room.
  L_SYNC 4 TALL-CALL ADVANCE-CAMERA 1 TALL-CALL MAY-WRITE
  LATE C@ COLOUR_SCRATCH 35 + C! SEND_STAGE
  PADS PAUSED C@ 0= IF
    MODE C@ 1 = 0= IF OLMEC-CLOCK STEP-WORLD L_SYNC L-BOSS-STEP SHOW-CREATURES THEN
    STEP-RESULT
  THEN
  SAY_CHANGES TURN_THINGS DRAW-SPRITES
  WAIT-READY L_SYNC 0 QREADY C! L-BODY PADS SEND_COMMIT L-VINES-WAIT ;

: L-PLAY
  L_LOOT L-FIGHT-INIT
  BEGIN WISH @ 0= WHILE L-STEP REPEAT
  0 OLMEC_RASTER C!
  WISH @ 1 = IF 5 WISH ! THEN START_BANK MOBS_HOME C! ;

: OLMEC-GAME ( n -- )
  DUP 1 = IF L_TAKE THEN
  DUP 2 = IF L_GIVE L_NOBODY 5 TALL-CALL 0 TALL-CALL THEN
  3 = IF L-PLAY THEN ;
: MAIN HOME OLMEC-GAME ; \ for tools/cross.js
