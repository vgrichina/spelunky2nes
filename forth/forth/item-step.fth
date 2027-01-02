\ H8a step dispatch, after the hero action hooks.
DECIMAL
LIST: IG-LIFT \ Flip over a ledge with the idol eight pixels higher.
  H_STATE C@ H_FLIP = IF
    IG_HELD C@ DUP 128 AND 0= IF
      DUP IG-TYPE@ IT_GOLDIDOL = IF DUP IG-Y@ 8 - SWAP IG-Y! EXIT THEN
    THEN DROP
  THEN ;
CODE IG-ACTION-CHOICE
  .fast ACTION-CHOICE r3-items-step.fth rts
END-CODE
LIST: IG-SELECT-MODE
  SHOP-PAY 0= IF IG_MODE C@ 1+ DUP 3 = IF DROP 0 THEN IG_MODE C! THEN ;
LIST: IG-USE-SELECTED
  IG_PAD C@ 8 AND IF IG-OPEN-NEAR IF EXIT THEN THEN
  IG_MODE C@ DUP 1 = IF DROP IG-USE-BOMB EXIT THEN
  2 = IF IG-USE-ROPE ELSE 64 IG_DO_ACTION ! THEN ;
LIST: IG-ITEM-CONTROLS
  IG_PRESSED C@ 16 AND IF IG-SELECT-MODE THEN
  IG-ACTION-CHOICE IG_DO_ACTION C@ 0 IG_DO_ACTION C!
  DUP 1 = IF DROP IG-USE-ROPE EXIT THEN
  DUP 2 = IF DROP IG-USE-BOMB EXIT THEN
  IF IG-USE-SELECTED THEN ;
: IG-ACTIONS
  H_STUN @ H_DEAD @ OR H_STATE @ H_FLIP = OR IF
    IG-LIFT BOW-FIRE H_FACE @ 0< IF -256 ELSE 256 THEN -1024 IG-DROP
  THEN
  0 IG_DO_ACTION !
  H_DEAD @ H_STUN @ OR 0= IF IG-ITEM-CONTROLS THEN
  IG_DO_ACTION @ HERO-ACTIONS ;
LIST: IG-HURT ( damage vx vy stun -- )
  H_DEAD @ H_INVINCIBLE @ OR IF 2DROP 2DROP EXIT THEN
  H_STIMER ! 1 H_STUN ! 0 H_LYING C! \ stun is never 0
  256 * H_VY ! 256 * H_VX ! H_HP @ SWAP - H_HP !
  H_HP @ 0 > 0= IF 1 H_DEAD ! THEN 30 H_INVINCIBLE ! ;
CODE IG-DETONATE ( slot -- ) \ replace the expiring object and append its new identity
  lda #13
  sta OLDNOISE
  stx IG_TMP
  lda 0,x
  tax
  lda OTYPE,x
  cmp #IT_BOMB
  bne release
  jsr IG_DETACH_ONE
release:
  cpx IG_HELD
  bne reset
  lda #255
  sta IG_HELD
  sta IG_HELD+1
reset: lda OTYPE,x
  cmp #IT_FROGBOMB
  bne blast
  lda #33              \ oFireFrogBomb.gml:14-19
  sta FX_ORIGIN
  lda #0
  sta FX_ORIGIN+1
  lda #$FB
  ldy #$B4             \ FX_AREA_ACTOR
  jsr IG_FAR
blast: jsr IG_BLAST_BORN
  lda #5           \ oExplosion.gml 7: the picture shakes
  cmp SHAKE_COUNT
  bcc shaken
  sta SHAKE_COUNT
shaken: lda #IT_EXPLOSION
  sta OTYPE,x
  .fast DETONATION items-blast.fth ldy IG_I
shift: iny
  cpy IG_COUNT
  bcs append
  lda IG_ORDER,y
  sta IG_ORDER-1,y
  jmp shift
append: txa
  sta IG_ORDER-1,y
  lda #157              \ BLAST_WAKE
  ldy #$E1
  jsr IG_FAR
  dec IG_END
  dec IG_I
  ldx IG_TMP
  inx
  inx
  rts
