\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-levels.fth: what runs between levels, in bank 27: start, still pictures, a new level, status bar, wishes, game over.
HEX HIDE
CODE CLEAR-RAM \ all but the stacks and what COLD has set; no interrupt runs yet
  ldx #0
  txa
  sta WEB_LEVEL        \ power-on RAM cannot request a cave
  sta GEN_STATE
page: sta $0200,x
  sta $0400,x
  sta $0500,x
  sta $0600,x
  sta $0700,x
  inx
  bne page
  ldx #$20
three: sta $0300,x
  inx
  bne three
  ldx #$80
zero: sta 0,x
  inx
  cpx #$F0
  bne zero
  ldx #$80             \ the data stack is empty here
  rts
END-CODE
CODE POWER-UP \ the reset leaves the PPU off
  sei
  lda #0
  sta $5204
  rts
END-CODE
\ No word reads $2002 while the NMI is on: in the very moment the picture ends that would swallow the NMI, and a tick of the sound with it.
\ All write $2006 in pairs, so it needs no reset. INIT_SCREEN of the engine does read it, so WAIT-TICK goes before it.
CODE PALETTE \ then the PPU looks at the top left of page 0
  lda #$3F
  sta $2006
  ldy #0
  sty $2006
l: lda LEVEL_COLOURS,y
  sta $2007
  iny
  cpy #32
  bne l
  lda #$3F             \ away from the palette, or its colour would show
  sta $2006
  lda #0
  sta $2006
  sta $2006
  sta $2006
  sta $2005
  sta $2005
  rts
END-CODE
CODE PLAIN-MODE \ one name table with ExRAM, no split
  lda #0
  sta $5204
  sta $5105
  sta $5130
  lda #1
  sta $5104
  rts
END-CODE
CODE WHOLE-SPRITES \ the windows as they are at first, in one piece. Before COPY-SCREEN: the tiles of the background must be set last
  lda #0
  sta SPRITE_WINDOW
  lda #1
  sta $5101
  lda #SPRITE_TILES
  sta $5123
  lda #SPRITE_TILES+1
  sta $5127
  rts
END-CODE
: CURTAIN ( -- ) \ black, and the engine asleep
  0 LOADMASK !  1 LOADING !  WAIT-TICK WAIT-TICK ;
CODE STILL-SPRITES ( -- ) \ the notice and game-over screens have no sprites
  stx XSAVE
  lda #0
  sta TSHOWN
  sta OAMNEXT
  sta SAFEPIECE
  sta FACING
  sta GI
  jsr WINDOW_BEGIN
  ldx #0
  jmp HIDE_OAM_TAIL
END-CODE
: PICTURE ( n -- )
  WHOLE-SPRITES DUP COPY-SCREEN  DUP 3 = IF 3 MORE THEN  PALETTE PLAIN-MODE
  STILL-SPRITES  3 = IF 4 MORE THEN
  1E LOADMASK ! WAIT-TICK ;
CODE SIZES \ of the mines, for the engine
  stx GSAVE
  lda #42
  sta COLS
  lda #34
  sta ROWS
  ldx #7
l: lda most,x
  sta MAXX,x
  dex
  bpl l
  lda #0
  ldx #$2F
clear: sta $7DD0,x     \ what game-hero.fth remembers of the last level, but not LIFE
  cpx #$16
  bne n
  dex
n: dex
  bpl clear
  sta WASFAST
  sta FX_DUST
  sta BARRED
  ldx GSAVE
  rts
most: .byte $A0 1 $51 1 $60 1 $30 1   \ 416 337 352 304
END-CODE
CODE START-CELL ( -- x y ) \ middle of the entrance
  dex
  dex
  dex
  dex
  ldy #1
  jsr one
  inx
  inx
  ldy #0
  jsr one
  dex
  dex
  rts
one: lda HSTART,y
  sty TEMP
  ldy #0
  sty 1,x
  .rep 4
  asl a
  rol 1,x
  .end
  ora #8
  ldy TEMP
  sta 0,x
  rts
END-CODE
CODE FIND-HEADS \ the idol's and Kali's, which are too big for the background; hers is one of three
  stx GSAVE
  lda #<THINGS
  sta DEST
  lda #>THINGS
  sta DEST+1
l: ldy #0
  lda (DEST),y
  beq end
  ldx #0
  cmp #T_TIKIHEAD
  bne kali
  lda #F_TIKI
  bne put
kali: cmp #T_KALIHEAD
  bne next
  inx
  lda HEAD
three: sec
  sbc #3
  bcs three
  adc #F_KALI+3
put: sta HEADS_F,x
  iny
  lda (DEST),y
  sta HEADS_C,x
  iny
  lda (DEST),y
  sta HEADS_R,x
