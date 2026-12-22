\ game.fth: the first whole ROM. Caves made on the console, to look at; no hero to play yet.
\ START makes the next level, SELECT a new cave, the pad moves the camera, A or B faster.
\ Built by forth/game.sh, which gives the engine's NMI the name ENGINE_NMI. Banks: compiler/game-bank.js.
HEX
7AA0 CONSTANT HEAD     \ the generator's level head, CONTRACTS.md
HEAD 4 + CONSTANT HLEVEL
HEAD 5 + CONSTANT HSTATE
HEAD 6 + CONSTANT HHERO
HEAD 8 + CONSTANT HSTART
HEAD 20 + CONSTANT HFLAGS
VARIABLE LOADING       \ not 0: the NMI leaves the engine alone and only plays sound
VARIABLE MASK          \ while LOADING: what the NMI writes to 2001
VARIABLE TICKS         \ frames since power-on
VARIABLE WISH          \ 0 nothing, 1 next level, 2 new cave, 3 the level that HEAD asks for
VARIABLE OLDPAD
VARIABLE HX            \ of the hero on the screen
VARIABLE HY
VARIABLE GSAVE

\ --- interrupts ---
CODE NMI
  pha
  lda LOADING
  bne load
  lda #>back           \ the engine's own NMI first; its rti comes back here and lets the IRQ in
  pha
  lda #<back
  pha
  lda #0
  pha
  jmp ENGINE_NMI
load: lda MASK
  sta $2001
  lda #0
  sta $5204
back: txa
  pha
  tya
  pha
  jsr SOUND_TICK
  inc TICKS
  bne out
  inc TICKS+1
out: pla
  tay
  pla
  tax
  pla
  rti
END-CODE
CODE WAIT-TICK
  lda TICKS
loop: cmp TICKS
  beq loop
  rts
END-CODE
CODE CLEAR-RAM \ all but the stacks and what COLD has set; no interrupt runs yet
  ldx #0
  txa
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
CODE NMI-ON
  lda #$A0
  sta STARTED
  sta $2000
  rts
END-CODE
CODE POWER-UP \ the reset leaves the PPU off
  sei
  lda #0
  sta $5204
  rts
END-CODE

\ --- whole pictures: notice 0, title 1, transition 2, game over 3 ---
CODE COPY-SCREEN ( n -- ) \ bank SCREEN-BANK is at C000, the screen is off
  lda 0,x
  clc
  adc #SCREEN_TILES
  pha
  lda 0,x
  asl a
  asl a
  asl a
  ora #$C0
  sta PTR+1
  lda #0
  sta PTR
  sta $5105
  lda #2
  sta $5104
  inx
  inx
  stx GSAVE
  lda $2002
  lda #$20
  sta $2006
  ldy #0
  sty $2006
  ldx #4
name: lda (PTR),y
  sta $2007
  iny
  bne name
  inc PTR+1
  dex
  bne name
  lda #0
  sta DEST
  lda #$5C
  sta DEST+1
  ldx #4
extra: lda (PTR),y
  sta (DEST),y
  iny
  bne extra
  inc PTR+1
  inc DEST+1
  dex
  bne extra
  pla                  \ the first tiles of line 0 come before the MMC5 looks into ExRAM
  sta $512B
  ldx GSAVE
  rts
END-CODE
CODE PALETTE \ from C500 of the bank at C000; then the PPU looks at the top left of page 0
  lda $2002
  lda #$3F
  sta $2006
  ldy #0
  sty $2006
l: lda $C500,y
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
  sta $5101
  rts
END-CODE
: CURTAIN ( -- ) \ black, and the engine asleep
  0 MASK !  1 LOADING !  WAIT-TICK WAIT-TICK ;
: PICTURE ( n -- )
  SCREEN-BANK SOUND_BANK COPY-SCREEN
  LIGHT-BANK SOUND_BANK PALETTE PLAIN-MODE
  A MASK ! WAIT-TICK ;

\ --- a level ---
CODE IRQ-ON
  cli
  rts
