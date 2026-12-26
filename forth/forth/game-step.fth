\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-step.fth: a step of the game, all but what must stay on the fixed side (game.fth). In bank 21.
HEX HIDE
CODE TAKE_PAD \ a short tap between two looks counts too
  lda IN
  eor #$FF
  pha
  lda PADRELEASED      \ let go and down again since the last step: up in this one, so that it goes down in the next
  and IN
  eor #$FF
  pha
  lda PADPRESSED
  ora PAD
  sta IN
  pla
  and IN
  sta IN
  pla
  and IN
  sta NEWDOWN
  rts
END-CODE
CODE REMEMBER \ before the hero's step
  lda BLINK
  beq b0
  bmi b0               \ the ghost hid him until the level ends
  dec BLINK
b0: lda MODE           \ the clock runs while he lives
  bne t0
  inc LTIME
  bne t0
  inc LTIME+1
t0:
  lda H_STATE
  sta OLDSTATE
  lda H_VY+1
  sta OLDVY
  lda H_HP
  sta OLDHP
  lda H_X
  sta OLDHX
  lda H_Y
  sta OLDHY
  lda #0
  sta GRIDMOVED
  rts
END-CODE
SHOW
CODE BUTTONS
  jsr TAKE_PAD
  lda IN
  and #$20
  beq up
  lda #$C0
up: ora BARRED
  and IN
  and #$C0
  sta BARRED
  lda #0
  sta PADPRESSED
  sta PADRELEASED
  sta PADREPEATED
  lda NEWDOWN
  and #$10
  beq nostart
  lda #0
  ldy PAUSED
  bne put
  lda #1               \ the picture stands still, while he dies, goes out, or in level 16
  ldy MODE
  bne put
  ldy HLEVEL
  cpy #16
  beq put
  lda #8               \ the page of pause.fth
  sta WISH
put: sta PAUSED
  sta M_PAUSE
nostart: lda PAUSED
  beq plays
  lsr a                \ SELECT makes a new cave, but only while the picture stands still
  bcc no
  lda NEWDOWN
  and #$20
  beq no
  lda #2
  sta WISH
no: lda IN             \ a button that goes down now is no news later. Bit 4 is not START: Select does not switch after a pause
  and #$EF
  sta IG_PREV
  eor BARRED
  sta H_PAD            \ nor for the hero: A held from here on is no jump
  rts
plays:
  lda IN
  eor BARRED
  sta HEROPAD
  jsr REMEMBER
  lda #$9C             \ RARE_STEP
  ldy #$EA
  jmp IG_FAR
END-CODE
HIDE
: WAY-OUT  HER_OUT LEAVES? IF MUSIC_STOP 1C EFFECT LEAVE-WITH THEN ;
CODE LAST_STEPS \ dead or on the way out
  lda MODE
  beq done
  dec MODETIME
  bne done
  cmp #1
  beq out
  lda #4
  sta WISH
  rts
out: lda #$FC          \ GOES_OUT
  ldy #$F6
  jmp IG_FAR
done: rts
END-CODE
CODE DIES \ his body still falls for two seconds; with the ankh he goes on, GB_REVIVE of game-beasts.fth
  lda MODE
  bne no
  lda H_DEAD
  beq no
  lda #$C3
  ldy #$D5
  jsr IG_FAR
  bcs no
  lda #2
  sta MODE
  lda #60
  sta MODETIME
no: rts
END-CODE
SHOW
HEX
CODE BEASTS_FAR \ levels 5-15: compiler/area-beasts.js
  lda AREA_NUMBER
  beq no
  cmp #4
  bcs no
  lda #$C3
  jmp IG_FAR
no: rts
END-CODE
CODE BEASTS_BEFORE
  ldy #$F6
  bne BEASTS_FAR
END-CODE
CODE BEASTS_FIRST \ and what lava does to creatures
  ldy #$E4
  bne BEASTS_FAR
END-CODE
CODE BEASTS_AFTER
  ldy #$F9
  bne BEASTS_FAR
END-CODE
DECIMAL
: GUN-BACK  IG_REMOVED C@ IF 11 KA_BANK19 THEN ; \ IG-CLEAN after MOBS-STEP: a shopkeeper has taken his shotgun up again, MGETGUN of mobs-shop.fth
HEX
CODE ICE_STRIKES \ levels 9-12: rays and waves hit the hero, AREA_BEFORE of area-cells.fth in bank 45
  lda #$AD
  ldy #$F3
  jmp IG_FAR
END-CODE
CODE CELLS_CHANGED \ bank 45 has changed cells: hero and things must look at the map again
  lda $7F75            \ ACHANGED
  beq no
  lda #1
  sta GRIDMOVED
  sta IG_DIRTY
no: rts
END-CODE
CODE SPURTS \ levels 5-8 and 13-15, before the things move, as their rolls follow these: spears and the blocks under the idol, AREA_BEFORE of area-cells.fth in
  lda AREA_NUMBER      \ bank 45. In levels 13-15 TR_STEP of game-smash.fth in bank 53 does that too: smash traps hurt him, the lava throws up magma, spears, smash traps move
  lsr a
  bcc no
  bne temple
  jsr ICE_STRIKES
cells: jmp CELLS_CHANGED
no: rts
temple: jsr traps
  jmp cells
traps: lda #$B5
  ldy #$FC
  jmp IG_FAR
END-CODE
CODE ICE_LAST \ levels 9-12: what he stood on melts or falls, once everything has moved. Bank 125: compiler/hero-later-bank.js
  lda AREA_NUMBER
  cmp #2
  bne warm
  lda #253
  ldy #249
  jmp IG_FAR
