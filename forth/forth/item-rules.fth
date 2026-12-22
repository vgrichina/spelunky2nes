\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ H8a item rules. The physical integration is ITEM-STEP in items.fth.
DECIMAL
0 CONSTANT IG_PAD
2 CONSTANT IG_PRESSED
4 CONSTANT IG_END
6 CONSTANT IG_I
8 CONSTANT IG_J
10 CONSTANT IG_SLOT
12 CONSTANT IG_TYPE
14 CONSTANT IG_X
16 CONSTANT IG_Y
18 CONSTANT IG_VX
20 CONSTANT IG_VY
22 CONSTANT IG_NEW_SLOT
24 CONSTANT IG_BEST
26 CONSTANT IG_DISTANCE
28 CONSTANT IG_CONTACT
30 CONSTANT IG_SPEED
32 CONSTANT IG_TMP
34 CONSTANT IG_ROW
36 CONSTANT IG_COL
38 CONSTANT IG_X0
40 CONSTANT IG_X1
42 CONSTANT IG_Y0
44 CONSTANT IG_Y1
46 CONSTANT IG_BLAST_BIT
48 CONSTANT IG_R
50 CONSTANT IG_LOOT
52 CONSTANT IG_AGE
54 CONSTANT IG_SIDE
56 CONSTANT IG_DO_ACTION
58 CONSTANT IG_AGE_PHASE
59 CONSTANT IG_BLAST_BUDGET
56 CONSTANT IG_TERRAIN_LEFT \ action word is dead after the action dispatcher
57 CONSTANT IG_SCAN_KIND
\ The creature module owns the shared runtime RNG at the end of the mines KIND plane.
HEX
7190 CONSTANT IG_ORDER     \ 64 slots in creation order
71D0 CONSTANT IG_PREV
71D2 CONSTANT IG_MODE
71D4 CONSTANT IG_BOMBS
71D6 CONSTANT IG_ROPES
71D8 CONSTANT IG_HELD      \ slot, -1 when empty
71DA CONSTANT IG_COUNT
71DC CONSTANT IG_BLAST_USED
71DE CONSTANT IG_FAILED
71E0 CONSTANT IG_MONEY
71E2 CONSTANT IG_PENDING
71E4 CONSTANT IG_COLLECT_COUNTER
71E6 CONSTANT IG_REMOVED
71E8 CONSTANT IG_TREASURES
71EA CONSTANT IG_DIRTY
71EC CONSTANT IG_GRID_EPOCH
71EE CONSTANT IG_ITEM_EPOCH
71EF CONSTANT IG_REST_TODO
68DA CONSTANT IG_RANDOM
68D9 CONSTANT IG_MDIRTY
DECIMAL
\ OSTATUS bits: 7 removed, 6 hit by this whip, 5 explosion hit hero.
\ Bit 4 pending overlay, bit 3 static, bit 0 resting (shared with engine).
\ OHP is the mask of active explosions that hit an item. OEXTRA: safe countdown
\ (explosion: its bit). OFRAME: explosion frame or rope extension count.
\ OXF/OYF hold the birth clock. Sleeping objects need no age increments.
\ OFL bit 4 means registered by the item module.
CODE IG-W@ ( slot low-array -- word )
  lda 0,x
  clc
  adc 2,x
  sta H_PTR
  lda 1,x
  adc #0
  sta H_PTR+1
  ldy #0
  lda (H_PTR),y
  sta 2,x
  ldy #64
  lda (H_PTR),y
  sta 3,x
  inx
  inx
  rts
END-CODE
CODE IG-W! ( value slot low-array -- )
  lda 0,x
  clc
  adc 2,x
  sta H_PTR
  lda 1,x
  adc #0
  sta H_PTR+1
  ldy #0
  lda 4,x
  sta (H_PTR),y
  ldy #64
  lda 5,x
  sta (H_PTR),y
  .rep 6
  inx
  .end
  rts
