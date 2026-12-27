\ H8a step dispatch, after the hero action hooks.
DECIMAL
CODE IG-LIFT \ he turns over a ledge with an idol in his hands: it falls from 8 higher, characterStepEvent.gml 812
  lda H_STATE
  cmp #H_FLIP
  bne no
  ldy IG_HELD
  bmi no
  lda OTYPE,y
  cmp #IT_GOLDIDOL
  bne no
  lda OYL,y
  sbc #8
  sta OYL,y
  bcs no
  lda OYH,y
  sbc #0
  sta OYH,y
no: rts
END-CODE
: IG-ACTIONS
  H_STUN @ H_DEAD @ OR H_STATE @ H_FLIP = OR IF
    IG-LIFT BOW-FIRE H_FACE @ 0< IF -256 ELSE 256 THEN -1024 IG-DROP THEN
  0 IG_DO_ACTION !
  H_DEAD @ H_STUN @ OR 0= IF
    IG_PRESSED @ 16 AND IF \ Select, let go
      SHOP-PAY 0= IF IG_MODE C@ 1+ DUP 3 = IF DROP 0 THEN IG_MODE C! THEN THEN
    IG_PAD @ 32 AND 0= 0= IG_PRESSED @ 128 AND 0= 0= AND IF IG-USE-ROPE ELSE
    IG_PAD @ 32 AND 0= 0= IG_PRESSED @ 64 AND IG_BOW C@ IG_PRESSED @ 32 AND 0= 0= AND IG_PAD @ 64 AND 0= 0= AND OR 0= 0= AND IF IG-USE-BOMB ELSE
    IG_PRESSED @ 64 AND IF
      IG_PAD @ 8 AND IF IG-OPEN-NEAR ELSE 0 THEN 0= IF
        IG_MODE C@ DUP 1 = IF DROP IG-USE-BOMB ELSE
          2 = IF IG-USE-ROPE ELSE 64 IG_DO_ACTION ! THEN
        THEN
      THEN THEN THEN
    THEN
  THEN
  IG_DO_ACTION @ HERO-ACTIONS ;
: IG-HURT ( damage vx vy stun -- )
  H_DEAD @ H_INVINCIBLE @ OR IF 2DROP 2DROP EXIT THEN
  H_STIMER ! 1 H_STUN ! 0 H_LYING C! \ stun is never 0
  256 * H_VY ! 256 * H_VX ! H_HP @ SWAP - H_HP !
  H_HP @ 0 > 0= IF 1 H_DEAD ! THEN 30 H_INVINCIBLE ! ;
CODE IG-DETONATE ( slot -- ) \ replace the expiring object and append its new identity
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
reset: jsr IG_BLAST_BORN
  lda #IT_EXPLOSION
  sta OTYPE,x
  lda #17
  sta OFL,x
  lda #0
  sta OSTATUS,x
  sta OHP,x
  sta OHOLDER,x
  sta OEXTRA,x
  sta OFRAME,x
  sta OANIM,x
  sta OTIMERL,x
  sta OTIMERH,x
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  lda #24
  sta OWIDTH,x
  sta OHEIGHT,x
  lda H_TIME
  sta OXF,x
  lda H_TIME+1
  sta OYF,x
  ldy IG_I
shift: iny
  cpy IG_COUNT
  bcs append
  lda IG_ORDER,y
  sta IG_ORDER-1,y
  jmp shift
append: txa
  sta IG_ORDER-1,y
  dec IG_END
  dec IG_I
  ldx IG_TMP
  inx
  inx
  rts
