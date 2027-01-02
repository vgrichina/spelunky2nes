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
CODE GL_QUARTER \ A low, Y high byte: A = by 4
  sty L_TMP
  lsr L_TMP
  ror a
  lsr L_TMP
  ror a
  rts
END-CODE
CODE GL_AT \ X = slot: GX4, GY4 = its middle
  lda OXL,x
  ldy OXH,x
  jsr GL_QUARTER
  sta GX4
  lda OYL,x
  ldy OYH,x
  jsr GL_QUARTER
  sta GY4
  lda OFL,x
  and #2
  beq thing            \ a creature's place is its corner
  ldy OTYPE,x
  cpy #$E3           \ the ghost
  bne small
  asl a
small: tay
  clc
  adc GX4
  sta GX4
  tya
  adc GY4              \ no carry: 168 at most
  sta GY4
done: rts
thing: lda OTYPE,x
  cmp #IT_LAMPITEM
  bne done
  dec GY4              \ 4 above it
  rts
END-CODE
CODE GL_WAY \ a light at GX4, GY4, GHALF from its middle to its side: is it the nearest? max + 3/8 min for the way
  lda GX4
  sec
  sbc HX4
  bcs right
  eor #$FF
  adc #1
right: clc
  sbc GHALF
  bcs x
  lda #0
x: sta GDX
  lda GY4
  sec
  sbc HY4
  bcs below
  eor #$FF
  adc #1
below: sec
  sbc GHALF
  bcc level
  sbc #2
  bcs y
level: lda #0
y: cmp GDX
  bcs high
  tay
  lda GDX
  sty GDX
high: sta GMAX
  lda GDX
  lsr a
  lsr a
  sta GDX
  lsr a
  clc
  adc GDX
  adc GMAX
  bcs far
  adc GPEN
  bcs far
  cmp GBEST
  bcs far
  sta GBEST
far: rts
END-CODE
CODE GL_DROP \ lamp GN gives no light any more
  ldy GN
  lda S_KIND,y
  cmp #2
  bne none
  ldx S_ID,y
  lda #0
  sta OBJN,x
  sta STILL,x
none: lda #0
  sta S_KIND,y
  ldx L_ENABLED
  bne on
  ldx GN3
  sta L_LAMPS+2,x
on: ldx L_LAMP_TARGET,y
  beq done
  sta L_LAMP_TARGET,y
  lda #1
  sta L_STATIC_PENDING
  ldx L_LAMP_LINK,y
  bmi done
  lda #$FF
  sta L_SETTLED,x
  sta L_LAMP_LINK,y
done: rts
END-CODE
CODE GL_CELL \ A = tile row, Y = tile column: A = kind of the cell
  sty L_TMP
  tay
  lda L_LOOK_LO,y
  sec
  sbc #<LOOK-KIND
  sta PTR
  lda L_LOOK_HI,y
  sbc #>LOOK-KIND
  sta PTR+1
  lda L_TMP
  lsr a
  tay
  lda (PTR),y
  rts
END-CODE
CODE GL_LAMPS \ which of the lamps are still there, and how far from him
  lda #0
  sta GN
  sta GN3
loop: ldy GN
  cpy L_LAMP_COUNT
  bcc one
  rts
one: ldx GN3
  lda L_LAMPS,x
  asl a
  sta GX4
  lda L_LAMPS+1,x
  asl a
  sta GY4
  lda #2
  sta GHALF
  lda #0
  sta GPEN
  lda S_KIND,y
  beq skip
  cmp #2
  beq thing
  bcs cell
  ldx S_ID,y
  lda CREATED,x
  beq there
  ldx #63
find: lda OTYPE,x
  cmp #IT_FLARECRATE
  bne no
  lda OSOURCE,x
  cmp S_ID,y
  beq found
no: dex
  bpl find
gone: jsr GL_DROP
skip: jmp next
found: txa
  sta S_ID,y
  lda #2
  sta S_KIND,y
  iny
  tya
  sta OBJN,x
  bne there
thing: ldx S_ID,y
  cpx HELD
  bne loose
  lda HELD+1
  beq gone