next: clc
  lda DEST
  adc #4
  sta DEST
  bcc l
  inc DEST+1
  bne l
end: ldx GSAVE
  rts
END-CODE
CODE NEW-LEVEL
  ldy #23              \ GAINED, LTIME, KILLS, LOOT
  lda #0
l: sta GAINED,y
  dey
  bpl l
  iny
  sty BLINK
  sty TSHOWN
  sty EFF_WAIT
  tya
  ldy #$33             \ and all behind it to EFF_YH
x: sta XCOUNTS,y
  dey
  bpl x
  rts
END-CODE
CODE NEW-GAME
  ldy #$5F
  lda #0
  sta KALI_DARK        \ the rooms of the scores and the title use DRAW-SPRITES too: DARKER must not wish for
  sta L_ENABLED        \ another light there
  sta BALLS            \ and in those rooms he is not chained to anything
  sta DEFILED          \ a new game starts with no altars destroyed
  sta H_GEAR_LO
  sta H_GEAR_HI
  sta HUD_RELICS
  sta KAPALA_BLOOD
  sta KILLSUM          \ and what totals.fth counts
  sta KILLSUM+1
  sta SAVESUM
  sta SAVESUM+1
  sta SHORTCUT
l: sta BOMBS,y
  dey
  bpl l
  lda #4
  sta LIFE
  sta BOMBS
  sta ROPES
  lda HHERO
  cmp #2
  bne clear
  sta LIFE             \ scrClearGlobals: the Tunnel Man starts with two hearts and no bombs or ropes
  lda #0
  sta BOMBS
  sta ROPES
clear: lda #0
  sta IG_ARROWS
  sta IG_ARROWS+1
  rts
END-CODE
CODE PICK-PALETTE \ PTR points to 32 bytes in the level's data bank during SETUP
  lda HFLAGS
  lsr a
  bcs dark
  ldy HFLAGS+1
  bne shop
  and #4
  bne altar
  ldy #$C5
  lda #0
  beq save
dark: lda #$40
  bne extra
altar: lda #$20
  bne extra
shop: lda #0
extra: ldy #$DB
save: sta PTR
  sty PTR+1
  rts
END-CODE
CODE HERO-COLOURS \ after SETUP, while rendering is off
  lda HHERO
  cmp #1
  beq damsel
  cmp #2
  bne done
  lda #$3F
  sta $2006
  lda #$11
  sta $2006
  ldy #0
ink: lda TUNNEL_INKS,y
  sta $2007
  iny
  cpy #3
  bne ink
  lda AREA_NUMBER
  cmp #2
  bne leave
  lda #$3F
  sta $2006
  lda #$19
  sta $2006
  lda #$2D
  sta $2007          \ ice keeps the saucer's blue at $3F1A
  bne leave
damsel:
  lda #$3F
  sta $2006
  lda #$1D
  sta $2006
  lda #$06
  sta $2007
  lda #$28
  sta $2007
  lda #$38
  sta $2007
leave:
  lda #$3F
  sta $2006
  lda #0
  sta $2006
  sta $2006
  sta $2006
done: rts
END-CODE
CODE BEASTS_INIT \ levels 5-15: compiler/area-beasts.js
  lda AREA_NUMBER
  beq no
  cmp #4
  bcs no
  lda #$C3
  ldy #$F3
  jmp IG_FAR