END-CODE
CODE IG-BLAST-BOX \ frames 0, 3, 6, increasing measured envelopes
  stx IG_TMP
  ldx IG_SLOT
  ldy OFRAME,x
  lda offsets,y
  tay
  lda bounds,y
  clc
  adc OXL,x
  sta BOX2
  lda OXH,x
  adc #255
  sta BOX2+1
  lda bounds+1,y
  clc
  adc OYL,x
  sta BOX2+2
  lda OYH,x
  adc #255
  sta BOX2+3
  lda bounds+2,y
  sta SIZE2
  lda bounds+3,y
  sta SIZE2+2
  lda #0
  sta SIZE2+1
  sta SIZE2+3
  ldx #2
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
offsets: .byte 0 0 0 4 4 4 8
bounds: .byte 243 244 25 24 237 237 38 38 232 234 48 44
END-CODE
: IG-CHANGE ( c r -- ok ) >R >R 0 0 R> R> IG-EDIT
  DUP IF HERO-DIRTY 1 IG_DIRTY C! 1 IG_MDIRTY C! ELSE 1 IG_FAILED C! THEN ;
CODE IG_BRICK_BIG
  lda #4
  sta IG_LOOT
  lda #0
  sta IG_LOOT+1
  lda #IT_GOLDNUGGET
  sta IG_AGE
  rts
END-CODE
CODE IG_BRICK_SMALL
  lda #3
  sta IG_LOOT
  lda #0
  sta IG_LOOT+1
  lda #IT_GOLDCHUNK
  sta IG_AGE
  rts
END-CODE
CODE IG-BRICK-RECORD ( addr -- ) \ the queued brick, before any draws are skipped
  lda 0,x
  sta H_PTR
  lda 1,x
  sta H_PTR+1
  ldy #0
  tya
  sta (H_PTR),y
  iny
  lda IG_AGE
  cmp #IT_GOLDNUGGET
  bne small
  lda IG_LOOT
  ora #16
  bne count
small: lda IG_LOOT
count: sta (H_PTR),y
  iny
  lda IG_COL
  sta (H_PTR),y
  iny
  lda IG_ROW
  sta (H_PTR),y
  .rep 4
  iny
  lda IG_RANDOM+I
  sta (H_PTR),y
  .end
  inx
  inx
  rts
END-CODE
: IG-QUEUE-BRICK-FAST
  IG-QUEUE-ALLOC DUP -1 = IF DROP ELSE IG-BRICK-RECORD THEN
  IG_LOOT C@ IG-SKIP-DEBRIS ;
: IG-GOLD-BRICK
  IG_SIDE C@ DUP IT_BRICK_GOLD_LOOK = OVER IT_BRICK_BIG_LOOK = OR IF
    IT_BRICK_BIG_LOOK = IF IG_BRICK_BIG ELSE IG_BRICK_SMALL THEN
    IG-QUEUE-BRICK-FAST IG-FLUSH-DEBRIS
  ELSE DROP THEN ;
CODE IG-TRAP-AT ( -- index|-1 )
  lda IG_SCAN_KIND
  cmp #IK_ARROWLEFT
  beq scan
  cmp #IK_ARROWRIGHT
  bne no
scan: ldy #0
loop: cpy IG_TRAP_COUNT
  bcs no
  lda IG_TRAP_COL,y
  and #127
  cmp IG_COL
  bne next
  lda IG_TRAP_ROW,y
  cmp IG_ROW
  beq found
next: iny
  bne loop
no: lda #255
  tay
  bne result
found: tya
  ldy #0
result: dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
: IG-BREAK-TRAP
  IG-TRAP-AT DUP -1 = IF DROP EXIT THEN
  DUP IG_TRAP_STATE + C@ DUP 0= SWAP 128 = OR 0= IF
    IT_ARROW IG_COL C@ IG-CENTRE IG_ROW C@ IG-CENTRE 0 0 IG-LOOT-NEW
  THEN 0 SWAP IG_TRAP_STATE + C! ;
CODE IG-BREAK-COORDS ( -- col row )
  .rep 4
  dex
  .end
  lda IG_COL
  sta 2,x
  lda IG_ROW
  sta 0,x
  lda #0
  sta 1,x
  sta 3,x
  rts
END-CODE
: IG-BREAK-CELL ( flags -- ) \ of IG-CELL or IG-NEXT-EDIT: the cell IG_COL, IG_ROW breaks, and the spikes on it
  DUP 34 AND IF IG-BREAK-COORDS IG-CHANGE IF SHOP-WALL IG-BREAK-TRAP IG-GOLD-BRICK THEN THEN
  16 AND IF IG_COL C@ IG_ROW C@ 1- IG-CHANGE DROP THEN ;