END-CODE
: IG-X@ OXL IG-W@ ;
: IG-Y@ OYL IG-W@ ;
: IG-VX@ OVXL IG-W@ ;
: IG-VY@ OVYL IG-W@ ;
: IG-X! OXL IG-W! ;
: IG-Y! OYL IG-W! ;
: IG-VX! OVXL IG-W! ;
: IG-VY! OVYL IG-W! ;
: IG-BIRTH@ OXF IG-W@ ;
: IG-BIRTH! OXF IG-W! ;
: IG-AGE@ IG-BIRTH@ H_TIME @ SWAP - ;
: IG-TIMER@ OTIMERL IG-W@ ;
: IG-TIMER! OTIMERL IG-W! ;
: IG-TYPE@ OTYPE + C@ ;
: IG-STATUS@ OSTATUS + C@ ;
: IG-ALIVE? DUP IG-TYPE@ 0= 0= SWAP IG-STATUS@ 128 AND 0= AND ;
CODE IG_TREASURE_REG \ A=type, carry set if H8a treasure
  cmp #IT_GOLDCHUNK
  beq yes
  cmp #IT_GOLDNUGGET
  beq yes
  cmp #IT_GOLDBAR
  bcc no
  cmp #IT_RUBYBIG+1
  bcc yes
no: clc
  rts
yes: sec
  rts
END-CODE
CODE IG-MARK-DEAD ( slot -- )
  stx IG_TMP
  lda 0,x
  tax
  lda OTYPE,x
  beq done
  lda OSTATUS,x
  bmi done
  ora #128
  sta OSTATUS,x
  lda #1
  sta IG_REMOVED
  lda OTYPE,x
  jsr IG_TREASURE_REG
  bcc held
  dec IG_TREASURES
held: cpx IG_HELD
  bne done
  lda #255
  sta IG_HELD
  sta IG_HELD+1
done: ldx IG_TMP
  inx
  inx
  rts
END-CODE
: IG-ABS H_ABS ;
: IG-BOX2! ( x y w h -- ) SIZE2 2 + ! SIZE2 ! BOX2 2 + ! BOX2 ! ;
: IG-POINT-AT? ( slot -- f ) DUP IG-X@ SWAP IG-Y@ IG-POINT ;
CODE IG-ROLL ( n -- r ) \ n <= 255, shared xorshift16 + Weyl and multiply-high
  lda 0,x
  sta $5205
  lda IG_RANDOM+1
  lsr a
  lda IG_RANDOM
  ror a
  eor IG_RANDOM+1
  sta IG_RANDOM+1
  ror a
  eor IG_RANDOM
  sta IG_RANDOM
  eor IG_RANDOM+1
  sta IG_RANDOM+1
  clc
  lda IG_RANDOM+2
  adc #$87
  sta IG_RANDOM+2
  lda IG_RANDOM+3
  adc #$64
  sta IG_RANDOM+3
  clc
  lda IG_RANDOM
  adc IG_RANDOM+2
  sta IG_R
  lda IG_RANDOM+1
  adc IG_RANDOM+3
  sta IG_R+1
  lda IG_R
  sta $5206
  lda $5206
  sta IG_R
  lda IG_R+1
  sta $5206
  clc
  lda $5205
  adc IG_R
  lda $5206
  adc #0
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
: IG-OFFSET ( slot -- )
  IG-TYPE@ DUP IT_JAR = IF DROP 252 ITEM_OFFSET C! 250 ITEM_OFFSET 1+ C! EXIT THEN
  DUP IT_GOLDCHUNK = IF DROP 254 ITEM_OFFSET C! 254 ITEM_OFFSET 1+ C! EXIT THEN
  DUP IT_EXPLOSION = IF DROP 244 ITEM_OFFSET C! 244 ITEM_OFFSET 1+ C! EXIT THEN
  DROP 252 ITEM_OFFSET C! 252 ITEM_OFFSET 1+ C! ;
CODE IG_REGISTER_SLOT \ X=slot, preserve X; all item fields are private until adopted.
  ldy IG_COUNT
  cpy #64
  bcc room
  lda #1
  sta IG_FAILED
  rts