END-CODE
CODE BLAST_FRAMES
  .byte 0 0 0 1 1 1 2
END-CODE
CODE BLAST_LEFTS
  .byte 13 19 24
END-CODE
CODE BLAST_TOPS
  .byte 12 19 22
END-CODE
CODE BLAST_WIDTHS
  .byte 25 38 48
END-CODE
CODE BLAST_HEIGHTS
  .byte 24 38 44
END-CODE
CODE IG-BLAST-BOX
  stx IG_TMP
  ldx IG_SLOT
  .fast BLAST-ENVELOPE r3-items-blast.fth ldx #2
clip: lda BOX2+1,x         \ near the left and the upper edge: only what is inside the level, BOX_TOUCH knows no sign
  bpl inside
  lda SIZE2,x
  clc
  adc BOX2,x
  sta SIZE2,x
  lda #0
  sta BOX2,x
  sta BOX2+1,x
inside: dex
  dex
  bpl clip
  ldx IG_TMP
  rts
END-CODE
LIST: IG_BRICK_BIG 4 IG_LOOT ! IT_GOLDNUGGET IG_AGE C! ;
LIST: IG_BRICK_SMALL 3 IG_LOOT ! IT_GOLDCHUNK IG_AGE C! ;
CODE IG-BRICK-RECORD ( addr -- ) \ the queued brick, before any draws are skipped
  lda 0,x
  sta H_PTR
  lda 1,x
  sta H_PTR+1
  ldy #0
  tya
  sta (H_PTR),y
  iny
  .fast QUEUED-BRICK-KIND rare-items-events.fth iny
  lda IG_COL
  sta (H_PTR),y
  iny
  lda IG_ROW
  sta (H_PTR),y
  iny
seed: lda IG_RANDOM-4,y
  sta (H_PTR),y
  iny
  cpy #8
  bcc seed
  inx
  inx
  rts
END-CODE
LIST: IG-QUEUE-BRICK-FAST
  IG-QUEUE-ALLOC DUP -1 = IF DROP ELSE IG-BRICK-RECORD THEN
  IG_LOOT C@ IG-SKIP-DEBRIS ;
CODE IG-GOLD-LOOK ( -- flag )
  lda IG_SIDE
  cmp L_GOLD+1
  beq big
  cmp L_GOLD+3
  beq big
  cmp L_GOLD
  beq small
  cmp L_GOLD+2
  bne empty
small: jsr IG_BRICK_SMALL
  jmp found
big: jsr IG_BRICK_BIG
found: lda #255
  bne result
empty: lda #0
result: dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE
: IG-GOLD-BRICK
  IG-GOLD-LOOK IF IG-QUEUE-BRICK-FAST IG-FLUSH-DEBRIS THEN ;
LIST: IG-TRAP-AT ( -- index|-1 )
  IG_SCAN_KIND C@ DUP IK_ARROWLEFT = SWAP IK_ARROWRIGHT = OR 0= IF -1 EXIT THEN
  0 BEGIN DUP IG_TRAP_COUNT C@ U< WHILE
    DUP IG_TRAP_COL + C@ 127 AND IG_COL C@ =
    OVER IG_TRAP_ROW + C@ IG_ROW C@ = AND IF EXIT THEN 1+
  REPEAT DROP -1 ;
LIST: IG-BREAK-TRAP
  IG-TRAP-AT DUP -1 = IF DROP EXIT THEN
  DUP IG_TRAP_STATE + C@ DUP 0= SWAP 128 = OR 0= IF
    IT_ARROW IG_COL C@ IG-CENTRE IG_ROW C@ IG-CENTRE 0 0 IG-LOOT-NEW
  THEN 0 SWAP IG_TRAP_STATE + C! ;
LIST: IG-BREAK-COORDS ( -- col row ) IG_COL C@ IG_ROW C@ ;
CODE RUBBLE \ out of the cell that breaks, one big piece and two small ones, as many as find a place: objects/oBrick.gml 1_0. game-rare.fth lets them fall
  ldy IG_SCAN_KIND
  lda of,y
  beq fx
  bpl have
  ldy AREA_NUMBER      \ the area's own wall
  lda wall,y