END-CODE
CODE MAKE-LEVEL \ from the first 7 bytes of HEAD. Destroys 90-CC, so the engine must be asleep
  lda #GEN_BANK1
  sta SOUND_BANK_SHADOW
  sta $5116
  jsr $DFFA            \ way through the rooms
  lda #GEN_BANK2
  sta SOUND_BANK_SHADOW
  sta $5116
  jsr $DFFD            \ rooms
  lda #GEN_BANK1
  sta SOUND_BANK_SHADOW
  sta $5116
  jmp $DFFD            \ inhabitants, edges
END-CODE
CODE RESTING \ things that lie still become part of the background, if the cell is empty; the first one shows
  stx GSAVE
  lda #<THINGS
  sta DEST
  lda #>THINGS
  sta DEST+1
next: ldy #0
  lda (DEST),y
  beq end
  tax
  lda $D700,x          \ its look
  beq skip
  sta TEMP
  cpx #T_DICE
  bne cell
  ldy #3               \ dice show 1-6
  clc
  adc (DEST),y
  sec
  sbc #1
  sta TEMP
cell: ldy #2
  lda (DEST),y
  sta $5205
  lda COLS
  sta $5206
  dey
  lda $5205
  clc
  adc (DEST),y
  sta PTR
  lda $5206
  adc #>KIND
  sta PTR+1
  ldy #0
  lda (PTR),y
  bne skip
  lda PTR
  clc
  adc #$10
  sta PTR
  lda PTR+1
  adc #9
  sta PTR+1
  lda (PTR),y
  cmp #L_BLOCKS        \ no longer a plain wall or picture: an earlier thing
  bcs skip
  lda TEMP
  sta (PTR),y
skip: clc
  lda DEST
  adc #4
  sta DEST
  bcc next
  inc DEST+1
  bne next
end: ldx GSAVE
  rts
END-CODE
CODE SHOW-LEVEL \ like the engine's INIT_SCREEN, but with the camera anywhere
  stx GSAVE
  ldx #2
axis: lda CAMX+1,x
  sta TEMP
  lda CAMX,x
  lsr TEMP
  ror a
  lsr TEMP
  ror a
  lsr TEMP
  ror a
  pha
  dex
  dex
  bpl axis
  pla
  sta CTILE
  pla
  sta RTILE
  jsr MOD30
  sta R30
  lda #32
  sta COLLEFT
l: lda CTILE
  clc
  adc COLLEFT
  jsr LOAD_COL
  jsr PUT_COL
  dec COLLEFT
  bne l
  lda #0
  sta PEND
  jsr SCROLL_REGS
  ldx GSAVE
  rts
END-CODE

\ --- status bar: lines 8-23 of page 1 ---
CODE HUD-ON ( addr -- ) \ PPU address
  lda #$55
  sta $5105
  lda $2002
  lda 1,x
  sta $2006
  lda 0,x
  sta $2006
  inx
  inx
  rts
END-CODE
CODE HUD-OFF
  lda #0
  sta $5105
  rts
END-CODE
: PUT     ( c -- ) 2007 C! ;
: SAY     ( a u -- ) FOR COUNT PUT NEXT DROP ;
: DIGIT.  ( n -- ) F AND DUP A U< IF 30 ELSE 37 THEN + PUT ;
CODE HIGH4 ( c -- n )
  lda 0,x
  lsr a
  lsr a
  lsr a
  lsr a
  sta 0,x
  rts
END-CODE
: BYTE.   ( c -- ) DUP HIGH4 DIGIT. DIGIT. ;
: STATUS
  23C0 HUD-ON  8 FOR AA PUT NEXT               \ the palette with white
  2000 HUD-ON  80 FOR 20 PUT NEXT               \ tile 0 is an icon
  2022 HUD-ON  S" LEVEL " SAY  HLEVEL C@ DIGIT.
  S"   SEED " SAY  HEAD 3 + C@ BYTE.  HEAD 2 + C@ BYTE.  HEAD 1 + C@ BYTE.  HEAD C@ BYTE.
  HFLAGS C@ 1 AND IF S"   DARK" SAY THEN
  2042 HUD-ON  S" START NEXT  SELECT NEW CAVE" SAY
  HUD-OFF ;

\ --- the hero, who only stands there ---
CODE HERO \ whole pieces that would leave the playfield are left out, as the engine does it
  stx GSAVE
  ldx #0
l: lda HERO_PIECES,x
  ldy #0
  cmp #0
  bpl a1
  dey