room:
  txa
  sta IG_ORDER,y
  inc IG_COUNT
  lda OFL,x
  ora #16
  sta OFL,x
  lda #0
  sta OSTATUS,x
  sta OHP,x
  lda H_TIME
  sec
  sbc IG_AGE_PHASE
  sta OXF,x
  lda H_TIME+1
  sbc #0
  sta OYF,x
  lda OTYPE,x
  jsr IG_TREASURE_REG
  bcc profile
  inc IG_TREASURES
profile: lda OTYPE,x
  cmp #IT_ROPE
  beq static
  cmp #IT_ROPETOP
  bne shapes
static: lda #8
  sta OSTATUS,x
  lda #8
  bne size
shapes:
  cmp #IT_JAR
  beq jar
  cmp #IT_GOLDCHUNK
  beq small
  cmp #IT_EXPLOSION
  beq explosion
  lda #8
  bne size
jar: lda #12
  sta OHEIGHT,x
  lda #8
  bne width
small: lda #4
  bne size
explosion: lda #24
size: sta OHEIGHT,x
width: sta OWIDTH,x
  rts
END-CODE
CODE IG-REGISTER ( slot -- )
  stx IG_TMP
  lda 0,x
  tax
  jsr IG_REGISTER_SLOT
  ldx IG_TMP
  inx
  inx
  rts
END-CODE
CODE IG_ADOPT
  lda ITEM_EPOCH
  cmp IG_ITEM_EPOCH
  beq done
  sta IG_ITEM_EPOCH
  stx IG_TMP
  ldx #0
loop: lda OTYPE,x
  beq next
  lda OFL,x
  and #18
  bne next
  lda OTYPE,x
  cmp #IT_ROCK
  beq adopt
  cmp #IT_JAR
  beq adopt
  cmp #IT_SKULL
  beq adopt
  cmp #IT_ROPE+1
  bcs next
  cmp #IT_BOMB
  bcs adopt
  jsr IG_TREASURE_REG
  bcc next
adopt:
  jsr IG_REGISTER_SLOT
next: inx
  cpx #64
  bcc loop
  ldx IG_TMP
done: rts
END-CODE
: IG-NEW ( type x y vx vy -- slot|-1 )
  IG_ALLOC_NATIVE DUP -1 = IF 1 IG_FAILED ! EXIT THEN DUP IG-REGISTER ;
: IG-INIT
  0 IG_COUNT ! 0 IG_MODE ! 0 IG_PREV ! 0 IG_BLAST_USED ! 0 IG_FAILED !
  0 IG_MONEY ! 0 IG_PENDING ! 0 IG_COLLECT_COUNTER ! 0 IG_REMOVED ! 0 IG_TREASURES ! 0 IG_DIRTY !
  0 IG_REST_TODO C! 0 IG_AGE_PHASE C!
  GRID_EPOCH @ IG_GRID_EPOCH !
  4 IG_BOMBS ! 4 IG_ROPES ! -1 IG_HELD !
  154 ITEM_GRAVITY ! 2048 ITEM_MAX_FALL ! 26 ITEM_STOP_SPEED ! 256 ITEM_BOUNCE_MIN !
  1 ITEM_SIDE_RATIO C! 2 ITEM_SIDE_RATIO 1+ C!
  4 ITEM_TOP_RATIO C! 5 ITEM_TOP_RATIO 1+ C!
  1 ITEM_BOUNCE_RATIO C! 2 ITEM_BOUNCE_RATIO 1+ C!
  3 ITEM_FRICTION_RATIO C! 10 ITEM_FRICTION_RATIO 1+ C!
  ITEM_EPOCH C@ 1- IG_ITEM_EPOCH C!
  IG_ADOPT ;
: IG-STATIC? ( type -- f ) DUP IT_ROPE = OVER IT_ROPETOP = OR SWAP IT_EXPLOSION = OR ;
: IG-WAKE-ITEM ( slot -- slot )
  DUP OFL + C@ 4 AND IF DUP IG-WAKE-OVERLAY 0= IF 1 IG_FAILED ! THEN THEN
  DUP OSTATUS + DUP C@ 238 AND SWAP C! ;