loose: ldy OTYPE,x
  lda LTYPE,y
  beq gone
  jsr GL_AT
  ldx GN3
  lda GX4
  lsr a
  cmp L_LAMPS,x
  bne gone
  lda GY4
  lsr a
  cmp L_LAMPS+1,x
  bne gone
  beq there
cell: tax
  lda GSTEP            \ one a step
  and #15
  cmp GN
  bne sure
  txa
  pha
  ldy GN3
  lda L_LAMPS+1,y
  cpx #4
  bne trap
  sbc #2               \ the ceiling over it
trap: ldx L_LAMPS,y
  pha
  txa
  tay
  pla
  jsr GL_CELL
  tay
  pla
  tax
  cpx #4
  bne terrain
  tya
  bne there
goes: beq gone
terrain: tya
  ldy GN
  cmp S_ID,y
  bne goes2
sure: cpx #3
  bne there
  ldy GN
  lda S_ID,y
  cmp #GL_LAVA
  beq there
  cmp #GL_SPURT
  beq there
  lda #12
  sta GPEN
there: jsr GL_WAY
next: inc GN
  lda GN3
  clc
  adc #3
  sta GN3
  jmp loop
goes2: jmp gone
END-CODE
CODE GL_GROW \ GOBJ lies still at LASTX, LASTY: it becomes a lamp, Y = its moving light or 0
  sty GN
  ldy #0
  ldx #0
scan: cpy L_LAMP_COUNT
  bcs new
  lda L_LAMPS+2,x
  ora L_LAMP_TARGET,y
  ora S_KIND,y
  bne used
  lda L_BUSY
  cmp #2
  bne free
  cpy L_SLOT_P
  bne free
used: iny
  inx
  inx
  inx
  bne scan
new: cpy #16
  bcs full
  inc L_LAMP_COUNT
  txa
  adc #3               \ no carry after the bcs
  sta L_TEST_N
free: lda #0
  sta L_LAMPS+2,x
  stx GN3
  ldx GOBJ
  iny
  tya
  dey
  sta OBJN,x
  txa
  sta S_ID,y
  lda #2
  sta S_KIND,y
  lda LASTX,x
  pha
  lda LASTY,x
  ldx GN3
  sta L_LAMPS+1,x
  pla
  sta L_LAMPS,x
  lda #12
  sta L_LAMP_TARGET,y
  lda #1
  sta L_STATIC_PENDING
  lda #$FF
  ldx GN
  beq link
  tya
  sta L_SETTLED,x
  txa
link: sta L_LAMP_LINK,y
full: rts
END-CODE
CODE GL_SETTLE \ A moving slot must finish removing its old spans before the lamp holds it.
  cpy #0
  beq ready
  lda L_PENDING,y
  bne wait
  tya
  asl a
  adc L_TMP
  tax
  lda L_ACTIVE,x
  cmp GX4
  bne wait
  lda L_ACTIVE+1,x
  cmp GY4
  bne wait
  lda L_ACTIVE+2,x
  cmp #4
  bne wait
ready: jmp GL_GROW
wait: rts
END-CODE
CODE GL_THINGS \ flares, explosions, the ghost: two of them can move at a time
  ldx #63
loop: ldy OTYPE,x
  lda LTYPE,y
  bne light
next: dex
  bpl loop
  rts
light: cmp #6
  bcs next
  sta GTYPE
  cpx HELD
  bne loose
  lda HELD+1
  bne loose
  sta GBEST            \ in his hand: all the light is his
  beq next
loose: lda OBJN,x
  bne next
  stx GOBJ
  jsr GL_AT
  lda #0
  sta GPEN
  lda #1
  sta GHALF
  lda GTYPE
  cmp #4
  beq shown
  cmp #3
  bne way
  lda OFRAME,x         \ an explosion counts as nearer while it grows, 16 for each picture, then as farther
  cmp #4
  bcs shrinks
  asl a
  asl a
  sta GHALF
  bcc way
shrinks: sbc #3
  asl a
  asl a
  sta GPEN
