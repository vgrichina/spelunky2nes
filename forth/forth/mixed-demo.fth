\ Integrated timing fixture: real hero, banked creatures, eight moving items,
\ real audio and full atomic camera/sprite publication. Generic geometric art.
HEX
VARIABLE MIX_START
VARIABLE MIX_OFFGRID
VARIABLE MIX_USUAL
VARIABLE MIX_FIRST_ITEM
VARIABLE MIX_STEPS
VARIABLE MIX_ITEM_STEPS
VARIABLE MIX_HERO_SLOT
VARIABLE MIX_POSE_EPOCH
VARIABLE MIX_BX
VARIABLE MIX_BY
CODE MIX_BANK
  lda #$98
  sta MAPPER_BANK
  sta $5116
  lda MIX_FIRST_ITEM
  jsr $DFFD
  jmp SELECT_DATA
END-CODE
CODE MIX_CREATE
  stx XS
  ldx MIX_FIRST_ITEM
loop: lda #$FE
  sta OTYPE,x
  lda #1
  sta OFL,x
  sta OFRAME,x
  lda #0
  sta OSTATUS,x
  sta OXH,x
  sta OYH,x
  sta OVXL,x
  sta OVYL,x
  lda #2
  sta OVXH,x
  lda #$FD
  sta OVYH,x
  lda #8
  sta OWIDTH,x
  sta OHEIGHT,x
  txa
  sec
  sbc #56
  asl a
  asl a
  asl a
  clc
  adc #56
  sta OXL,x
  lda #100
  sta OYL,x
  inx
  cpx #64
  bcc loop
  lda #$FD
  jsr ALLOC_OBJ
  stx MIX_HERO_SLOT
  lda #2
  sta OFRAME,x
  ldx XS
  rts
END-CODE
CODE MIX_REST
  stx XS
  ldx #44
loop: lda #$FE
  sta OTYPE,x
  lda #1
  sta OFL,x
  lda #8
  sta OWIDTH,x
  sta OHEIGHT,x
  lda #$B8
  sta OYL,x
  lda #0
  sta OXH,x
  sta OYH,x
  txa
  sec
  sbc #44
  cmp #6
  bcc col
  adc #1
col: clc
  adc #1
  sta CELLX
  .rep 4
  asl a
  .end
  sta OXL,x
  lda #11
  sta CELLY
  lda #13
  sta NEWLOOK
  jsr REST_PLACE_LOOK
  inx
  cpx #56
  bcc loop
  ldx XS
  rts
END-CODE
CODE MIX_FOCUS
  lda H_X
  sta FOCUSX
  lda H_X+1
  sta FOCUSX+1
  lda H_Y
  sta FOCUSY
  lda H_Y+1
  sta FOCUSY+1
  lda MIX_STEPS
  sta STEPS
  lda MIX_STEPS+1
  sta STEPS+1
  rts
END-CODE
CODE MIX_POSE
  stx XS
  ldx MIX_HERO_SLOT
  lda H_X
  sta OXL,x
  lda H_X+1
  sta OXH,x
  lda H_Y
  sta OYL,x
  lda H_Y+1
  sta OYH,x
  lda #0
  sta OFRAME,x
  lda CREATURE_EPOCH
  cmp MIX_POSE_EPOCH
  beq done
  sta MIX_POSE_EPOCH
  ldx #0
loop: lda OFL,x
  and #2
  beq next
  lda #2
  sta OFRAME,x
next: inx
  cpx #56
  bcc loop
done: ldx XS
  rts
END-CODE
: MIX-PROFILE
  9A ITEM_GRAVITY ! 800 ITEM_MAX_FALL ! 100 ITEM_BOUNCE_MIN ! 1A ITEM_STOP_SPEED !
  FCFC ITEM_OFFSET ! 201 ITEM_SIDE_RATIO ! 504 ITEM_TOP_RATIO !
  201 ITEM_BOUNCE_RATIO ! A03 ITEM_FRICTION_RATIO ! ;
: MIX-HERO PADS PAD C@ HERO-STEP H_X @ H_Y @ FOLLOW ;
: MIX-STREAM WAKE-REST PREPARE_STAGE_DIRTY PREPARE-STEP SEND_STAGE ;
: MIX-BLOCKS
  H_BLOCKS @ MIX_BX @ = H_BLOCKS 2 + @ MIX_BY @ = AND 0= IF
    H_BLOCKS @ MIX_BX ! H_BLOCKS 2 + @ MIX_BY ! BLOCKS-REBUILD 1 MDIRTY C!
  THEN ;
: MIX-CREATURES MIX-BLOCKS WAKE-OBJECTS MIX_FOCUS THROTTLE-STEP MOBS-STEP ;
: MIX-ITEMS H_TIME @ ITEM_TIME ! MIX_BANK 1 MIX_ITEM_STEPS +! ;
: MIX-DRAW MIX_POSE DRAW-OBJECTS ;
: MIX-WAIT BEGIN READY C@ 0= UNTIL ;
: MIX-COMMIT
  MIX-WAIT PREPARE_DIRTY PADS SEND_COMMIT MIX-WAIT 1 MIX_STEPS +! ;
: MIX-FRAME
  MIX-HERO MIX-STREAM MIX-CREATURES MIX-ITEMS MIX-DRAW MIX-COMMIT ;
: MAIN
  COLD 0 MIX_START ! 0 MIX_OFFGRID ! 0 MIX_STEPS ! 0 MIX_ITEM_STEPS !
  0 MIX_USUAL ! 38 MIX_FIRST_ITEM !
  2A COLS C! 22 ROWS C!
  1A0 MAXX ! 150 MAXY ! 160 MAXLX ! 130 MAXLY !
  FFFF MIX_START ! BEGIN MIX_START @ 1 = UNTIL
  0 LOADING ! 0 STARTED ! 82 LEVEL-BANK
  SOUND_INIT MUSIC_INIT SETUP C528 C@ IF SPRITE-WINDOW-ON THEN TEST_HUD
  POOL-INIT 1 THROTTLE_ENABLED C! 50 B4 HERO-INIT
  \ INIT_SCREEN publishes the pre-existing overlays, so no dirty records are needed.
  MIX_USUAL @ IF 3E MIX_FIRST_ITEM ! MIX_REST 0 QCOUNT C! 0 QHEAD C! 0 QTAIL C! THEN
  MIX_CREATE FF MIX_POSE_EPOCH C!
  MIX_OFFGRID @ H_BLOCKCOUNT C@ AND IF 3 H_BLOCKS +! HERO-DIRTY THEN
  H_BLOCKS @ MIX_BX ! H_BLOCKS 2 + @ MIX_BY ! BLOCKS-REBUILD
  82 MOBS_HOME ! 47 MRANDOM ! 259 MRANDOM 2 + ! MOBS-INIT
  MIX-PROFILE 85 FRAMEBANK C!
  H_X @ H_Y @ FOLLOW TARGETX @ CAMX ! TARGETY @ CAMY !
  ['] SOUND_TICK NMI-HOOK! C MUSIC_START
  INIT_SCREEN MIX-WAIT 1 ATOMIC ! 10 CAMSTEP !
  BEGIN MIX-FRAME AGAIN ;
DECIMAL
