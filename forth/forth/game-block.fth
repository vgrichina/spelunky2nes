\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-block.fth: what explosions do to the level: walls, webs, spikes, the altar and push blocks. Called by the items' code. In bank 21.
HEX
CODE BLOCK_AT \ carry set, Y = the push block that is the picture of cell GX, GY
  ldy LOOSE
l: dey
  bmi no
  lda BSTAT,y
  lsr a
  bcs l
  lda BCOL,y
  cmp GX
  bne l
  lda BROW,y
  cmp GY
  bne l
  sec
  rts
no: clc
  rts
END-CODE
CODE UNDER ( c r -- 0 look c r ) \ GX, GY = c, r; a push block that stands there stays
  dex
  dex
  dex
  dex
  lda 4,x
  sta GY
  sta 0,x
  tay
  lda 6,x
  sta GX
  sta 2,x
  jsr CAVE_LOOK
  sta 4,x
  lda #0
  sta 1,x
  sta 3,x
  sta 5,x
  sta 6,x
  sta 7,x
  lda AREA_NUMBER
  cmp #1
  bne block
  lda #$AD             \ AREA_UNDER of area-cells.fth: what lay behind it
  ldy #$E1
  jsr IG_FAR
block: jsr BLOCK_AT
  bcc out
  lda 4,x
  sta BUNDER,y
  lda L_PUSHBLOCK
  sta 4,x
out: rts
END-CODE
CELL CONSTANT LEDGE_LOOK
LASTCELL CONSTANT LEDGE_AT
CODE LEDGE_ABOVE \ ( c r -- c r ) carry: a solid cell with one above it: GX, GY, and LEDGE_LOOK = the look there
  lda 2,x
  sta GX
  ldy 0,x
  beq no
  jsr CELLFLAGS
  lsr a
  bcc no
  ldy 0,x
  dey
  sty GY
  lda GX
  jsr CELLPTR
  jsr LOOK_PTR
  ldy #0
  lda (PTR),y
  sta LEDGE_LOOK
  sec
  rts
no: clc
  rts
END-CODE
CODE LEDGE_EDGE \ carry: LEDGE_LOOK is an edge. Two ranges, first and last
  lda LEDGE_LOOK
  cmp L_LEDGE       \ two ranges, first and last
  bcc e2
  cmp L_LEDGE+1
  bcc e1
  beq e1
e2: cmp L_LEDGE+2
  bcc e
  cmp L_LEDGE+3
  bcc e1
  bne e0
e1: sec
  rts
e0: clc
e: rts
END-CODE
CODE LEDGE_CAVE \ A = look of the empty cave at GX, GY
  lda GX
  ldy GY
  jmp CAVE_LOOK
END-CODE
CODE LEDGE_CHANGES
  jsr LEDGE_CAVE
  jmp CELL_CHANGE
END-CODE
CODE LEDGE_NONE
  dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE BLOCK_UNDER \ carry: a push block is there, LEDGE_LOOK = what it covers
  jsr BLOCK_AT
  bcc no
  sty LEDGE_AT
  lda BUNDER,y
  sta LEDGE_LOOK
no: rts
END-CODE
CODE BLOCK_BARE
  jsr LEDGE_CAVE
  ldy LEDGE_AT
  sta BUNDER,y
  rts
END-CODE
CODE THING_UNDER \ carry: a thing lies there, LEDGE_LOOK = what it covers
  ldy #63
t: lda OTYPE,y
  beq n
  lda OFL,y
  and #4
  beq n
  lda REST_COL,y
  and #63
  cmp GX
  bne n
  lda REST_ROW,y
  and #63
  cmp GY
  bne n
  sty LEDGE_AT
  lda REST_OLDLOOK,y
  sta LEDGE_LOOK
  sec
  rts
n: dey
  bpl t
  clc
  rts
END-CODE
CODE THING_BARE
  jsr LEDGE_CAVE
  ldy LEDGE_AT
  sta REST_OLDLOOK,y
  rts
END-CODE
CODE LEDGE? ( c r -- c r kind look c r-1 1 | c r 0 ) \ the edge of a wall hangs in the cell above it and goes with it
  .fast LEDGE-GOES ledge.fth rts   \ the rule: forth/stitch/ledge.fth
END-CODE
CODE ALTAR-HIT? ( c r -- c r f ) \ half of the altar: then f = 1
  lda 2,x
  ldy 0,x
  jsr CELLPTR
  lda (PTR),y
  tay
  dex
  dex
  lda #0
  sta 1,x
  cpy #K_ALTAR
  beq yes
  cpy #K_ALTAR2
  bne no
yes: lda #1
no: sta 0,x
  rts
END-CODE
CODE ALTAR-GONE ( -- )
  lda #0
  sta ALTARCOL
  inc DEFILED
  rts
END-CODE
: IG-CHANGE ( c r -- ok ) \ a cell that an explosion empties
  ALTAR-HIT? IF 2DROP
    ALTARCOL C@ ALTARROW C@ UNDER CHANGE-CELL  ALTARCOL C@ 1+ ALTARROW C@ UNDER CHANGE-CELL AND  ALTAR-GONE
  ELSE LEDGE? IF CHANGE-CELL DROP THEN UNDER CHANGE-CELL THEN
  DUP IF UNREST HERO-DIRTY 1 IG_DIRTY C! 1 IG_MDIRTY C! ELSE 1 IG_FAILED C! THEN ;
CODE LAMP? ( -- type | 0 ) \ does a lamp hang under cell IG_COL, IG_ROW? Then what it is when it falls
  ldy IG_ROW
  iny
  lda IG_COL
  jsr CELLPTR
  jsr LOOK_PTR
  dex
  dex
  ldy #0
  sty 1,x
  lda (PTR),y
  ldy #IT_LAMPITEM
  cmp L_LAMPS
  beq hangs
  iny
  cmp L_LAMPS+1
  beq hangs
  ldy #0
hangs: sty 0,x
  rts
END-CODE
CODE WEB-MADE ( -- kind look col row 1 | 0 ) \ a web ball has become a web: mobs-giant.fth, MWEBS. What lay in that cell as part of the background is a sprite again
  lda $71FD
  beq none
  dec $71FD
  ldy $71FD
  lda $71FE,y
  sta GX
  lda $7200,y
  sta GY
  ldy #63
l: lda OTYPE,y
  beq n
  lda OFL,y
  and #4
  beq n
  lda REST_COL,y
  and #63
  cmp GX
  bne n
  lda REST_ROW,y
  and #63
  cmp GY
  bne n
  lda OFL,y
  and #$FB
  sta OFL,y
  bpl put
n: dey
  bpl l
put: lda #1
  sta GRIDMOVED
  lda L_WEB
  jmp CELL_CHANGE
none: dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE LYING? ( i -- i kind look col row 1 | i 0 ) \ is it the picture of its cell? Then what the cell shows without it
  ldy 0,x
  lda BSTAT,y
  lsr a
  bcs no
  lda BCOL,y
  sta GX
  lda BROW,y
  sta GY
  lda BUNDER,y
  jmp CELL_CHANGE
no: dex
  dex
  lda #0
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE BLOCK-OUT ( i -- ) \ the others move up: BLOCK_OUT of game-cold.fth
  lda #$FC
  ldy #$F9
  jsr IG_FAR
  jmp UNREST
END-CODE
: LEVEL-BLOCK-REMOVE ( index -- ) \ an explosion has broken a push block
  LYING? IF CHANGE-CELL DROP THEN BLOCK-OUT ;
DECIMAL