way: jsr GL_WAY
shown: ldx GOBJ
  lsr GX4
  lsr GY4
  lda GX4
  cmp #84
  bcs over
  ldy GY4
  cpy L_TILE_ROWS
  bcs over
  cmp LASTX,x
  bne moved
  tya
  cmp LASTY,x
  bne moved
  inc STILL,x
  bne same
moved: lda GX4
  sta LASTX,x
  tya
  sta LASTY,x
  lda #0
  sta STILL,x
same: inx
  txa
  ldy #2
mine: cmp M_OBJ,y
  beq have
  dey
  bne mine
  ldy #2
free: lda M_OBJ,y
  beq take
  dey
  bne free
  beq rest
take: txa
  sta M_OBJ,y
have: tya
  asl a
  sty L_TMP
  adc L_TMP
  tax
  lda GX4
  sta L_WANTED,x
  lda GY4
  sta L_WANTED+1,x
  lda #4
  sta L_WANTED+2,x
rest: ldx GOBJ
  lda GTYPE
  cmp #3
  beq over
  cmp #4
  beq over
  lda STILL,x
  cmp #6
  bcc over
  jsr GL_SETTLE
over: ldx GOBJ
  jmp next
END-CODE
CODE GL_FREE \ moving lights whose thing is gone, in his hand, or has become a lamp
  ldy #2
loop: ldx M_OBJ,y
  beq next
  dex
  lda OBJN,x
  beq moves
  lda L_SETTLED,y      \ its lamp has grown over it
  cmp #$FF
  bne next
  beq drop
moves: cpx HELD
  bne loose
  lda HELD+1
  beq drop
loose: lda OTYPE,x
  tax
  lda LTYPE,x
  beq drop
  cmp #6
  bcc next
drop: lda #0
  sta M_OBJ,y
  tya
  asl a
  sty L_TMP
  adc L_TMP
  tax
  lda #0
  sta L_WANTED+2,x
next: dey
  bne loop
  rts
END-CODE
CODE GL_FIND \ all of it, then his own light
  lda #40
  sta GBEST
  inc GSTEP
  lda H_X
  ldy H_X+1
  jsr GL_QUARTER
  sta HX4
  lda H_Y
  ldy H_Y+1
  jsr GL_QUARTER
  sta HY4
  jsr GL_FREE
  jsr GL_LAMPS
  jsr GL_THINGS
  lda AREA_NUMBER
  cmp #3
  bne hero
  jsr GL_SMASH_LIGHT
hero: lda HX4
  lsr a
  sta L_WANTED
  lda HY4
  lsr a
  cmp L_TILE_ROWS
  bcs low
  sta L_WANTED+1
low: lda GBEST
  asl a
  asl a
  tay
  lda $C810,y
  sta L_WANTED+2
  rts
END-CODE
CODE GL_TURNS \ a lamp that grows is a ring of work at a time, and moving lights got next to nothing meanwhile: they left light behind
  lda L_STATIC_PENDING
  ora GWANT
  sta GWANT
  beq go
  lda L_BUSY
  bne go
  lda L_SETTLED+1 \ one that waits to be a lamp needs no work
  bpl second
  lda L_PENDING+1
  bne hold
second: lda L_SETTLED+2
  bpl lamps
  lda L_PENDING+2
  beq lamps
hold: lda #0
  dec GHOLD
  bpl set
lamps: lda #16
  sta GHOLD
  lsr GWANT            \ it was 1
  lda #1
set: sta L_STATIC_PENDING
go: rts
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
  ldx GSX
  dex
  dex
  lda LIGHT_GIVEN
  sta 0,x
  jsr LIGHT_UPDATE
pause: jmp STREAM
END-CODE
CODE GL_ADD \ PTR: a thing with light, or X = kind, tile Y, A: one lamp more; A row, Y column, X kind. GN = S_ID
  pha
  tya
  pha
  ldy L_LAMP_COUNT
  cpy #16
  bcs full
  inc L_LAMP_COUNT
  txa
  sta S_KIND,y
  lda GN
  sta S_ID,y
  tya
  sta L_TMP
  asl a
  adc L_TMP
  tay
  pla
  sta L_LAMPS,y
  pla
  sta L_LAMPS+1,y
  lda #12
  cpx #3
  bne wide
  lda #4
