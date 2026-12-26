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
  lda PAUSED
  eor #1
  sta PAUSED
  sta M_PAUSE
nostart: lda NEWDOWN  \ SELECT makes a new cave, but only while the game is paused
  and #$20
  beq noselect
  lda PAUSED
  beq noselect
  lda #2
  sta WISH
noselect: lda PAUSED
  bne no
  lda IN
  eor BARRED
  sta HEROPAD
  jsr REMEMBER
  lda #$9C             \ RARE_STEP
  ldy #$EA
  jmp IG_FAR
no: lda IN             \ a button that goes down now is no news later. Bit 4 is not START: Select does not switch after a pause
  and #$EF
  sta IG_PREV
  rts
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
out: sta WISH
  lda H_HP
  sta LIFE
  lda HSTATE           \ bit 4: he has killed a shopkeeper, bit 5: a thief. After some levels they forget that
  and #$CF
  ldy IG_MURDER
  beq m
  ora #$10
m: ldy IG_THIEF
  beq t
  dey
  beq t
  ora #$20
t: sta HSTATE
  sty WANTED
done: rts
END-CODE
CODE DIES \ his body still falls for two seconds
  lda MODE
  bne no
  lda H_DEAD
  beq no
  lda #2
  sta MODE
  lda #60
  sta MODETIME
no: rts
END-CODE
SHOW
DECIMAL
: GUN-BACK  IG_REMOVED C@ IF 11 KA_BANK19 THEN ; \ IG-CLEAN after MOBS-STEP: a shopkeeper has taken his shotgun up again, MGETGUN of mobs-shop.fth
HEX
CODE THIN_ICE \ levels 9-12: what he stood on melts, once everything has moved. Bank 122: compiler/hero-later-bank.js
  lda #250
  ldy #240
  jmp IG_FAR
END-CODE
: SECOND-HALF
  MODE C@ 1 = 0= IF
    MOVE-BLOCKS  BEGIN BLOCK-CHANGE WHILE CHANGE-CELL DROP REPEAT
    GRIDMOVED C@ IF BLOCKS-REBUILD THEN
    BEFORE-CREATURES  THROTTLE-STEP  ['] WAKE-OBJECTS WITH-LEVEL IG_REMOVED C@ GUN-BACK 64 AND IF ['] WAKE-OBJECTS WITH-LEVEL THEN WOKEN MOBS-NEW
    IN C@ ITEM-GAME-ACTIONS AFTER-ACTIONS  TRAPS-STEP NEW-ARROWS  ITEM-GAME-MOTION
    MOBS-STEP GUN-BACK BEGIN WEB-MADE WHILE CHANGE-CELL DROP REPEAT ITEM-GAME-FOLLOW AFTER-CREATURES BAG_OUT SHOW-CREATURES
    BEGIN ALTAR-CHANGE WHILE CHANGE-CELL DROP REPEAT
    BEGIN WEB-CHANGE WHILE CHANGE-CELL DROP 1 GRIDMOVED C! REPEAT
    AREA_NUMBER C@ 2 = IF THIN_ICE THEN
    SPIKES? IF IMPALED THEN
    CRUSHED? IF SQUASHED THEN
    WAY-OUT
    NOISE DUP IF EFFECT ELSE DROP THEN
    OLDNOISE C@ DUP IF EFFECT ELSE DROP THEN
    GRIDMOVED C@ IF HERO-DIRTY 1 MDIRTY C! THEN
    DIES TALK-STEP
  THEN
  ANIMATE LAST_STEPS ;
DECIMAL