: HERO-HELD? IG_HELD @ -1 = 0= ;
: IG-DROP ( vx vy -- )
  IG_VY ! IG_VX !
  HERO-HELD? IF
    IG_HELD @ IG-BIRTH@ IG_AGE !
    IG_HELD @ IG_VX @ IG_VY @ IG-LAUNCH IF
      IG_HELD @ IG-WAKE-ITEM DROP IG_AGE @ IG_HELD @ IG-BIRTH! -1 IG_HELD !
    THEN
  THEN ;
CODE IG-VALUE ( type -- value )
  lda 0,x
  cmp #IT_GOLDCHUNK
  bne nugget
  lda #100
  ldy #0
  beq save
nugget: cmp #IT_GOLDNUGGET
  beq fivehundred
  cmp #IT_GOLDBAR
  bne bars
fivehundred: lda #<500
  ldy #>500
  bne save
bars: cmp #IT_GOLDBARS
  bne emerald
  lda #<1000
  ldy #>1000
  bne save
emerald: cmp #IT_EMERALDBIG
  bne sapphire
  lda #<800
  ldy #>800
  bne save
sapphire: cmp #IT_SAPPHIREBIG
  bne ruby
  lda #<1200
  ldy #>1200
  bne save
ruby: cmp #IT_RUBYBIG
  bne zero
  lda #<1600
  ldy #>1600
  bne save
zero: lda #0
  tay
save: sta 0,x
  sty 1,x
  rts
END-CODE
CODE IG_CREDIT
  lda IG_COLLECT_COUNTER
  beq balance
  dec IG_COLLECT_COUNTER
  rts
balance: lda IG_PENDING+1
  bne hundred
  lda IG_PENDING
  cmp #100
  bcc credit
hundred: lda #100
credit: sta IG_TMP
  lda IG_PENDING
  sec
  sbc IG_TMP
  sta IG_PENDING
  lda IG_PENDING+1
  sbc #0
  sta IG_PENDING+1
  lda IG_MONEY
  clc
  adc IG_TMP
  sta IG_MONEY
  bcc done
  inc IG_MONEY+1
done: rts
END-CODE
CODE IG_ABSREG \ A,Y signed velocity -> magnitude A,Y
  cpy #0
  bpl done
  sta IG_TMP
  sty IG_TMP+1
  lda #0
  sec
  sbc IG_TMP
  pha
  lda #0
  sbc IG_TMP+1
  tay
  pla
done: rts
END-CODE
CODE IG_ROCK_NEAR \ exact near test after movement, X=slot
  lda OXL,x
  sec
  sbc H_X
  sta IG_R
  lda OXH,x
  sbc H_X+1
  tay
  lda IG_R
  clc
  adc #9
  sta IG_R
  tya
  adc #0
  bne no
  lda IG_R
  cmp #19
  bcs no
  lda OYL,x
  sec
  sbc H_Y
  sta IG_R
  lda OYH,x
  sbc H_Y+1
  tay
  lda IG_R
  clc
  adc #8
  sta IG_R
  tya
  adc #0
  bne no
  lda IG_R
  cmp #17
  bcs no
  lda #1
  rts
no: lda #0
  rts
END-CODE
CODE IG_FAST_SPEED \ A = threshold in whole pixels; check saved 8.8 velocities
  sta IG_SPEED+1
  lda IG_VX
  ldy IG_VX+1
  jsr IG_ABSREG
  cpy IG_SPEED+1
  bcc yspeed
  bne fast
  cmp #0
  bne fast
yspeed: lda IG_VY
  ldy IG_VY+1
  jsr IG_ABSREG
  cpy IG_SPEED+1
  bcc slow
  bne fast
  cmp #0
  bne fast
slow: lda #0
  rts
fast: lda #1
  rts
END-CODE
CODE IG_FAST_ITEM \ A: 0 handled, 1 static event, 2 jar break, 3 rock hit, 4 detonate, 5 deploy
  stx IG_NEW_SLOT
  ldx IG_SLOT
  lda OTYPE,x
  beq handled
  lda OSTATUS,x
  bmi handled
  lda OTYPE,x
  sta IG_TYPE
  cmp #IT_EXPLOSION
  beq special
  cmp #IT_ROPEEND
  beq special
  cmp #IT_SPIDER
  beq special
  cmp #IT_SNAKE
  beq special
  lda OEXTRA,x
  beq timer
  dec OEXTRA,x