CODE IG-CHANGED
  lda IG_DIRTY
  beq done
  lda #2
  sta IG_DIRTY
  jmp IG_WAKE_ALL
done: rts
END-CODE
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
: IG-BLAST-BLOCKS
  H_BLOCKCOUNT C@ DUP 0= IF DROP EXIT THEN >R
  0 IG_J ! BEGIN IG_J C@ H_BLOCKCOUNT C@ BL_ON C@ - U< WHILE
    IG_J C@ 4 * H_BLOCKS + DUP @ BOX ! 2 + @ BOX 2 + !
    16 BOXSIZE ! 16 BOXSIZE 2 + !
    TOUCH? IF BOX @ 16 - IG_X0 ! BOX 2 + @ 16 - IG_X1 ! IG-NEAR IG_SEEN 1+ DUP C@ 1- SWAP C! IG_J C@ LEVEL-BLOCK-REMOVE ELSE IG_J C@ 1+ IG_J C! THEN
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
CODE IG-BLAST-READY ( -- state ) \ 0 waiting, 1 existing blast, 2 first frame
  asl IG_BLAST_BUDGET
  bcs shared
ready: ldy IG_SLOT
  lda OEXTRA,y
  bne known
  lda #1
bit: bit IG_BLAST_USED
  beq take
  asl a
  bne bit
  lda #1
  sta IG_FAILED
  lda #0
  beq setbit
take: pha
  ora IG_BLAST_USED
  sta IG_BLAST_USED
  pla
setbit: sta OEXTRA,y
  sta IG_BLAST_BIT
  lda #2
  bne serviced
known: sta IG_BLAST_BIT
  lda #1
serviced: dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  sta OANIM,y
  rts
shared: lda IG_BLAST_BUDGET
  beq spent
  bmi decode
  jsr IG_BLAST_SELECT
  cmp #64
  bcs spent
  bcc check
decode: lsr a
  and #63
check: cmp IG_SLOT
  beq chosen
  ora #$C0             \ $C0 + chosen slot, or $80 when the turn is spent
  bne save
spent: lda #$80
save: sta IG_BLAST_BUDGET
  lda #0
  dex
  dex
  sta 0,x
  sta 1,x
  rts
chosen: lda #$80
  sta IG_BLAST_BUDGET
  jmp ready
END-CODE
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
  lda IG_COUNT
  sta IG_LOOT
  lda #0
  sta IG_LOOT+1
  sta IG_J
  sta IG_J+1
  rts
END-CODE
CODE IG-BLAST-ADVANCE
  ldy IG_SLOT
  lda OFRAME,y
  clc
  adc #1
  sta OFRAME,y
  cmp #10
  bne done
  \ Explosions are neither carried nor treasure. Retire the slot at the end of the loop.
  lda OSTATUS,y
  ora #$80
  sta OSTATUS,y
  lda #1
  sta IG_REMOVED
  lda IG_BLAST_BIT
  eor #255
  and IG_BLAST_USED
  sta IG_BLAST_USED
  dec IG_BLAST_STATE
  lda IG_BLAST_STATE
  cmp #$80
  bne done
  lda #3
  sta IG_BLAST_STATE
done: rts
END-CODE
: IG-BLAST
  IG-BLAST-READY DUP 0= IF DROP EXIT THEN
  2 = IF IG-CLEAR-BLAST-HITS MOBS-BLAST-BEGIN THEN
  IG-BLAST-TERRAIN
  IG-BLAST-HIT? IF
    IG-BLAST-BOX IG-BLAST-BLOCKS IG-BLAST-BOX IG-COARSE-BOX IG-BLAST-ORDER
    BEGIN IG-NEXT-BLAST DUP -1 = 0= WHILE IG-BLAST-OTHER REPEAT DROP
    MOBS-BLAST-BOX BL_ON C@ IF IG-BLAST-BOULDER IG-BLAST-BOX THEN
    IG_SLOT @ IG-STATUS@ 32 AND 0= IF IG-HERO-OVERLAP? IF
      IG_SLOT @ OSTATUS + DUP C@ 32 OR SWAP C!
      0 H_INVINCIBLE ! 10 H_X @ IG_SLOT @ IG-X@ < IF -1 ELSE 1 THEN 3 IG-ROLL 4 + * -6 100 IG-HURT
    THEN THEN
  THEN
  IG-BLAST-ADVANCE ;
