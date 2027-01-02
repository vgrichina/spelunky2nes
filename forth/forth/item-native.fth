\ Bank 20 native item scans.
HEX
CODE IG-CLEAR-BLAST-HITS
  stx IG_TMP
  .fast BLAST-MASK rare-items-events.fth ldy IG_COUNT
  beq done
loop: ldx IG_ORDER-1,y
  .fast CLEAR-BLAST-HIT rare-items-events.fth dey
  bne loop
done: ldx IG_TMP
  rts
END-CODE
\ Build the short row order. IG_ROW is the centre row, clamped to bounds.
IG_DISTANCE CONSTANT IG_TERRAIN_OK
IG_DISTANCE 1 + CONSTANT IG_TRIAL_ROW
CODE IG_TERRAIN_ROWS
  stx IG_TMP
  ldx IG_SLOT
  .fast BUILD-ROWS r3-items-blast.fth lda #4
  sta IG_TERRAIN_LEFT
  ldx IG_TMP
  rts
END-CODE
CODE IG_TERRAIN_RETURN
  pla
  tax
  rts
END-CODE
CODE IG_TERRAIN_LIMITS
  txa
  pha
  ldx IG_SLOT
  .fast TERRAIN-BOUNDS r3-items-blast.fth jmp IG_TERRAIN_RETURN
END-CODE
: IG-TERRAIN-BOUNDS ( -- flag )
  IG_TERRAIN_LIMITS IG_TERRAIN_OK C@ IF IG_TERRAIN_ROWS -1 ELSE 0 THEN ;
\ All H8a boxes extend at most 12 pixels from their origin. Expand the
\ query once, then reject distant origins before building an exact box.
CODE IG-COARSE-BOX
  .fast COARSE-BOUNDS r3-items-pick.fth rts
END-CODE
FAST-WORDS item-walk.fth
FAST: WHIPPED \ each only once in a blow
  BEGIN IG_COUNT C@ MORE? WHILE TAKE
    OTYPE C@ IF  IT_EXPLOSION IT? 0= IF  $C8 MARKED? 0= IF  TOUCHES? IF  $40 MARK EXIT  THEN THEN THEN THEN
  REPEAT NOTHING ;
FAST: IG-NEXT-WHIP ( -- slot|-1 ) WALK WHIPPED GIVE ;
CODE IG-PICK-BOUNDS
  .fast PICKUP-BOUNDS r3-items-pick.fth rts
END-CODE
FAST: BY-HIM? ( -- f ) \ in the rectangle of IG-PICK-BOUNDS
  OX @ IG_X0 @ IG_Y0 @ WITHIN?  OY @ IG_X1 @ IG_Y1 @ WITHIN? AND ;
FAST: PICKED
  BEGIN IG_COUNT C@ MORE? WHILE TAKE
    $88 MARKED? 0= IF  OHOLDER C@ 0= IF  BY-HIM? IT_BALL IT? 0= AND IF
      IT_ROCK IT? IF EXIT THEN  IT_JAR IT? IF EXIT THEN  IT_SKULL IT? IF EXIT THEN  IT_BOMB IT? IF EXIT THEN
      IT_CRATE IT? IF EXIT THEN  IT_CHEST IT? IF EXIT THEN  IT_GOLDIDOL IT? IF EXIT THEN
      IT_KEY IT? IF EXIT THEN  IT_LOCKEDCHEST IT? IF EXIT THEN  IT_FLARECRATE IT? IF EXIT THEN
      IT_ARROW IT? IF  OFRAME C@ 0= IF EXIT THEN  THEN      \ not one that sticks in a wall
      OTYPE C@ IT_MATTOCKHEAD U< 0= IF EXIT THEN            \ and the kapala
      OTYPE C@ IT_DICE U< 0= IF  IT_PARAPICKUP OTYPE C@ U< 0= IF
        OTYPE C@ IG_SUPPLY_REG 0= IF EXIT THEN
        OANIM C@ IF  OANIM C@ 3 = 0= IF EXIT THEN  THEN     \ supplies only while they have a price
      THEN THEN
    THEN THEN THEN
  REPEAT NOTHING ;
FAST: IG-NEXT-PICK ( -- slot|-1 ) WALK PICKED GIVE ;
IG_SIDE CONSTANT IG_OPEN_PROFILE
IG_SIDE 1 + CONSTANT IG_OPEN_SHAPE
CODE OPEN_LEFT
  .byte 6 5 7
END-CODE
CODE OPEN_WIDTH
  .byte 12 12 14
END-CODE
CODE OPEN_TOP
  .byte 0 2 6