timer: lda IG_TYPE
  cmp #IT_BOMB
  bne held
  lda OTIMERL,x
  ora OTIMERH,x
  beq held
  lda OTIMERL,x
  bne ticklow
  dec OTIMERH,x
ticklow: dec OTIMERL,x
  lda OTIMERL,x
  ora OTIMERH,x
  bne held
  lda #4
  jmp result
held: cpx IG_HELD
  bne visible
  lda H_FACE+1
  bmi heldleft
  lda H_X
  clc
  adc #4
  sta OXL,x
  lda H_X+1
  adc #0
  jmp heldx
heldleft:
  lda H_X
  sec
  sbc #4
  sta OXL,x
  lda H_X+1
  sbc #0
heldx: sta OXH,x
  lda #2
  ldy H_STATE
  cpy #12
  bne heldy
  lda #4
heldy: clc
  adc H_Y
  sta OYL,x
  lda H_Y+1
  adc #0
  sta OYH,x
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
  jmp handled
visible: lda IG_TYPE
  cmp #IT_ROPETHROW
  beq motion
  cmp #IT_BOMB
  bne viewtest
  lda OSTATUS,x
  and #16
  bne handled
viewtest: jsr OBJECT_VISIBLE
  beq handled
motion:
  lda OSTATUS,x
  and #$FE
  sta OSTATUS,x
  lda IG_TYPE
  cmp #IT_JAR
  beq savemove
  cmp #IT_ROCK
  bne profile
  lda OEXTRA,x
  bne profile
savemove: lda OVXL,x
  sta IG_VX
  lda OVXH,x
  sta IG_VX+1
  lda OVYL,x
  sta IG_VY
  lda OVYH,x
  sta IG_VY+1
profile:
  lda #252
  sta ITEM_OFFSET
  sta ITEM_OFFSET+1
  lda IG_TYPE
  cmp #IT_JAR
  bne chunk
  lda #250
  sta ITEM_OFFSET+1
  jmp bounce
chunk: cmp #IT_GOLDCHUNK
  bne bounce
  lda #254
  sta ITEM_OFFSET
  sta ITEM_OFFSET+1
bounce: lda IG_TYPE
  jsr IG_TREASURE_REG
  lda #1
  bcc ratio
  lda #0
ratio: sta ITEM_BOUNCE_RATIO
  jsr IG_MOVE_NATIVE
  sta IG_CONTACT
  lda IG_TYPE
  cmp #IT_ROPETHROW
  bne ground
  lda OVYH,x
  bmi handled
  lda #5
  jmp result
ground: lda IG_CONTACT
  and #1
  beq collision
  lda OVXL,x
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  bne collision
  lda IG_TYPE
  cmp #IT_BOMB
  bne safeidle
  lda OSTATUS,x
  ora #16
  sta OSTATUS,x
  bne handled
safeidle:
  lda OEXTRA,x
  bne collision
  lda OSTATUS,x
  ora #17
  sta OSTATUS,x
  lda #1
  sta IG_REST_TODO
collision:
  lda IG_TYPE
  cmp #IT_JAR
  bne rock
  lda IG_CONTACT
  beq handled
  lda #3
  jsr IG_FAST_SPEED
  beq handled
breakjar: lda #2
  bne result
rock: cmp #IT_ROCK
  bne handled
  lda OEXTRA,x
  bne handled
  jsr IG_ROCK_NEAR
  beq handled
  lda #4
  jsr IG_FAST_SPEED
  beq handled
rockhit: lda #3
  bne result
special: lda #1
  bne result
handled: lda #0
result: ldx IG_NEW_SLOT
  rts
END-CODE
CODE IG_LOOP \ all slots in creation order; new objects wait until next step.
  stx IG_NEW_SLOT
  lda #0
  sta IG_AGE_PHASE
  sta IG_END+1
  lda IG_COUNT
  sta IG_END
  ldy #0