have: sta IG_R
  stx IG_TMP
  lda #3
  sta IG_R+1
  ldx #7
find: lda EFF_T,x
  beq free
  cmp #32
  bcs free
next: dex
  cpx #3
  bne find
done: ldx IG_TMP
none: rts
fx: cpy #25
  bcc none
  cpy #29
  bcc leaf
  cpy #33
  beq drip
  cpy #34
  bne none
drip: lda #33
  bne cell
leaf: lda #32
cell: jmp FX_CELL
free: lda #0               \ also where a leaf or a drip was
  sta EFF_A,x
  lda EFF_ANY
  bne known
  lda #$80             \ drawn from the first step on that has the time
  sta EFF_ANY
known: lda EFF_SEEN
  ora #$80
  sta EFF_SEEN
  lda IG_R
  sta EFF_T,x
  ora #1
  sta IG_R
  lda IG_COL
  jsr times
  clc
  adc dx-4,x
  sta EFF_XL,x
  tya
  adc #0
  sta EFF_XH,x
  lda IG_ROW
  jsr times
  clc
  adc dy-4,x
  sta EFF_YL,x
  tya
  adc #0
  sta EFF_YH,x
  dec IG_R+1
  bne next
  beq done
times: pha
  .rep 4
  lsr a
  .end
  tay
  pla
  .rep 4
  asl a
  .end
  rts
dx: .byte 19 12 21 11 \ 8 too many, as the other small pictures
dy: .byte 6 10 3 8
wall: .byte 6 10 12 10 10
of:
  .byte 0 255 0 10 10 0 0 0 0 0 0 8 8 8 8 0
  .byte 0 0 255 10 8 0 8 0 6 0 0 0 0 8 8 8
  .byte 8 0 0 10 8 8 8 0 0 0 0 0 0 0 0 0
  .byte 0 0 0 0 10 8 8 8 0 10 10 10 10 10 0 0
  .byte 0
END-CODE
CODE CELL_WORTH \ GB_WORTH of game-beasts.fth: the gems in a wall, the gold of the City
  lda #$C3
  ldy #$DB
  jmp IG_FAR
END-CODE
: LAMP-FALLS \ objects/oSolid.gml:35-43
  LAMP? DUP IF IG_COL C@ IG-CENTRE IG_ROW C@ 1+ IG-CENTRE 4 + 0 0 IG-LOOT-NEW  IG_COL C@ IG_ROW C@ 1+ IG-CHANGE THEN DROP ;
: IG-BREAK-CELL ( flags -- ) \ of IG-CELL or IG-NEXT-EDIT: the cell IG_COL, IG_ROW breaks, and the spikes on it
  DUP 34 AND IF IG-BREAK-COORDS IG-CHANGE IF RUBBLE SHOP-WALL IG-BREAK-TRAP LAMP-FALLS CELL_WORTH IG-GOLD-BRICK THEN THEN
  16 AND IF IG_COL C@ IG_ROW C@ 1- IG-CHANGE DROP THEN ;
LIST: IG-CHANGED
  IG_DIRTY C@ IF 2 IG_DIRTY C! IG_WAKE_ALL THEN ;
: IG-BLAST-TERRAIN
  IG-TERRAIN-BOUNDS 0= IF EXIT THEN
  BEGIN IG-NEXT-EDIT DUP WHILE IG-BREAK-CELL REPEAT DROP
  IG-CHANGED ;
: IG-BLAST-OTHER ( slot -- )
  DUP IG-TYPE@ DUP IT_SNAKE = SWAP IT_SPIDER = OR IF DROP EXIT THEN
  DUP IG-TYPE@ IT_JAR = IF DUP IG-BREAK-JAR ELSE
    DUP IG-TYPE@ DUP IT_SKULL = SWAP IT_ARROW = OR IF DUP IG-MARK-DEAD ELSE
      DUP IG-STATUS@ 17 AND IF IG-WAKE-ITEM THEN
      DUP IG-TYPE@ IT_BOMB = IF DUP IG-BLAST-BOMB ELSE DUP IG-BLAST-IMPULSE THEN
    THEN
  THEN
  DUP IG_HELD @ = IF DUP IG-VX@ OVER IG-VY@ IG-DROP THEN DROP ;