no: rts
END-CODE
: VIEW \ a finished level comes on the screen, with the hero in front of the entrance
  START_BANK MOBS_HOME C! \ words that map other banks come back to this one
  CURTAIN USE-LEVEL 0 REST_RASTER C!
  SIZES 3 AREA-WORK 1 AREA-WORK  PICK-PALETTE ['] SETUP WITH-LEVEL HERO-COLOURS 2 AREA-WORK NMI-ON  SIZES 3 AREA-WORK
  H_GEAR_LO @ START-CELL HERO-INIT  H_GEAR_LO !  LIFE C@ H_HP !  BLOCKS-START ALTAR-START
  POOL-INIT MOBS-INIT KNOWN-ONLY GHOST_GEMS_INIT BEASTS_INIT HERO-GEAR-SYNC
  BLOCKS-REBUILD TRAPS-INIT \ THROTTLE_ENABLED stays 0: with 1, those far away would skip steps after a late one
  0 IN C! CAMERA  TARGETX @ CAMX !  TARGETY @ CAMY !
  ['] WAKE-OBJECTS WITH-LEVEL IG-INIT BL_ON C@ ROCKWAS C!  AREA IG_AREA C!  HFLAGS C@ 1 AND KALI_DARK C!  SHOP-IN BAG-IN SETTLE CARRY-IN
  STATUS WAIT-TICK HLEVEL C@ 10 = IF 0 L_ENABLED C! ['] INIT_SCREEN 4 AREA-WORK ELSE SCREEN-IN THEN  REMEMBER ANIMATE
  SHOW-CREATURES  NEW-LEVEL  FIND-HEADS  TURN_THINGS
  L_ENABLED C@ IF KEEP_LIST THEN DRAW-SPRITES \ only in the dark: in level 16 the map lies there
  PADS PADS-CONSUME PAD C@ IN C!
  WAIT-TICK  SEND  0 LOADING !  WAIT-READY  1 ATOMIC !  COLD_BANK MOBS_HOME C! ;

\ --- wishes ---
CODE NEW_SEED \ steps by a constant and stirs in the time
  clc
  lda HEAD
  adc #$B1
  eor TICKS            \ the low half counts most: the high one only moves each roll
  sta HEAD
  lda HEAD+1
  adc #$79
  eor TICKS+1
  sta HEAD+1
  lda HEAD+2
  adc #$37
  eor TICKS
  sta HEAD+2
  lda HEAD+3
  adc #$9E
  eor TICKS+1
  sta HEAD+3
  rts
END-CODE
CODE NEW-CAVE
  lda WEB_LEVEL        \ a boot request already supplied HEAD and GEN_STATE
  beq normal
  cmp #$60
  bcs normal
  lda #WEB_PRACTICE
  sta WEB_LEVEL
  bne reset
normal: jsr NEW_SEED
  lda #0
  sta GEN_STATE
reset: lda #1
  sta HLEVEL
  lsr a
  sta HSTATE
  sta WANTED
  sta DEFILED
  sta KALI_FAVOR
  sta KALI_FAVOR+1
  sta KALI_GIFT
  sta KALI_SEEN
  rts
END-CODE
CODE SHORTCUT-LEVEL ( level or tutorial -- )
  lda 0,x
  inx
  inx
  cmp #WEB_TUTORIAL
  beq practice
  sta HLEVEL
  lda #1
  sta SHORTCUT
  lda #3
  bne wish
practice: lda #9
wish: sta WISH
  lda #0
  sta WISH+1
  rts
END-CODE
: START-SHORTCUT ( level -- )
  NEW-GAME NEW-CAVE SHORTCUT-LEVEL ;
CODE PRACTICE_LOAD_STATE
  lda #0
  sta HLEVEL
  lda #$FF
  sta PRACTICE_ZONE
  rts
END-CODE
: PRACTICE-MAP
  PRACTICE_FRESH C@ IF 4 SCORES THEN
  MINES-FLAGS PRACTICE_LOAD_STATE ['] TITLE_DOOR PRACTICE_BANK WITH-BANK ;
: GRANT ( wish -- )
  START_BANK MOBS_HOME C! CURTAIN
  DUP 1 = IF
    MUSIC_STOP 0 USE-AREA 1 BETWEEN  HLEVEL C@ 10 U< IF HLEVEL C@ 1 + HLEVEL C! ELSE NEW-CAVE THEN  NEW-MAP  2 BETWEEN
  ELSE DUP 9 = IF NEW-GAME NEW-CAVE PRACTICE-MAP
    ELSE DUP 2 = IF NEW-GAME NEW-CAVE THEN NEW-MAP THEN THEN
  DROP AREA-SOUND VIEW ;
CODE WEB-REQUEST ( -- destination | 0 ) \ bits 0-4: level or tutorial, bits 5-6: hero
  ldy #0
  lda WEB_LEVEL
  cmp #$60
  bcs done
  and #$1F
  beq done
  cmp #WEB_TUTORIAL+1
  bcs done
  tay
  lda WEB_LEVEL
  .rep 5
  lsr a
  .end
  sta HHERO
done:
  dex
  dex
  sty 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE WEB-NOTICE
  lda #WEB_READY
  sta WEB_LEVEL
  rts
END-CODE
CODE WEB-CLOSE
  lda #0
  sta WEB_LEVEL
  rts
END-CODE
: WAIT-START ( -- ) \ or a wish of a test or the browser
  FF OLDPAD C!  BEGIN WAIT-TICK PRESSED 90 AND WISH @ OR UNTIL ;
: WEB-RECORDS
  WEB_LEVEL C@ WEB_PRACTICE = IF 1 SCORES THEN ;
CODE TITLE_START_EVENT ( event -- event handled )
  dex
  dex
  ldy #0
  lda 2,x
  cmp #9
  beq practice
  cmp #1
  bne no
  lda PRACTICE_FRESH
  bne practice
  lda #2
  bne wish
practice: lda #9
wish: sta WISH
  iny
no: sty 0,x
  lda #0
  sta 1,x
  rts
END-CODE
: TITLES ( start -- ) \ the title room, with the scores behind their door, until a game begins. From the scores he comes back through their door
  WEB-RECORDS
  BEGIN 0 USE-AREA TITLE-ROOM DUP 2 = IF 0 USE-AREA 0 SCORES THEN DUP 6 = IF 0 USE-AREA 1 CREDITS THEN DUP 2 = OVER 6 = OR WHILE 2 = 1 AND REPEAT MUSIC_STOP
  WISH @ IF DROP ELSE
    WEB-RECORDS WEB-CLOSE
    TITLE_START_EVENT IF DROP ELSE 2 - 4 * 1+ START-SHORTCUT THEN
  THEN ;
: PRACTICE-TITLE
  0 WISH !  START_BANK MOBS_HOME C! CURTAIN MUSIC_STOP NEW-GAME
  1 HLEVEL C!  3 TITLES ;
: GAME-OVER
  START_BANK MOBS_HOME C! CURTAIN MUSIC_STOP 0 USE-AREA 2 SCORES 3 PICTURE WAIT-START \ his score is kept before anything is shown
  WISH @ 0= IF CURTAIN NEW-GAME 0 USE-AREA 0 SCORES 1 TITLES THEN ;

: THE-END \ Olmec's exit. The game is kept before the credits run
  START_BANK MOBS_HOME C! CURTAIN MUSIC_STOP 0 USE-AREA ENDING 0 USE-AREA 3 SCORES 0 USE-AREA 0 CREDITS
  WISH @ 0= IF NEW-GAME 0 USE-AREA 0 SCORES 1 TITLES THEN ;

CODE RESTORE-SPRITES \ take the list saved by DARKER, with its order and facing intact
  lda BL_KEPT+48
  sta SHOWN
  tay
  beq done
copy: dey
  lda BL_KEPT,y
  sta 0,y
  tya
  bne copy
done: rts
END-CODE
SHOW
: RELIGHT \ Kali has made it dark, or he is dead: black for a moment
  0 LOADMASK ! 1 LOADING ! WAIT-TICK SCREEN-IN
  0 OAMREADY C! RESTORE-SPRITES DRAW-SPRITES
  WAIT-TICK SEND 0 LOADING ! WAIT-READY 1 ATOMIC ! ;
: PAUSE-PAGE \ then wish 6 draws the level again, from the list that DARKER has kept, 2 makes a new cave
  START_BANK MOBS_HOME C! CURTAIN ['] TITLE_DOOR PAUSE_BANK WITH-BANK
  DUP 4 = IF DROP 0 WISH ! MUSIC_STOP NEW-GAME 0 USE-AREA 0 TITLES EXIT THEN
  2 = IF 2 ELSE 6 THEN WISH !  COLD_BANK MOBS_HOME C! ;
CODE PRACTICE_ROUTE
  lda HLEVEL
  bne done
  lda WISH
  cmp #4
  beq title
  cmp #1
  bne done
  lda H_X
  cmp #<PRACTICE_BACK_X
  bne mines
  lda H_X+1
  cmp #>PRACTICE_BACK_X
  beq title
mines: lda #2
  bne wish
title: lda #10
wish: sta WISH
done: rts
END-CODE
: FULFIL
  WISH @ 8 = IF PAUSE-PAGE THEN
  WISH @ 6 = IF 0 WISH ! RELIGHT EXIT THEN
  PRACTICE_ROUTE WISH @ A = IF PRACTICE-TITLE THEN
  BEGIN
  WISH @ 5 = IF 0 WISH ! THE-END THEN
  WISH @ 4 = IF 0 WISH ! GAME-OVER THEN
  WISH @ 0 WISH ! GRANT
  HLEVEL C@ 10 = WHILE 5 AREA-WORK REPEAT ; \ level 16 is played in its own bank, game-olmec.fth
\ The first seed is what RAM holds at power-on, not set by anyone on purpose, with the number of frames until START
\ stirred in: RAM is the same every time in many emulators, the moment of the button is not.
: START-GAME
  0 OLMEC_RASTER C! \ Olmec's raster hook is armed only by the last room
  POWER-UP COLD CLEAR-RAM START_BANK MOBS_HOME C! HOME  0 USE-AREA  0 HFLAGS C!
  0 HUDGO C!  0 TSHOWN C!  SOUND-ON  ['] EVERY-PICTURE NMI-HOOK!
  1 LOADING !   C500 PTR ! ['] SETUP WITH-LEVEL NMI-ON
  0 PICTURE  0 HHERO C!  NEW-GAME  1 SCORES  WEB-NOTICE  WAIT-START \ the notice comes first: the licence asks for it
  WEB-REQUEST DUP IF START-SHORTCUT EXIT THEN DROP
  WEB-CLOSE
  WISH @ 0= IF TICKS C@ HEAD 1+ C! THEN \ this moment counts too: the title room ends on every second frame only
  0 TITLES ;
DECIMAL