wide: sta L_LAMPS+2,y
  rts
full: pla
  pla
  rts
END-CODE
CODE GL_LIST \ what the level has: its lamps and flare crates, then its arrow traps while there is place
  lda #<THINGS
  sta LP
  lda #>THINGS
  sta LP+1
  lda #0
  sta GN
thing: ldy #0
  lda (LP),y
  beq cells
  ldx #1
  cmp #IT_FLARECRATE
  beq add
  ldx #4
  cmp #IT_LAMP
  beq add
  cmp #IT_LAMPRED
  bne next
add: ldy #2
  lda (LP),y
  asl a
  ora #1
  pha
  dey
  lda (LP),y
  asl a
  ora #1
  tay
  pla
  jsr GL_ADD
next: lda LP
  clc
  adc #4
  sta LP
  bcc n
  inc LP+1
n: inc GN
  lda GN
  cmp #160
  bcc thing
cells: lda #1
  sta GY4
row: lda #1
  sta GX4
cell: lda L_LAMP_COUNT
  cmp #12              \ four places stay for flares
  bcs done
  ldy GX4
  lda GY4
  jsr GL_CELL
  cmp #IK_ARROWLEFT
  beq trap
  cmp #IK_ARROWRIGHT
  bne no
trap: sta GN
  ldx #3
  ldy GX4
  lda GY4
  jsr GL_ADD
no: inc GX4
  inc GX4
  lda GX4
  cmp #84
  bcc cell
  inc GY4
  inc GY4
  lda GY4
  cmp L_TILE_ROWS
  bcc row
done: lda AREA_NUMBER
  cmp #3
  bne out
  jmp GL_TEMPLE
out: rts
END-CODE
CODE GL_TEMPLE \ fill remaining static slots with traps first, then lava edges
  lda #0
  sta GPEN
pass: lda #1
  sta GY4
row: lda #1
  sta GX4
cell: lda L_LAMP_COUNT
  cmp #12
  bcs done
  ldy GX4
  lda GY4
  jsr GL_CELL
  sta GN
  ldx GPEN
  bne pools
  cmp #GL_SPEAR
  beq look
  cmp #GL_SMASH
  bne next
  beq look
pools: cmp #GL_LAVA
  beq edge
  cmp #GL_SPURT
  bne next
edge: tya
  and #1
  beq add
  dey
  lda (PTR),y
  cmp #GL_LAVA
  beq next
  cmp #GL_SPURT
  beq next
  bne add
look: ldx GY4
  lda L_LOOK_LO,x
  sta PTR
  lda L_LOOK_HI,x
  sta PTR+1
  lda (PTR),y
  cmp #GL_LIT_SPEAR
  beq add
  cmp #GL_LIT_SMASH
  bne next
add: ldx #3
  ldy GX4
  lda GY4
  jsr GL_ADD
next: inc GX4
  inc GX4
  lda GX4
  cmp #84
  bcc cell
  inc GY4
  inc GY4
  lda GY4
  cmp L_TILE_ROWS
  bcc row
  lda GPEN
  bne done
  inc GPEN
  jmp pass
done: rts
END-CODE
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
  lda AREA_NUMBER
  cmp #3
  bne done
  lda #>LIGHT_CODE_SRC  \ skip the live lighting state, including the saved data stack
  sta PTR+1
  lda #>LIGHT_CODE_DST
  sta DEST+1
  ldx #4
  ldy #LIGHT_DATA
  bne copy            \ LIGHT_DATA is a ROM bank
done: rts
same: sta PTR+1
  sta DEST+1
  ldy DATA_BANK
copy: lda #0
  sta PTR
  sta DEST
  tya
  jmp L_COPY_TABLES
END-CODE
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
  jsr GL_LIST
  jsr GL_FIND
  jsr LIGHT_RESET
  jsr INIT_SCREEN
done: ldx GSX
  rts
END-CODE
CODE GL_COVER \ GX4, GY4: carry set if it is lit there
  lda GX4
  lsr a
  cmp #84
  bcs dark
  sta L_X
  lda GY4
  lsr a
  cmp L_TILE_ROWS
  bcs dark
  sta L_Y
  jsr L_STATIC_COVER
  bcs lit
  jmp L_MOVING_COVER