CODE BLOCK_WORTH \ GB_BLOCKWORTH: push block IG_J breaks
  lda #$C3
  ldy #$D8
  jmp IG_FAR
END-CODE
CODE BLASTED ( -- f ) \ the first push block from IG_J on that touches BOX2, SIZE2: IG_J, BOX
  lda IG_J
  asl a
  asl a
  tay
loop: lda IG_J
  cmp LOOSE            \ not the parts of the boulder and of Olmec
  bcc one
  cmp H_BLOCKCOUNT
  bcs none
  sty EDGE
  tay
  lda BFALL,y
  ldy EDGE
  and #64              \ but the falling platforms of the ice caves
  beq none
one: sec
  lda H_BLOCKS,y
  sta BOX
  sbc BOX2
  sta BOXSIZE
  lda H_BLOCKS+1,y
  sta BOX+1
  sbc BOX2+1
  sta BOXSIZE+1
  lda BOXSIZE
  clc
  adc #15
  sta BOXSIZE
  lda BOXSIZE+1
  adc #0
  bne no
  lda SIZE2
  clc
  adc #14
  cmp BOXSIZE
  bcc no
  sec
  lda H_BLOCKS+2,y
  sta BOX+2
  sbc BOX2+2
  sta BOXSIZE
  lda H_BLOCKS+3,y
  sta BOX+3
  sbc BOX2+3
  sta BOXSIZE+1
  lda BOXSIZE
  clc
  adc #15
  sta BOXSIZE
  lda BOXSIZE+1
  adc #0
  bne no
  lda SIZE2+2
  clc
  adc #14
  cmp BOXSIZE
  bcc no
  lda #1
  bne out
none: lda #0
out: dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  rts
no: iny
  iny
  iny
  iny
  inc IG_J
  bne loop
END-CODE
CODE BLAST_LIFTS
  lda #$B5
  ldy #$F9
  jmp IG_FAR
END-CODE
: IG-BLAST-BLOCKS
  BLAST_LIFTS
  H_BLOCKCOUNT C@ DUP 0= IF DROP EXIT THEN >R
  0 IG_J ! BEGIN BLASTED WHILE BOX @ 16 - IG_X0 ! BOX 2 + @ 16 - IG_X1 ! IG-NEAR IG_SEEN 1+ DUP C@ 1- SWAP C! BLOCK_WORTH IG_J C@ LEVEL-BLOCK-REMOVE
  REPEAT
  H_BLOCKCOUNT C@ R> = 0= IF BLOCKS-REBUILD HERO-DIRTY 1 IG_MDIRTY C! IG_WAKE_ALL THEN ;
CODE IG-BLAST-BOULDER \ ALTAR_BLAST in item-altar.fth
  lda #$9D
  ldy #$F9
  jmp IG_FAR
END-CODE
CODE IG_BLAST_SELECT \ Return the longest waiting slot, or 64. Ties keep creation order.
  stx IG_TMP
  lda #64
  sta IG_BEST
  lda #0
  sta IG_DISTANCE
  ldy #0
loop: cpy IG_END
  bcs done
  ldx IG_ORDER,y
  lda OTYPE,x
  cmp #IT_EXPLOSION
  bne next
  lda OSTATUS,x
  and #$8D
  bne next
  lda OANIM,x
  cmp #127
  beq waiting
  clc
  adc #1
waiting: sta OANIM,x
  lda IG_BLAST_USED
  cmp #$FF
  bne score
  lda OEXTRA,x          \ all hit bits used: let started blasts finish a turn
  beq next
score: lda OANIM,x
  cmp IG_DISTANCE
  bcc next
  beq next
  sta IG_DISTANCE
  stx IG_BEST
next: iny
  bne loop
done: lda IG_BEST
  ldx IG_TMP
  rts
END-CODE
CODE IG-BLAST-NEXT ( -- slot )
  jsr IG_BLAST_SELECT
  dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