a1: clc
  adc HY
  sta TEMP
  tya
  adc HY+1
  bne hide
  lda TEMP
  cmp #23
  bcc hide
  cmp #215
  bcs hide
  sta OAM,x
  lda HERO_PIECES+1,x
  sta OAM+1,x
  lda HERO_PIECES+2,x
  sta OAM+2,x
  lda HERO_PIECES+3,x
  ldy #0
  cmp #0
  bpl a2
  dey
a2: clc
  adc HX
  sta OAM+3,x
  tya
  adc HX+1
  beq next
hide: lda #$F8
  sta OAM,x
next: inx
  inx
  inx
  inx
  cpx #HERO_SIZE
  bcc l
  lda #1
  sta OAMREADY
  ldx GSAVE
  rts
END-CODE
: CELLS16 ( n -- n ) 10 * 8 + ;
: PLACE-HERO
  HSTART C@ CELLS16 CAMX @ - HX !
  HSTART 1 + C@ CELLS16 17 + CAMY @ - HY !  HERO ;

: SPRITE-TILES  SPRITE_TILES 5123 C!  SPRITE_TILES 1 + 5127 C! ;
: BANK     ( -- bank ) HFLAGS C@ 1 AND IF DARK-BANK ELSE LIGHT-BANK THEN ;
: VIEW \ a finished level comes on the screen
  CURTAIN  BANK SOUND_BANK
  2A COLS C!  22 ROWS C!  RESTING
  SETUP SPRITE-TILES NMI-ON
  2A COLS C!  22 ROWS C!
  1A0 MAXX !  150 MAXY !  160 MAXLX !  130 MAXLY !
  HSTART C@ CELLS16  HSTART 1 + C@ CELLS16  FOLLOW
  TARGETX @ CAMX !  TARGETY @ CAMY !
  STATUS SHOW-LEVEL PLACE-HERO
  WAIT-TICK  SEND  IRQ-ON  0 LOADING ! ;

\ --- wishes ---
CODE NEW-SEED \ steps by a constant and stirs in the time
  clc
  lda HEAD
  adc #$B1
  sta HEAD
  lda HEAD+1
  adc #$79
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
: NEW-CAVE  NEW-SEED  1 HLEVEL C!  0 HSTATE C!  0 HHERO C! ;
: GRANT ( wish -- )
  CURTAIN
  DUP 1 = IF
    HLEVEL C@ 4 U< IF 2 PICTURE  HLEVEL C@ 1 + HLEVEL C! ELSE NEW-CAVE THEN
  THEN
  2 = IF NEW-CAVE THEN
  MAKE-LEVEL VIEW ;

: PRESSED ( -- bits ) \ buttons that went down since the last look
  PADS PAD C@ OLDPAD C@ OVER OLDPAD C!  FF SWAP - AND ;
: SPEED   ( -- n ) PAD C@ C0 AND IF 8 ELSE 4 THEN ;
: LOOK-AROUND
  PAD C@ 1 AND IF SPEED TARGETX +! THEN
  PAD C@ 2 AND IF 0 SPEED - TARGETX +! THEN
  PAD C@ 4 AND IF SPEED TARGETY +! THEN
  PAD C@ 8 AND IF 0 SPEED - TARGETY +! THEN
  TARGETX @ 0 MAX MAXX @ MIN TARGETX !
  TARGETY @ 0 MAX MAXY @ MIN TARGETY ! ;
: BUTTONS
  PRESSED DUP 10 AND IF 1 WISH ! THEN  20 AND IF 2 WISH ! THEN ;
: MAIN
  POWER-UP COLD CLEAR-RAM
  SOUND_INIT MUSIC_INIT
  1 LOADING !  SETUP NMI-ON
  0 PICTURE  TITLE-SONG MUSIC_START
  FF OLDPAD C!
  BEGIN WAIT-TICK PRESSED 10 AND WISH @ OR UNTIL
  WISH @ 0= IF NEW-CAVE THEN  0 WISH !
  CAVE-SONG MUSIC_START
  3 GRANT
  BEGIN
    WAIT-NMI
    WISH @ IF WISH @ 0 WISH ! GRANT ELSE
      BUTTONS LOOK-AROUND PREPARE PLACE-HERO SEND
    THEN
  AGAIN ;
DECIMAL