warm: cmp #1           \ levels 5-8: water runs out, plants fall. AREA_AFTER of area-cells.fth
  bne no
  lda #$AD
  ldy #$F9
  jsr IG_FAR
  jmp CELLS_CHANGED
no: rts
END-CODE
: STEP-WORLD
  MOVE-BLOCKS  BEGIN BLOCK-CHANGE WHILE CHANGE-CELL DROP REPEAT
  GRIDMOVED C@ IF BLOCKS-REBUILD THEN
  BEFORE-CREATURES  THROTTLE-STEP  ['] WAKE-OBJECTS WITH-LEVEL IG_REMOVED C@ GUN-BACK 64 AND IF ['] WAKE-OBJECTS WITH-LEVEL THEN WOKEN BEASTS_BEFORE MOBS-NEW
  IN C@ ITEM-GAME-ACTIONS AFTER-ACTIONS  SPURTS  TRAPS-STEP NEW-ARROWS  ITEM-GAME-MOTION
  AREA_NUMBER C@ 2 = IF ICE-BREAKS ICE-LOOSE ICE_STRIKES THEN  BEASTS_FIRST  MOBS-STEP BEASTS_AFTER GUN-BACK BEGIN WEB-MADE WHILE CHANGE-CELL DROP REPEAT ITEM-GAME-FOLLOW AFTER-CREATURES BAG_OUT
  BEGIN ALTAR-CHANGE WHILE CHANGE-CELL DROP REPEAT
  BEGIN WEB-CHANGE WHILE CHANGE-CELL DROP 1 GRIDMOVED C! REPEAT
  ICE_LAST ;
: STEP-RESULT
  MODE C@ 1 = 0= IF
    SPIKES? IF IMPALED THEN
    CRUSHED? IF SQUASHED THEN
    WAY-OUT
    NOISE DUP IF EFFECT ELSE DROP THEN
    OLDNOISE C@ DUP IF EFFECT ELSE DROP THEN
    GRIDMOVED C@ IF HERO-DIRTY 1 MDIRTY C! THEN
    DIES TALK-STEP
  THEN
  CLIMBS ANIMATE LAST_STEPS ;
: SECOND-HALF
  MODE C@ 1 = IF STEP-RESULT ELSE STEP-WORLD STEP-RESULT SHOW-CREATURES THEN ;
HEX
CODE TURN \ X = slot: OFACE, which of its pictures is on, if it has several
  lda OFL,x
  and #2
  bne have
  lda OTYPE,x
  and #$7F
  cmp #IT_DICE
  beq die
  ldy #15              \ pictures of 1/30 s: image_speed 0.2
  cmp #IT_FLARECRATE
  beq many
  iny                  \ 1
  cmp #IT_TELEPORTER
  beq many
  cmp #IT_FLARE-$80
  beq flare
  ldy #3               \ lamps that have fallen: no image_speed, so 1
  cmp #IT_FISHBONE-$80 \ the last four have a side or one picture
  bcs have
  cmp #IT_LAMPITEM-$80
  bcc have
many: sty GTMP
  inc OFACE,x
  lda OFACE,x
  cmp GTMP
  bcc have
  lda #0
  sta OFACE,x
have: rts
flare: jsr FX_FLARE
  ldy #20              \ 0.3 of two
  bne many
die: lda OVXH,x        \ it rolls while it is faster than 2 pixels a step, then until it lies. 0 lies, else the picture of the roll
  ldy OVXL,x
  jsr fast
  bcs roll
  lda OVYH,x
  ldy OVYL,x
  jsr fast
  bcs roll
  lda OVYL,x
  ora OVYH,x
  bne have
  sta OFACE,x
  rts
roll: inc OFACE,x
  lda OFACE,x
  cmp #7
  bcc have
  lda #1
  sta OFACE,x
  rts
fast: cmp #$80         \ carry set: more than 200 either way
  bcs back
  cmp #3
  bcs out
  cmp #2
  bne slow2
  cpy #1
out: rts
back: cmp #$FE
  bcs slow2
  sec
  rts
slow2: clc
  rts
END-CODE
CODE TURN_THINGS \ all that are near, before those in the dark and those without room among the sprites are left out: they go on too
  stx XSAVE
  lda PAUSED
  bne out
  lda HELD+1
  bne list
  ldx HELD
  jsr TURN
list: lda #0
  sta GI
l: ldy GI
  cpy SHOWN
  bcs out
  lda 0,y
  and #63
  tax
  jsr TURN
  inc GI
  bne l
out: ldx XSAVE
  rts
END-CODE
CODE DARKER \ wish 6 when the light is not as it should be. That and the page of START draw the level again, from a list kept here:
  lda WISH             \ what stands in the dark is still in it, as LIT_SEEN takes that out only when the picture is drawn
  beq light
  cmp #8
  bne done
  lda L_ENABLED        \ the page: in the dark they are out of it by now, but the list of the last step he played is kept
  beq list
done: rts
light: jsr DARK
  cmp L_ENABLED
  beq same
  lda #6
  sta WISH
  bne list
same: lsr a            \ a dark level: at every step
  bcc done
  lda PAUSED
  bne done
list: ldy HLEVEL        \ BL_KEPT overlaps the tall map in level 16
  cpy #16
  beq done
  ldy SHOWN
  sty BL_KEPT+48
  beq done
  dey
keep: lda 0,y
  sta BL_KEPT,y
  dey
  bpl keep
  iny
  tya
  rts
END-CODE
DECIMAL