LIST: IG-BLAST-TAKE-BIT ( -- mask )
  1 BEGIN DUP WHILE
    DUP IG_BLAST_USED C@ AND 0= IF
      DUP IG_BLAST_USED C@ OR IG_BLAST_USED C! EXIT
    THEN DUP + 255 AND
  REPEAT 1 IG_FAILED C! ;
LIST: IG-BLAST-SERVICE ( -- state )
  IG_SLOT @ OEXTRA + DUP C@ DUP IF
    IG_BLAST_BIT C! DROP 1
  ELSE DROP IG-BLAST-TAKE-BIT DUP IG_BLAST_BIT C! SWAP C! 2 THEN
  0 IG_SLOT @ OANIM + C! ;
CODE IG-BLAST-DECODE ( byte -- slot )
  lda 0,x
  lsr a
  and #63
  sta 0,x
  rts
END-CODE
LIST: IG-BLAST-READY ( -- state )
  IG_BLAST_BUDGET C@ DUP DUP + 255 AND IG_BLAST_BUDGET C!
  128 AND 0= IF IG-BLAST-SERVICE EXIT THEN
  IG_BLAST_BUDGET C@ DUP 128 AND IF
    IG-BLAST-DECODE
  ELSE
    IF IG-BLAST-NEXT ELSE 64 THEN
  THEN
  DUP IG_SLOT @ = IF DROP 128 IG_BLAST_BUDGET C! IG-BLAST-SERVICE EXIT THEN
  DUP 64 U< IF 192 OR ELSE DROP 128 THEN IG_BLAST_BUDGET C! 0 ;
CODE IG-BLAST-HIT? ( -- f )
  ldy IG_SLOT
  lda OFRAME,y
  beq yes
  cmp #3
  beq yes
  cmp #6
  beq yes
  lda #0
  beq result
yes: lda #255
result: dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE IG-BLAST-ORDER
  .fast BLAST-ORDER items-blast.fth rts
END-CODE
CODE IG-BLAST-ADVANCE
  txa
  pha
  ldx IG_SLOT
  .fast BLAST-ADVANCE items-blast.fth pla
  tax
  rts
END-CODE
: IG-BLAST
  IG-BLAST-READY DUP 0= IF DROP EXIT THEN
  2 = IF IG-CLEAR-BLAST-HITS MOBS-BLAST-BEGIN THEN
  IG-BLAST-TERRAIN
  IG-BLAST-HIT? IF
    IG-BLAST-BOX IG-BLAST-BLOCKS IG-BLAST-BOX IG-COARSE-BOX IG-BLAST-ORDER
    BEGIN IG-NEXT-BLAST DUP -1 = 0= WHILE IG-BLAST-OTHER REPEAT DROP
    MOBS-BLAST-BOX IG_END @ IG_ADOPT IG_END ! BL_ON C@ IF IG-BLAST-BOULDER IG-BLAST-BOX THEN
    IG_SLOT @ IG-STATUS@ 32 AND 0= IF IG-HERO-OVERLAP? IF
      IG_SLOT @ OSTATUS + DUP C@ 32 OR SWAP C!
      0 H_INVINCIBLE ! 10 H_X @ IG_SLOT @ IG-X@ < IF -1 ELSE 1 THEN 3 IG-ROLL 4 + * -6 100 IG-HURT
    THEN THEN
  THEN
  IG-BLAST-ADVANCE ;
LIST: IG-CLEAN
  0 IG_I ! 0 IG_J ! IG_REMOVED C@ 128 AND IG_REMOVED C! \ bit 7 is for IG-NEXT-REMOVED
  BEGIN IG-NEXT-REMOVED DUP -1 = 0= WHILE
    DUP IG-FREE IF DROP ELSE
      IG_J @ IG_ORDER + C! 1 IG_J +! 1 IG_REMOVED C! 1 IG_FAILED C!
    THEN
  REPEAT DROP ;
LIST: IG-SKULL-ROLLS ( contacts -- )
  4 AND 0= 0
  BEGIN DUP 2 IG-ROLL 1+ < WHILE  \ oSkull draws the next loop bound on each test
    4 IG-ROLL DROP 4 IG-ROLL DROP 2 IG-ROLL DROP 6 IG-ROLL DROP  \ oBone Create
    3 IG-ROLL DROP OVER IF 3 IG-ROLL DROP THEN  \ one draw away from a wall, otherwise two
    4 IG-ROLL DROP
    1+
  REPEAT 2DROP ;
