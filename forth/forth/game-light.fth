\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-light.fth: what gives light in a dark level, for the lighting of light.fth. Both are in the bank LIGHT_CODE at A000, made by
\ compiler/light-bank.js; their work space is PRG-RAM bank 2 at C000. Nothing at A000-BFFF of the game may be called from here.
\ oScreen.gml 225-299: circles of 96 around lamps, flares and flare crates, 32 around arrow traps, 64 the ghost; his own is 96 - 64 * darkness,
\ and the darkness is his way to the nearest light by 160, at most 0.9 (oLevel.gml 159-186, oPlayer1.gml 344-419).
\ Given up: his circle is 7 tiles at most and that of what flies 4, until it has lain still; then its light grows to 12.
\ Places are counted in 4 pixels here, so that a byte is enough. L_LAMPS and L_WANTED count in tiles of 8.
HEX
D1C0 CONSTANT LTYPE    \ per type: 1 flare, 2 flare crate, 3 explosion, 4 ghost, 5 lamp that has fallen, 6 gives none but is seen
D2C0 CONSTANT OBJN     \ per slot: its number among the lamps + 1
D300 CONSTANT LASTX    \ its tile
D340 CONSTANT LASTY
D380 CONSTANT STILL    \ steps in it
D3C0 CONSTANT S_KIND   \ per lamp: 0 none, 1 unborn thing, 2 thing, 3 terrain, 4 hanging lamp
                      \ For terrain, S_ID is its original cell kind
D3D0 CONSTANT S_ID
D3E0 CONSTANT M_OBJ    \ per moving light, 1 and 2: its slot + 1
D3E0 CONSTANT GWANT    \ lamps wait to grow or go
D3E3 CONSTANT GHOLD    \ for so many steps yet
D3E4 CONSTANT GSX
D3E5 CONSTANT GX4
D3E6 CONSTANT GY4
D3E7 CONSTANT HX4
D3E8 CONSTANT HY4
D3E9 CONSTANT GHALF
D3EA CONSTANT GPEN
D3EB CONSTANT GBEST
D3EC CONSTANT GDX
D3ED CONSTANT GMAX
D3EE CONSTANT GN
D3EF CONSTANT GN3
D3F0 CONSTANT GSTEP
D3F1 CONSTANT GOBJ
D3F2 CONSTANT GTYPE
D3F3 CONSTANT GSEEN
D3F4 CONSTANT GOUT
D3F6 CONSTANT G_LIGHT_SCAN
D3F7 CONSTANT G_MOVE_SLOT
D3F8 CONSTANT G_LAMP_SLOT
D3F9 CONSTANT G_LAMP_OFFSET
D3FA CONSTANT G_OBJECT_SLOT
D3FB CONSTANT G_SCAN_SOURCE
D3FC CONSTANT G_SLOT_KIND
D3FD CONSTANT G_COVERED
BL_STATE 1 + CONSTANT G_BL_X_HI
BL_STATE 2 + CONSTANT G_BL_Y_LO
BL_STATE 3 + CONSTANT G_BL_Y_HI
67A8 CONSTANT G_SPEARS
6717 CONSTANT G_SPEAR_STATE
66E7 CONSTANT G_SPEAR_COL
66FF CONSTANT G_SPEAR_ROW
OSOURCE CONSTANT G_SOURCE_IDS
LASTX CONSTANT G_LAST_X
LASTY CONSTANT G_LAST_Y
STILL CONSTANT G_STILL
OTYPE CONSTANT G_TYPES
L_ACTIVE 1 + CONSTANT G_ACTIVE_Y
L_ACTIVE 2 + CONSTANT G_ACTIVE_R
L_LAMPS 1 + CONSTANT G_LAMP_Y
L_LAMPS 2 + CONSTANT G_LAMP_R
HELD 1 + CONSTANT G_HELD_HI
L_WANTED 1 + CONSTANT G_WANTED_Y
L_WANTED 2 + CONSTANT G_WANTED_R
L_SETTLED 1 + CONSTANT G_SETTLED_1
L_SETTLED 2 + CONSTANT G_SETTLED_2
L_PENDING 1 + CONSTANT G_PENDING_1
L_PENDING 2 + CONSTANT G_PENDING_2
H_X 1 + CONSTANT G_HX_HI
H_Y 1 + CONSTANT G_HY_HI
C810 CONSTANT G_RADIUS_BY_DISTANCE
GPEN CONSTANT G_SCAN_PASS
THINGS CONSTANT G_THING_TABLE
LP CONSTANT G_LP_LOW
LP 1 + CONSTANT G_LP_HIGH
CODE GL_QUARTER \ A low, Y high byte: A = by 4
  sty L_TMP
  lsr L_TMP
  ror a
  lsr L_TMP
  ror a
  rts
END-CODE
CODE GL_AT \ X = slot: GX4, GY4 = its middle
  .fast THING-CENTRE r3-light-game.fth rts
END-CODE
CODE GL_WAY \ a light at GX4, GY4, GHALF from its middle to its side: is it the nearest? max + 3/8 min for the way
  .fast NEAREST-LIGHT r3-light-game.fth rts
END-CODE
CODE GL_DROP \ lamp GN gives no light any more
  .fast RELEASE-LAMP r3-light-game.fth rts
END-CODE
CODE GL_LAMPS
  .fast SCAN-LAMPS r3-light-game.fth rts
END-CODE
CODE GL_GROW \ Settle the object in GOBJ, with G_MOVE_SLOT zero for an unassigned disc.
  .fast GROW-LAMP r3-light-game.fth rts
END-CODE
CODE GL_THINGS \ flares, explosions, the ghost: two of them can move at a time
  .fast MOVE-OBJECT-LIGHTS r3-light-game.fth rts