: IG-CLEAN
  0 IG_I ! 0 IG_J ! IG_REMOVED C@ 128 AND IG_REMOVED C! \ bit 7 is for IG-NEXT-REMOVED
  BEGIN IG-NEXT-REMOVED DUP -1 = 0= WHILE
    DUP IG-FREE IF DROP ELSE
      IG_J @ IG_ORDER + C! 1 IG_J +! 1 IG_REMOVED C! 1 IG_FAILED C!
    THEN
  REPEAT DROP ;
: IG-SKULL-ROLLS ( contacts -- )
  4 AND 0= 0
  BEGIN DUP 2 IG-ROLL 1+ < WHILE  \ oSkull draws the next loop bound on each test
    4 IG-ROLL DROP 4 IG-ROLL DROP 2 IG-ROLL DROP 6 IG-ROLL DROP  \ oBone Create
    3 IG-ROLL DROP OVER IF 3 IG-ROLL DROP THEN  \ one draw away from a wall, otherwise two
    4 IG-ROLL DROP
    1+
  REPEAT 2DROP ;
: IG-TERRAIN-BREAK ( slot -- )
  DUP IG-TYPE@ IT_SKULL = 0= IF IG-BREAK-JAR EXIT THEN
  IG_CONTACT C@
  \ oSkull.gml:62-95 checks y speed after 154/256 gravity but before the bounce.
  DUP 2 AND IG_VY @ -154 < AND
  OVER 4 AND IG_VX @ DUP -512 < SWAP 512 > OR AND OR
  OVER 1 AND IG_VY @ 614 > AND OR IF
    IG-SKULL-ROLLS IG-MARK-DEAD
  ELSE 2DROP THEN ;
: IG-SPECIAL-TICK ( .. reason -- ) \ 9 and 10 are for item-arms.fth and item-altar.fth, 11 for this one
  DUP 9 = IF DROP IG-BLAST-BLOCKS EXIT THEN
  DUP 10 = IF DROP IG-BREAK-CELL IG-CHANGED EXIT THEN
  DUP 11 = IF DROP IG-CLEAN EXIT THEN
  DUP 7 = IF DROP IG-ATTACH-STICKY EXIT THEN
  DUP 8 = IF DROP SHOP-DIE EXIT THEN
  DUP 6 = IF DROP 2 IG_SLOT @ IG-VX@ IG-ROUND-PIXELS -4 20 IG-HURT IG_SLOT @ IG-MARK-DEAD EXIT THEN
  DUP 4 = IF DROP IG_SLOT @ IG-DETONATE EXIT THEN
  DUP 5 = IF DROP IG_SLOT @ 0 IG-DEPLOY DROP EXIT THEN
  DUP 2 = IF DROP IG_SLOT @ IG-TERRAIN-BREAK EXIT THEN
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
: IG-REST-BACKGROUND
  IG_REST_TODO C@ 0= QCOUNT C@ 24 U< 0= OR IF EXIT THEN
  IG_END 1+ C@ 3 U< 0= IG_BLAST_BUDGET C@ 2 = 0= OR IG_PRESSED C@ 240 AND OR IF EXIT THEN
  IG-NEXT-REST DUP -1 = IF DROP EXIT THEN
  DUP IG-TYPE@ IG-REST-LOOK IF DUP IG-OFFSET IG-REST DROP ELSE DROP THEN
  QTAIL C@ IG_SEEN C! GRID_EPOCH @ IG_GRID_EPOCH ! ;
: IG-POST-STEP
  IG_TREASURES C@ IF IG-COLLECT THEN IG_REMOVED C@ IF IG-CLEAN THEN
  IG-REST-BACKGROUND ;