LIST: IG-TERRAIN-BREAK ( slot -- )
  DUP IG-TYPE@ IT_SKULL = 0= IF IG-BREAK-JAR EXIT THEN
  IG_CONTACT C@
  \ oSkull.gml:62-95 checks y speed after 154/256 gravity but before the bounce.
  DUP 2 AND IG_VY @ -154 < AND
  OVER 4 AND IG_VX @ DUP -512 < SWAP 512 > OR AND OR
  OVER 1 AND IG_VY @ 614 > AND OR IF
    IG-SKULL-ROLLS IG-MARK-DEAD 12 OLDNOISE C!
  ELSE 2DROP THEN ;
CODE IG-BREAK-FRAGILE ( slot -- )
  lda #$FC
  ldy #$BA             \ IG-TERRAIN-BREAK
  jmp IG_FAR
END-CODE
: IG-SPECIAL-TICK ( .. reason -- ) \ 9 and 10 are for item-arms.fth and item-altar.fth, 11 for this one
  DUP 9 = IF DROP IG-BLAST-BLOCKS EXIT THEN
  DUP 10 = IF DROP IG-BREAK-CELL IG-CHANGED EXIT THEN
  DUP 11 = IF DROP IG-CLEAN EXIT THEN
  DUP 7 = IF DROP IG-ATTACH-STICKY EXIT THEN
  DUP 8 = IF DROP SHOP-DIE EXIT THEN
  DUP 6 = IF DROP 2 IG_SLOT @ IG-VX@ IG-ROUND-PIXELS -4 20 IG-HURT IG_SLOT @ IG-MARK-DEAD EXIT THEN
  DUP 4 = IF DROP IG_SLOT @ IG-DETONATE EXIT THEN
  DUP 5 = IF DROP IG_SLOT @ 0 IG-DEPLOY DROP EXIT THEN
  DUP 2 = IF DROP IG_SLOT @ IG-BREAK-FRAGILE EXIT THEN
  3 = IF
    H_GEAR_LO C@ HG_MITT AND HERO-HELD? 0= AND H_DEAD @ H_STUN @ OR 0= AND IF
      IG_SLOT @ IG-BIRTH@ >R
      IG_SLOT @ 1 IG-PICK IF
        IG_SLOT @ IG-WAKE-ITEM IG_HELD ! R> IG_SLOT @ IG-BIRTH! EXIT
      THEN R> DROP
    THEN
    2 IG_SLOT @ IG-VX@ IG-ROUND-PIXELS -4 20 IG-HURT EXIT THEN
  IG_SLOT @ IG-ALIVE? 0= IF EXIT THEN
  IG_SLOT @ IG-TYPE@ IG_TYPE !
  IG_TYPE @ IT_EXPLOSION = IF IG-BLAST EXIT THEN
  IG_SLOT @ OEXTRA + DUP C@ DUP IF 1- SWAP C! ELSE 2DROP THEN
  IG_TYPE @ IT_ROPEEND = IF IG-EXTEND-ROPE THEN ;
LIST: IG-REST-BACKGROUND
  IG_REST_TODO C@ 0= QCOUNT C@ 24 U< 0= OR IF EXIT THEN
  IG_END 1+ C@ 3 U< 0= IG_BLAST_BUDGET C@ 2 = 0= OR IG_PRESSED C@ 240 AND OR IF EXIT THEN
  IG-NEXT-REST DUP -1 = IF DROP EXIT THEN
  DUP LIES-RIGHT IF DUP IG-OFFSET IG-REST DROP ELSE DROP THEN
  QTAIL C@ IG_SEEN C! GRID_EPOCH @ IG_GRID_EPOCH ! ;
: IG-POST-STEP ( collect -- )
  IF IG-COLLECT THEN IG_REMOVED C@ IF IG-CLEAN THEN
  IG-REST-BACKGROUND ;