END-CODE
CODE OPEN_HEIGHT
  .byte 8 10 14
END-CODE
CODE IG_OPEN_KIND
  ldy #0
  lda OTYPE,x
  cmp #IT_CHEST
  bne other
  lda OFRAME,x
  bne loop
  beq near
other: iny
  cmp #IT_CRATE
  beq near
  iny
  cmp #IT_FLARECRATE
  bne loop
near: tya
  rts
loop: lda #$FF
  rts
END-CODE
CODE IG-FIND-OPEN ( -- slot|-1 )
  .fast FIND-OPEN r3-items-open.fth rts
END-CODE
\ Slots run short (IG_REMOVED bit 7, game-wake.fth). A gem or a thing that is still buried in a wall far away has not changed since it was
\ made: it gives its slot back, and wakes anew like all that the picture has not been near: when he comes, or a blast.
VARIABLE GB_BLASTS     \ how many explosions there are, and their cells
VARIABLE GB_LEFT       \ the first column and row where things wake
VARIABLE GB_TOP
8 BUFFER GB_COL
8 BUFFER GB_ROW
CODE GB_CELL            \ X = slot. IG_R+1 = column, A and IG_R = row
  lda OXL,x
  sta IG_R
  lda OXH,x
  jsr cell
  sta IG_R+1
  lda OYL,x
  sta IG_R
  lda OYH,x
  jsr cell
  sta IG_R
  rts
cell:
  .rep 4
  asl IG_R
  rol a
  .end
  rts
END-CODE
CODE GB_NOTE
  ldy GB_BLASTS
  cpy #8
  bcs full
  jsr GB_CELL
  sta GB_ROW,y
  lda IG_R+1
  sta GB_COL,y
  inc GB_BLASTS
  sec
  rts
full: clc
  rts
END-CODE
CODE GB_WINDOW          \ as in WAKE_THINGS, whose own window may be that of a blast just now
  lda LOGICX
  ldy LOGICX+1
  jsr PIXEL_CELL
  sec
  sbc #3
  sta GB_LEFT
  lda LOGICY
  ldy LOGICY+1
  jsr PIXEL_CELL
  sec
  sbc #3
  sta GB_TOP
  rts
END-CODE
CODE GB_AWAY
  jsr GB_CELL
  sec
  sbc GB_TOP           \ out of the window, or it would come again at once
  cmp #20
  bcs far
  lda IG_R+1
  sec
  sbc GB_LEFT
  cmp #25
  bcc out
far: ldy GB_BLASTS
near: dey
  bmi yes
  lda IG_R             \ and more than 3 cells from what may open its wall just now
  sec
  sbc GB_ROW,y
  clc
  adc #3
  cmp #7
  bcs near
  lda IG_R+1
  sec
  sbc GB_COL,y
  clc
  adc #3
  cmp #7
  bcs near
out: rts
yes: sec
  rts
END-CODE
CODE GB_FORGET
  ldy OSOURCE,x
  lda #0
  sta CREATED,y
  rts
END-CODE
CODE IG_GIVE_BACK
  .fast GIVE-BACK item-giveback.fth lda #0
  sta IG_J             \ IG-NEXT-REMOVED begins
  rts
END-CODE
\ Compact the creation order in place and return each slot to free.
CODE IG-NEXT-REMOVED ( -- slot|-1 )
  .fast NEXT-REMOVED r3-items-order.fth rts
END-CODE
CODE IG-NEXT-REST ( -- slot|-1 )
  .fast NEXT-REST r3-items-order.fth rts
END-CODE
\ Geometry for background rope overlays. Bit 0/1 is body in the upper/lower
\ 8-pixel half-cell, bit 2/3 is the cap. Off-grid ropes yield no mask.
IG_R 1 + CONSTANT ROPE_CAP_BIT
IG_TMP 1 + CONSTANT ROPE_BODY_BIT
FAST-WORDS r3-items-geometry.fth
CODE IG_ROPE_CELL ( col row -- mask )
  stx IG_TMP
  .fast ROPE-CELL r3-items-rope.fth ldx IG_TMP
  inx
  inx
  lda IG_R
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
DECIMAL
DECIMAL
: IG-WEAPON? ( type -- f ) \ web cannon, shotgun, pistol, machete, bow, mattock, teleporter, sceptre
  DUP IT_WEBCANNON < 0= OVER IT_ROPEPILE < AND OVER IT_MATTOCK = OR OVER 253 = OR SWAP IT_TELEPORTER = OR ;
: IG-CREATURE? ( slot -- f ) OFL + C@ 2 AND ;