dark: clc
lit: rts
END-CODE
CODE GL_SLOT_COVER \ the tile at an ordinary slot's centre, with a one-tile cache for this draw
  lda OFL,x
  and #2
  lsr a
  sta GX4              \ a creature's corner is one tile from its centre
  lda OXH,x
  and #3
  tay
  lda OXL,x
  .rep 3
  lsr a
  .end
  ora upper,y
  clc
  adc GX4
  bmi wrapped
  cmp #84
  bcs dark
  sta GHALF
  lda OYH,x
  and #3
  tay
  lda OYL,x
  .rep 3
  lsr a
  .end
  ora upper,y
  clc
  adc GX4
  and #127
  cmp L_TILE_ROWS
  bcs dark
  sta GY4
  cmp L_Y
  bne fresh
  lda GHALF
  cmp L_X
  beq cached
fresh: lda GHALF
  sta L_X
  lda GY4
  sta L_Y
  jsr L_STATIC_COVER
  bcs remember
  jsr L_MOVING_COVER
remember: lda #0
  rol a
  sta GTYPE
cached: lda GTYPE
  lsr a
  rts
dark: clc
  rts
wrapped: jsr GL_AT     \ carry from a wrapped centre X also goes into Y
  jsr GL_COVER
  lda #$FF
  sta L_X
  rts
upper: .byte 0 32 64 96
END-CODE
CODE LIT_SEEN \ door: what is in the dark leaves the list of the pictures; LIGHT_HIDES: 1 idol's head, 2 Kali's, 80 boulder
  stx GSX
  lda #0
  sta GSEEN
  sta GOUT
  lda #$FF
  sta L_X
loop: ldy GSEEN
  cpy SHOWN
  bcs others
  lda 0,y
  and #63
  tax
  cpx HELD
  bne loose
  lda HELD+1
  beq keep
loose: ldy OTYPE,x
  lda LTYPE,y
  bne keep
  jsr GL_SLOT_COVER
  bcc next
keep: ldx GSEEN
  ldy GOUT
  lda 0,x
  sta 0,y
  inc GOUT
next: inc GSEEN
  bne loop
others: lda GOUT
  sta SHOWN
  lda #0
  sta LIGHT_HIDES
  lda BL_ON
  beq heads
  lda BL_STATE
  ldy BL_STATE+1
  jsr GL_QUARTER
  sta GX4
  lda BL_STATE+2
  ldy BL_STATE+3
  jsr GL_QUARTER
  sta GY4
  jsr GL_COVER
  bcs heads
  sec                  \ it was 0: now 80
  ror LIGHT_HIDES
heads: ldx #1
head: lda HEADS_F,x
  beq h
  stx GN
  lda HEADS_C,x        \ 16 wide, so a cell is 4: its middle
  asl a
  asl a
  adc #2
  sta GX4
  lda HEADS_R,x
  asl a
  asl a
  adc #2
  sta GY4
  jsr GL_COVER
  ldx GN
  bcs h
  txa
  adc #1
  ora LIGHT_HIDES
  sta LIGHT_HIDES
h: dex
  bpl head
  lda AREA_NUMBER      \ spears, see PUT_SPEARS of game-draw.fth: bit 6 = in the dark
  lsr a                \ jungle and temple
  bcc away
  ldx $67A8
  beq away
spear: stx GN
  lda $6718-1,x
  tay
  and #$BF
  sta $6718-1,x
  and #$3F
  cmp #20
  bcc sp
  tya
  asl a                \ carry: to the left
  lda $66E8-1,x
  bcs left
  adc #1
  bne col
left: sbc #1
col: asl a
  asl a
  adc #2
  sta GX4
  lda $6700-1,x
  asl a
  asl a
  adc #2
  sta GY4
  jsr GL_COVER
  ldx GN
  bcs sp
  lda $6718-1,x
  ora #$40
  sta $6718-1,x
sp: ldx GN
  dex
  bne spear
away: ldx GSX
  rts
END-CODE
DECIMAL