END-CODE
CODE GL_FREE \ moving lights whose thing is gone, in his hand, or has become a lamp
  .fast FREE-MOVERS r3-light-game.fth rts
END-CODE
CODE GL_FIND \ all of it, then his own light
  .fast FIND-LIGHT r3-light-game.fth jmp restore
restore: ldx GSX
  rts
END-CODE
CODE GL_TURNS \ a lamp that grows is a ring of work at a time, and moving lights got next to nothing meanwhile: they left light behind
  .fast LIGHT-TURNS r3-light-game.fth rts
END-CODE
CODE LIT_STEP \ door: LIGHT_GIVEN = pieces of work
  lda PAUSED
  bne pause            \ the picture stands still
  lda MODE
  lsr a
  bcs pause            \ 1: he goes through the exit, and the list of what is drawn stays as it was
  stx GSX
  jsr GL_FIND
  jsr GL_TURNS
  dex
  dex
  lda LIGHT_GIVEN
  sta 0,x
  jsr LIGHT_UPDATE
pause: jmp STREAM
END-CODE
CODE GL_ADD
  .fast ADD-LAMP r3-light-game.fth rts
END-CODE
CODE GL_SCAN_CELLS
  .fast SCAN-CELLS r3-light-game.fth rts
END-CODE
CODE GL_LEVEL_ITEMS
  .fast SCAN-PLACED-ITEMS r3-light-game.fth rts
END-CODE

LIST: GL_LIST ( -- )
  GL_LEVEL_ITEMS
  0 G_SCAN_PASS C! GL_SCAN_CELLS
  AREA_NUMBER C@ 3 = IF
    1 G_SCAN_PASS C! GL_SCAN_CELLS
    2 G_SCAN_PASS C! GL_SCAN_CELLS
  THEN ;

CODE GL_SMASH_LIGHT \ a moving lit smash trap can use the second moving light once the items have chosen
  lda M_OBJ+2
  bne done
  sta L_WANTED+8
  ldx LOOSE
each: cpx H_BLOCKCOUNT
  bcs done
  lda BFALL,x
  cmp #$41
  beq lit
  inx
  bne each
lit: txa
  asl a
  asl a
  tax
  ldy H_BLOCKS+1,x
  lda H_BLOCKS,x
  jsr GL_QUARTER
  clc
  adc #2
  lsr a
  sta L_WANTED+6
  ldy H_BLOCKS+3,x
  lda H_BLOCKS+2,x
  jsr GL_QUARTER
  clc
  adc #2
  lsr a
  sta L_WANTED+7
  lda #4
  sta L_WANTED+8
done: rts
END-CODE
CODE GL_TABLES \ LOOK of the level, then our own tables. DIRTY is free while the picture is off
  lda #0
  sta QREADY
  lda #$DD             \ what is behind floors, with its mark
  ldx #3
  ldy DATA_BANK
  cpy #CITY_LEVEL_BANK
  beq quarters
  cpy #ICE_LEVEL_BANK
  bne backdrop
quarters: ldx #10    \ per-quadrant decoder and tables through DF7F
backdrop: jsr same
  lda #$C0
  ldx #20
  jsr same
  lda #>LIGHT_TABLES
  sta PTR+1
  ldx #LIGHT_CHUNKS
  lda #LIGHT_DATA
  jsr L_COPY_TABLES
  lda #>LIGHT_CODE_SRC  \ skip the live lighting state, including the saved data stack
  sta PTR+1
  lda #>LIGHT_CODE_DST
  sta DEST+1
  ldx #LIGHT_CODE_CHUNKS
  ldy #LIGHT_DATA
  jsr copy
  lda #<LIGHT_EXTRA_SRC
  sta PTR
  lda #>LIGHT_EXTRA_SRC
  sta PTR+1
  lda #<LIGHT_EXTRA_DST
  sta DEST
  lda #>LIGHT_EXTRA_DST
  sta DEST+1
  ldx #LIGHT_EXTRA_CHUNKS
  lda #LIGHT_DATA
  jmp L_COPY_TABLES
same: sta PTR+1
  sta DEST+1
  ldy DATA_BANK
copy: lda #0
  sta PTR
  sta DEST
  tya
  jmp L_COPY_TABLES
END-CODE
LIST: GL_BEGIN_EVENTS ( -- )
  GL_LIST GL_FIND LIGHT_RESET INIT_SCREEN ;

CODE LIT_BEGIN \ door: a dark level, or a level gets dark. The picture is off, the camera at its place
  stx GSX
  jsr L_DIMENSIONS
  bcc done
  jsr GL_TABLES
  ldx #0
  txa
clear: sta OBJN,x
  inx
  bne clear
  ldx #$23             \ not GSX
more: sta S_KIND,x
  dex
  bpl more
  jsr LIGHT_CLEAR_SOURCES
  lda #$FF
  sta L_SETTLED
  sta L_SETTLED+1
  sta L_SETTLED+2
  ldx #15
target: lda #0
  sta L_LAMP_TARGET,x
  dex
  bpl target
  sta L_ENABLED
  ldx GSX
  jsr GL_BEGIN_EVENTS
done: ldx GSX
  rts
END-CODE
CODE GL_CHECK_COVER
  .fast CHECK-COVER r3-light-game.fth rts
END-CODE
CODE GL_COVER
  .fast POINT-COVER r3-light-game.fth rts
END-CODE
CODE GL_SLOT_COVER
  .fast SLOT-COVER r3-light-game.fth rts
END-CODE
CODE LIT_SEEN \ Door: remove unlit objects, then mark hidden heads and spears.
  stx GSX
  .fast CULL-LIGHT r3-light-game.fth jmp restore
restore: ldx GSX
  rts
END-CODE
DECIMAL