loop: cpy IG_END
  bcs done
  ldx IG_ORDER,y
  lda OSTATUS,x
  and #9
  beq active
  iny
  bne loop
active: sty IG_I
  stx IG_SLOT
  ldx IG_NEW_SLOT
  lda IG_END+1
  bne tick
  jsr IG_UPDATE_VIEW
tick: inc IG_END+1
  lda #0
  sta IG_SLOT+1
  jsr IG_FAST_ITEM
  cmp #0
  beq next
  dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  jsr IG_SPECIAL_NATIVE
next: ldy IG_I
  iny
  bne loop
done: ldx IG_NEW_SLOT
  rts
END-CODE

HEX
CODE IG_PREPARE ( pad -- )
  lda 0,x
  sta IG_PAD
  lda IG_PREV
  eor #$FF
  and IG_PAD
  sta IG_PRESSED
  lda IG_PAD
  sta IG_PREV
  lda #0
  sta IG_PAD+1
  sta IG_PRESSED+1
  sta IG_PREV+1
  lda #1
  sta IG_AGE_PHASE
  lda #2
  sta IG_BLAST_BUDGET
  lda H_TIME
  sta ITEM_TIME
  lda H_TIME+1
  sta ITEM_TIME+1
  inx
  inx
  rts
END-CODE
CODE IG_ACTION_TEST \ A=0 or 255
  lda H_WHIPPING
  bne yes
  lda H_STUN
  ora H_DEAD
  bne held
  lda IG_PRESSED
  and #$E0
  bne yes
  lda H_STATE
  cmp #H_FLIP
  bne no
held: lda IG_HELD+1
  bpl yes
no: lda #0
  rts
yes: lda #$FF
  rts
END-CODE
CODE IG_SUPPORT_EDIT \ X slot, A=1 if a queued KIND edit touched its support
  lda OHEIGHT,x
  lsr a
  clc
  adc OYL,x
  pha
  lda OYH,x
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  sta IG_ROW
  lda OWIDTH,x
  lsr a
  sta IG_R
  lda OXL,x
  sec
  sbc IG_R
  pha
  lda OXH,x
  sbc #0
  tay
  pla
  jsr PIXEL_CELL
  sta IG_X0
  lda IG_R
  sec
  sbc #1
  clc
  adc OXL,x
  pha
  lda OXH,x
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  sta IG_X1
  lda QCOUNT
  sta IG_COL
  ldy QHEAD
loop: lda QUEUE,y
  bpl next
  and #$7F
  cmp IG_X0
  bcc next
  cmp IG_X1
  bcc row
  bne next
row: lda QUEUE+1,y
  cmp IG_ROW
  beq hit
next: iny
  iny
  tya
  and #63
  tay
  dec IG_COL
  bne loop
  lda #0
  rts
hit: lda #1
  rts
END-CODE
CODE IG_WAKE_ALL
  lda IG_DIRTY
  bne wake
  lda GRID_EPOCH
  cmp IG_GRID_EPOCH
  bne wake
  lda GRID_EPOCH+1
  cmp IG_GRID_EPOCH+1
  beq done
wake: lda GRID_EPOCH
  sta IG_GRID_EPOCH
  lda GRID_EPOCH+1
  sta IG_GRID_EPOCH+1
  stx IG_TMP
  lda IG_DIRTY
  sta IG_SCAN_KIND
  ldy #0
loop: cpy IG_COUNT
  bcs finished
  ldx IG_ORDER,y
  lda OSTATUS,x
  and #$11
  beq next
  lda OFL,x
  and #4
  bne next
  lda IG_SCAN_KIND
  beq clear
  lda QCOUNT
  beq clear
  sty IG_J
  jsr IG_SUPPORT_EDIT
  ldy IG_J
  cmp #0
  beq next
clear:
  lda OSTATUS,x
  and #$EE
  sta OSTATUS,x
next: iny
  bne loop
finished:
  ldx IG_TMP
  lda #0
  sta IG_DIRTY
done: rts
END-CODE
DECIMAL
