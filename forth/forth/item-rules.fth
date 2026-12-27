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
59 CONSTANT IG_BLAST_BUDGET \ 2 means no blast this step; see IG-BLAST-READY
56 CONSTANT IG_TERRAIN_LEFT \ action word is dead after the action dispatcher
57 CONSTANT IG_SCAN_KIND
\ The creature module owns the shared runtime RNG at the end of the mines KIND plane.
HEX
7190 CONSTANT IG_ORDER     \ 64 slots in creation order
71D0 CONSTANT IG_PREV
71D1 CONSTANT IG_DEBRIS_BUDGET
71D2 CONSTANT IG_MODE
71D3 CONSTANT IG_COLLECT_COUNTER
71D4 CONSTANT IG_BOMBS
71D6 CONSTANT IG_ROPES
71D8 CONSTANT IG_HELD      \ slot, -1 when empty
71DA CONSTANT IG_COUNT     \ byte: items in creation order
71DC CONSTANT IG_MONEY_HI
71DE CONSTANT IG_FAILED
71DF CONSTANT IG_BLAST_USED
71E0 CONSTANT IG_MONEY
71E2 CONSTANT IG_PENDING
71E4 CONSTANT IG_PENDING_HI
71E6 CONSTANT IG_REMOVED
71E7 CONSTANT IG_DEBRIS_HEAD
71E8 CONSTANT IG_TREASURES
71E9 CONSTANT IG_DEBRIS_TAIL
71EA CONSTANT IG_DIRTY
71EB CONSTANT IG_AREA
71EC CONSTANT IG_GRID_EPOCH
71EE CONSTANT IG_ITEM_EPOCH
71EF CONSTANT IG_REST_TODO
7216 CONSTANT IG_QUEUE_LIMIT \ eight-byte records after the things sentinel
7217 CONSTANT IG_VIEW_X
7219 CONSTANT IG_VIEW_Y
70DA CONSTANT IG_RANDOM
70D9 CONSTANT IG_MDIRTY
7022 CONSTANT IG_TRAP_COUNT
70E0 CONSTANT IG_TRAP_COL
70EC CONSTANT IG_TRAP_ROW
70F8 CONSTANT IG_TRAP_STATE
DECIMAL
\ OSTATUS bits: 7 removed, 6 hit by this whip, 5 item centre in solid (explosion: hit hero).
\ Bit 1: it may lie partly in something solid, looked at in the next step.
\ Bit 4 pending overlay, bit 3 static, bit 2 outside logic view, bit 0 resting.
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
CODE IG-CANONICAL-TYPE ( type -- type )
  lda 0,x
  jsr IG_CANONICAL
  sta 0,x
  lda #0
  sta 1,x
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
  cmp #IT_BOMB
  bne classification
  jsr IG_DETACH_ONE
classification:
  lda OTYPE,x
  jsr IG_COLLECTABLE_REG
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
CODE IG_RANDOM_NEXT \ shared xorshift16 + Weyl; preserves X and Y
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
  rts
END-CODE
CODE IG_ROLL_REG \ A=n (1..255), A=result, preserves X and Y
  sta $5205
  jsr IG_RANDOM_NEXT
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
  rts
END-CODE
CODE IG-ROLL ( n -- r ) \ shared unsigned multiply-high
  lda 0,x
  sta $5205
  jsr IG_RANDOM_NEXT
  clc
  lda IG_RANDOM
  adc IG_RANDOM+2
  sta IG_R
  lda IG_RANDOM+1
  adc IG_RANDOM+3
  sta IG_R+1
  sta IG_TMP+1
  lda IG_R
  sta IG_TMP
  sta $5206
  lda $5206
  sta IG_R
  lda IG_R+1
  sta $5206
  clc
  lda $5205
  adc IG_R
  sta IG_CONTACT
  lda $5206
  adc #0
  ldy 1,x
  bne wide
  sta 0,x
  lda #0
  sta 1,x
  rts
wide: sta IG_CONTACT+1
  sty $5205
  lda IG_TMP
  sta $5206
  clc
  lda $5205
  adc IG_CONTACT
  lda $5206
  adc IG_CONTACT+1
  sta IG_CONTACT+1
  lda #0
  adc #0
  sta IG_CONTACT
  lda IG_TMP+1
  sta $5206
  clc
  lda $5205
  adc IG_CONTACT+1
  sta 0,x
  lda $5206
  adc IG_CONTACT
  sta 1,x
  rts
END-CODE
\ Seven rolls, with the same signed integer scatter values as the reference.
CODE IG_SCATTER_AXIS
  lda #5
  jsr IG_ROLL_REG
  clc
  adc 0,x
  sta 0,x
  bcc plus
  inc 1,x
plus:
  lda #5
  jsr IG_ROLL_REG
  sta IG_TMP
  lda 0,x
  sec
  sbc IG_TMP
  sta 0,x
  bcs minus
  dec 1,x
minus: rts
END-CODE
CODE IG_PIECE_VALUES ( type cx cy -- type x y vx vy )
  inx
  inx
  jsr IG_SCATTER_AXIS
  dex
  dex
  jsr IG_SCATTER_AXIS
  lda #4
  jsr IG_ROLL_REG
  sta IG_TMP
  lda #4
  jsr IG_ROLL_REG
  sta IG_R
  lda IG_TMP
  sec
  sbc IG_R
  .rep 4
  dex
  .end
  sta 3,x
  lda #3
  jsr IG_ROLL_REG
  clc
  adc #2
  sta 1,x
  lda #0
  sta 0,x
  sta 2,x
  rts
END-CODE
CODE IG-BRICK-VALUES ( -- type x y vx vy finished? )
  lda IG_BEST
  sta H_PTR
  lda IG_BEST+1
  sta H_PTR+1
  ldy #4
  .rep 4
  lda IG_RANDOM+I
  pha
  lda (H_PTR),y
  sta IG_RANDOM+I
  iny
  .end
  .rep 6
  dex
  .end
  ldy #1
  lda (H_PTR),y
  cmp #17
  beq nugget
  lda #IT_GOLDCHUNK
  bne puttype
nugget: lda #IT_GOLDNUGGET
puttype: sta 4,x
  lda #0
  sta 5,x
  iny
  lda (H_PTR),y
  sta 2,x
  lda #0
  sta 3,x
  iny
  lda (H_PTR),y
  sta 0,x
  lda #0
  sta 1,x
  .rep 4
  asl 2,x
  rol 3,x
  asl 0,x
  rol 1,x
  .end
  lda #8
  ora 2,x
  sta 2,x
  lda #8
  ora 0,x
  sta 0,x
  jsr IG_PIECE_VALUES
  ldy #7
  .rep 4
  lda IG_RANDOM+3-I
  sta (H_PTR),y
  pla
  sta IG_RANDOM+3-I
  dey
  .end
  ldy #1
  lda (H_PTR),y
  sec
  sbc #1
  sta (H_PTR),y
  and #15
  beq finished
  lda #0
  beq result
finished: lda #255
result: dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE IG-OFFSET ( slot -- )
  stx IG_TMP
  lda 0,x
  tax
  jsr IG_PROFILE_OFFSET
  ldx IG_TMP
  inx
  inx
  rts
END-CODE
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
  lda #2                 \ a new item, or an idol made across a cell edge, may overlap a wall
  ldy OSOURCE,x
  iny
  beq inwall
  ldy OTYPE,x
  cpy #IT_GOLDIDOL
  beq inwall
  ldy IG_AGE_PHASE     \ during play a solid may have moved over a sleeping item
  beq clear
  ldy H_BLOCKCOUNT
  bne inwall
clear: lda #0
inwall: sta OSTATUS,x
  lda #0
  sta OHP,x
  lda H_TIME
  sec
  sbc IG_AGE_PHASE
  sta OXF,x
  lda H_TIME+1
  sbc #0
  sta OYF,x
  lda OTYPE,x
  jsr IG_CANONICAL
  sta OTYPE,x
  jsr IG_COLLECTABLE_REG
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
  cmp #IT_PASTE
  bcc loot
  cmp #IT_PARAPICKUP+1
  bcs loot
  tay                  \ goods: setCollisionBounds of each object
  lda tall-IT_PASTE,y
  sta OHEIGHT,x
  lda wide-IT_PASTE,y
  bne width
loot: cmp #IT_JAR
  beq jar
  cmp #IT_GOLDCHUNK
  beq small
  cmp #IT_EMERALD
  beq small
  cmp #IT_SAPPHIRE
  beq small
  cmp #IT_RUBY
  beq small
  cmp #IT_CHEST
  beq chest
  cmp #IT_DICE
  beq chest
  cmp #IT_CRATE
  beq crate
  cmp #IT_FLARECRATE
  beq chest
  cmp #IT_GOLDBARS
  beq bars
  cmp #IT_LOCKEDCHEST
  beq locked
  cmp #IT_EXPLOSION
  beq explosion
  lda #8
  bne size
jar: lda #12
  sta OHEIGHT,x
  lda #8
  bne width
crate: lda OEXTRA,x
  sta OANIM,x
  lda #0
  sta OEXTRA,x
chest: lda #8
  sta OHEIGHT,x
  lda #12
  bne width
bars: lda #16
  sta OHEIGHT,x
  lda #14
  bne width
locked: lda #10
  sta OHEIGHT,x
  lda #12
  bne width
small: lda #4
  bne size
explosion: jsr IG_BLAST_BORN
  lda #24
size: sta OHEIGHT,x
width: sta OWIDTH,x
  rts
tall: .byte 8 10 8 8 8 8 8 8 10 12 12 14 14 12 12 12 12 13 8 12
wide: .byte 12 12 12 8 8 8 8 8 12 12 12 12 12 12 12 12 8 10 8 12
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
CODE IG_RECONCILE_DIAMONDS \ ghost replacements append in original creation order
  lda IG_COUNT
  sta IG_END
  lda #0
  sta IG_J
loop: ldy IG_J
  cpy IG_END
  bcs done
  ldx IG_ORDER,y
  lda OTYPE,x
  cmp #IT_DIAMOND
  bne next
  lda OFL,x
  and #16
  bne next
  stx IG_R+1
shift: iny
  cpy IG_COUNT
  bcs append
  lda IG_ORDER,y
  sta IG_ORDER-1,y
  jmp shift
append: dec IG_COUNT
  dec IG_TREASURES
  dec IG_END
  ldx IG_R+1
  lda #255
  sta OSOURCE,x
  jsr IG_REGISTER_SLOT
  jmp loop
next: inc IG_J
  bne loop
done: rts
END-CODE
CODE IG_ADOPT
  lda ITEM_EPOCH
  cmp IG_ITEM_EPOCH
  beq done
  sta IG_ITEM_EPOCH
  stx IG_TMP
  lda #0
  sta IG_SCAN_KIND
  ldx #0
loop: lda OTYPE,x
  beq next
  lda OFL,x
  and #1
  beq next
  lda OFL,x
  and #18
  bne next
  lda OTYPE,x
  jsr IG_CANONICAL
  cmp #IT_ARROW
  bne normal
  lda OANIM,x
  cmp #1
  bne adopt
  sta IG_SCAN_KIND
  bne next
normal:
  cmp #IT_ROCK
  bcc next
  cmp #IT_RUBYBIG+1
  bcc adopt
  cmp #IT_SKULL
  beq adopt
  cmp #IT_GOLDIDOL
  beq adopt
  cmp #IT_DICE
  bcc nugget
  cmp #IT_PARAPICKUP+1
  bcc adopt
nugget: cmp #IT_GOLDNUGGET
  beq adopt
  cmp #IT_FLARECRATE
  beq adopt
  cmp #IT_GOLDCHUNK
  bcc next               \ and no diamond: one without the mark is listed already, see below
  cmp #IT_DIAMOND
  bcs next
adopt: lda OSOURCE,x
  cmp #255
  beq made
  bit IG_SCAN_KIND
  bmi made
  txa                    \ the first that has woken: before it, what the last step made
  pha
  jsr IG_RECONCILE_DIAMONDS
  pla
  tax
  lda #128
  ora IG_SCAN_KIND
  sta IG_SCAN_KIND
made: jsr IG_REGISTER_SLOT
  lda OSOURCE,x
  cmp #255
  beq next
  lda OTYPE,x            \ its price, or the face of a die: see item-shop.fth
  cmp #IT_DICE
  bcc no_price
  cmp #IT_ANKH
  beq dear
  cmp #IT_PARAPICKUP+1   \ nugget and flare crate have none
  bcs no_price
dear: lda OEXTRA,x
  beq no_price
  bit IG_VOID            \ a shopkeeper was angry before it woke
  bpl priced
  ldy OTYPE,x
  cpy #IT_DICE
  beq priced
  and #2                 \ the prize stays one
  beq priced
  lda #3
priced: sta OANIM,x
  lda #1
  sta SHOP_GOODS
no_price:
  lda #0
  sta OEXTRA,x
  lda OFL,x
  ora #32
  sta OFL,x
next: inx
  cpx #64
  bcc loop
  lda IG_SCAN_KIND
  lsr a
  bcc restored
  \ Trap allocations are from the highest free slot down; preserve firing order.
  ldx #63
arrows: lda OTYPE,x
  cmp #IT_ARROW
  bne previous
  lda OFL,x
  and #18
  bne previous
  lda OANIM,x
  cmp #1
  bne previous
  jsr IG_REGISTER_SLOT
  lda H_TIME
  sta OXF,x
  lda H_TIME+1
  sta OYF,x
previous: dex
  bpl arrows
restored:                \ the ghost touches a gem behind all steps, oEmeraldBig.gml: its diamond is the last of what the step made
  bit IG_SCAN_KIND
  bmi placed
  jsr IG_RECONCILE_DIAMONDS
placed:
  ldx IG_TMP
done: rts
END-CODE
: IG-TRY-NEW ( type x y vx vy -- slot|-1 )
  IG_ALLOC_NATIVE DUP -1 = 0= IF DUP IG-REGISTER THEN ;
: IG-NEW ( type x y vx vy -- slot|-1 )
  IG-TRY-NEW DUP -1 = IF 1 IG_FAILED C! THEN ;
CODE IG-CENTRE ( cell -- pixel )
  lda 0,x
  ldy #0
  sty 1,x
  .rep 4
  asl a
  rol 1,x
  .end
  ora #8
  sta 0,x
  rts
END-CODE
CODE IG-FIXED ( pixels -- 8.8 )
  lda 0,x
  sta 1,x
  lda #0
  sta 0,x
  rts
END-CODE
CODE IG-QUEUE-INIT
  stx IG_TMP
  lda #0
  sta IG_DEBRIS_HEAD
  sta IG_DEBRIS_TAIL
  sta IG_QUEUE_LIMIT
  lda #<THINGS
  sta H_PTR
  lda #>THINGS
  sta H_PTR+1
  ldx #0
  ldy #0
loop: lda (H_PTR),y
  beq found
  lda H_PTR
  clc
  adc #4
  sta H_PTR
  bcc next
  inc H_PTR+1
next: inx
  cpx #160
  bcc loop
  bcs done
found: txa
  eor #255
  clc
  adc #160
  lsr a
  sta IG_QUEUE_LIMIT
 done: ldx IG_TMP
  rts
END-CODE
CODE IG_KNOW_BLOCKS \ remember where the push blocks are
  txa
  pha
  ldy #0
  ldx #0
loop: cpy H_BLOCKCOUNT
  bcs done
  cpy #28
  bcs done
  lda H_BLOCKS,x
  sta IG_OLDX,y
  lda H_BLOCKS+2,x
  sta IG_OLDY,y
  inx
  inx
  inx
  inx
  iny
  bne loop
done: pla
  tax
  rts
END-CODE
CODE IG_ALTAR_OFF \ see item-altar.fth. What Kali has given and punished stays
  lda #0
  sta BL_ON
  sta $7FFE            \ HEAD_TIME
  sta $7FFD            \ KALI_DARK: a dark level sets it after this
  lda #$FF
  .rep 4
  sta $7D00+I+I        \ KA_BODIES
  .end
  rts
END-CODE
CODE IG_FRESH \ what a level starts with
  lda #0
  sta IG_COUNT
  sta IG_MODE
  sta IG_PREV
  sta IG_PREV+1
  sta IG_BLAST_USED
  sta IG_FAILED
  sta IG_MONEY
  sta IG_MONEY+1
  sta IG_MONEY_HI
  sta IG_MONEY_HI+1
  sta IG_PENDING
  sta IG_PENDING+1
  sta IG_PENDING_HI
  sta IG_PENDING_HI+1
  sta IG_COLLECT_COUNTER
  sta IG_REMOVED
  sta IG_REMOVED+1
  sta IG_TREASURES
  sta IG_TREASURES+1
  sta IG_DIRTY
  sta IG_DIRTY+1
  sta IG_REST_TODO
  sta IG_AGE_PHASE
  sta IG_ATTACK
  sta IG_ATTACK+1
  sta IG_COOL
  sta IG_BOW
  sta IG_BOW+1
  sta IG_BOMBS+1
  sta IG_ROPES+1
  sta ITEM_GRAVITY+1
  sta ITEM_MAX_FALL
  sta ITEM_STOP_SPEED+1
  sta ITEM_BOUNCE_MIN
  sta IG_ARROWS
  sta IG_ARROWS+1
  lda #1
  sta ITEM_BOUNCE_MIN+1
  sta ITEM_SIDE_RATIO
  sta ITEM_BOUNCE_RATIO
  lda #2
  sta IG_BLAST_STATE
  sta ITEM_SIDE_RATIO+1
  sta ITEM_BOUNCE_RATIO+1
  lda #3
  sta ITEM_FRICTION_RATIO
  lda #4
  sta IG_BOMBS
  sta IG_ROPES
  sta ITEM_TOP_RATIO
  lda #5
  sta ITEM_TOP_RATIO+1
  lda #8
  sta ITEM_MAX_FALL+1
  lda #10
  sta ITEM_FRICTION_RATIO+1
  lda #26
  sta ITEM_STOP_SPEED
  lda #154
  sta ITEM_GRAVITY
  lda #255
  sta IG_HELD
  sta IG_HELD+1
  rts
END-CODE
CODE IG_FRESH_VIEW \ the picture and the map as they are now, the area is set after this
  lda #0
  sta IG_AREA
  lda LOGICX
  sta IG_VIEW_X
  lda LOGICX+1
  sta IG_VIEW_X+1
  lda LOGICY
  sta IG_VIEW_Y
  lda LOGICY+1
  sta IG_VIEW_Y+1
  lda GRID_EPOCH
  sta IG_GRID_EPOCH
  lda GRID_EPOCH+1
  sta IG_GRID_EPOCH+1
  lda QTAIL
  sta IG_SEEN
  lda H_BLOCKCOUNT
  sta IG_SEEN+1
  ldy ITEM_EPOCH
  dey
  sty IG_ITEM_EPOCH
  rts
END-CODE
: IG-INIT IG_ALTAR_OFF SHOP-INIT IG_FRESH IG-QUEUE-INIT IG_FRESH_VIEW IG_KNOW_BLOCKS IG_ADOPT ;
: IG-STATIC? ( type -- f ) DUP IT_ROPE = OVER IT_ROPETOP = OR SWAP IT_EXPLOSION = OR ;
: IG-WAKE-ITEM ( slot -- slot )
  DUP OFL + C@ 4 AND IF DUP IG-WAKE-OVERLAY 0= IF 1 IG_FAILED C! THEN THEN
  DUP OSTATUS + DUP C@ 234 AND 2 OR SWAP C! ;
: HERO-HELD? IG_HELD @ -1 = 0= ;
: IG-DROP ( vx vy -- )
  IG_VY ! IG_VX !
  HERO-HELD? IF
    IG_HELD @ OFL + C@ 2 AND IF \ a creature: its own code moves it
      IG_VX @ IG_HELD @ IG-VX! IG_VY @ IG_HELD @ IG-VY! -1 IG_HELD ! EXIT THEN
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
  bne smallgem
  lda #<1600
  ldy #>1600
  bne save
smallgem: cmp #IT_EMERALD
  bne bluegem
  lda #200
  ldy #0
  beq save
bluegem: cmp #IT_SAPPHIRE
  beq fourhundred
  cmp #IT_RUBY
  bne diamond
fourhundred: lda #<400
  ldy #>400
  bne save
diamond: cmp #IT_DIAMOND
  bne zero
  lda #<5000
  ldy #>5000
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
  ora IG_PENDING_HI
  ora IG_PENDING_HI+1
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
  lda IG_PENDING_HI
  sbc #0
  sta IG_PENDING_HI
  lda IG_PENDING_HI+1
  sbc #0
  sta IG_PENDING_HI+1
  lda IG_MONEY
  clc
  adc IG_TMP
  sta IG_MONEY
  bcc done
  inc IG_MONEY+1
  bne done
  inc IG_MONEY_HI
  bne done
  inc IG_MONEY_HI+1
done: rts
END-CODE
CODE IG-ADD-PENDING ( value -- )
  clc
  lda IG_PENDING
  adc 0,x
  sta IG_PENDING
  lda IG_PENDING+1
  adc 1,x
  sta IG_PENDING+1
  bcc done
  inc IG_PENDING_HI
  bne done
  inc IG_PENDING_HI+1
done: inx
  inx
  rts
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
CODE IG_BURIED_CHECK \ X slot, A=nonzero while still enclosed
  txa
  pha
  ldy IG_NEW_SLOT
  .rep 4
  dey
  .end
  lda OXL,x
  sta 2,y
  lda OXH,x
  sta 3,y
  lda OYL,x
  sta 0,y
  lda OYH,x
  sta 1,y
  tya
  tax
  jsr IG_POINT_STACK
  ldy 0,x
  pla
  tax
  tya
  beq free
  lda OEXTRA,x
  bne still
  lda OSTATUS,x
  ora #1
  sta OSTATUS,x
still: lda #1
  rts
free:
  lda OFL,x
  and #223
  sta OFL,x
  lda #0
done: rts
END-CODE
\ Identical treasure motions in one unchanged map share an exact result.
\ This matters when a chest or gold brick releases overlapping pieces.
CODE IG_PIXELS ( velocity -- pixels of this step )
  lda 0,x
  ldy 1,x
  jsr ITEM_PIXELS
  ldy #0
  sta 0,x
  cmp #0
  bpl plus
  dey
plus: sty 1,x
  rts
END-CODE
CODE IG_MOVE \ X = slot, A = contact bits. Check for solid when OSTATUS says it may be in a wall, has woken, or had its centre in solid.
  lda OSTATUS,x
  and #50
  beq free
  ldx IG_NEW_SLOT
  lda #$9A
  ldy #$F9
  jsr IG_FAR
  ldx IG_SLOT
  lda IG_CONTACT
  bmi free
  rts
free: jsr IG_MOVE_NATIVE
  pha
  lda #0
  sta DYN_NEAR_COUNT
  pla
  rts
END-CODE
CODE IG_TREASURE_MOTION
  ldy IG_SIDE+1
  cpy #64
  bcs compute
  lda OTYPE,x
  cmp OTYPE,y
  bne compute
  .rep 8
  lda OXL+I*64,x
  cmp IG_X+I
  bne compute
  .end
  .rep 8
  lda OXL+I*64,y
  sta OXL+I*64,x
  .end
  lda IG_CONTACT
  rts
compute:
  stx IG_SIDE+1
  .rep 8
  lda OXL+I*64,x
  sta IG_X+I
  .end
  lda OWIDTH,x
  lsr a
  eor #255
  clc
  adc #1
  sta ITEM_OFFSET
  lda OHEIGHT,x
  lsr a
  eor #255
  clc
  adc #1
  sta ITEM_OFFSET+1
  lda #0
  sta ITEM_BOUNCE_RATIO
  jsr IG_MOVE
  sta IG_CONTACT
  rts
END-CODE
CODE IG_FAST_TREASURE \ No held, rope, weapon or bomb event dispatch.
  lda OEXTRA,x
  beq buried
  dec OEXTRA,x
buried: lda OFL,x
  and #32
  beq visible
  jsr IG_BURIED_CHECK
  bne done
visible: jsr OBJECT_VISIBLE
  bne move
  lda OEXTRA,x
  bne done
  lda OSTATUS,x
  ora #4
  sta OSTATUS,x
  bne done
move:
  jsr IG_TREASURE_MOTION
  and #1
  beq done
  lda OSTATUS,x
  and #2
  ora OVXL,x
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  ora OEXTRA,x
  bne done
  lda OSTATUS,x
  ora #17
  sta OSTATUS,x
  lda #1
  sta IG_REST_TODO
done: ldx IG_NEW_SLOT
  lda #0
  rts
END-CODE
CODE IG_FAST_ITEM \ A: event number, or 0 when handled; bit 7 asks IG_LOOP to stick an arrow
  ldx IG_SLOT          \ IG_LOOP saved the Forth stack in IG_NEW_SLOT
  lda OSTATUS,x
  bmi handled
  lda OTYPE,x
  beq handled
  sta IG_TYPE
  cmp #IT_BOMB
  beq decay
  jsr IG_TREASURE_REG
  bcc nonloot
  jmp IG_FAST_TREASURE
nonloot: cmp #IT_ARROW
  bne events
  lda OANIM,x
  cmp #1
  bne decay
  lda #0
  sta OANIM,x
  jmp handled
events:
  cmp #IT_EXPLOSION
  beq special
  cmp #IT_ROPEEND
  beq special
  cmp #IT_SPIDER
  beq special
  cmp #IT_SNAKE
  beq special
decay: lda OEXTRA,x
  beq timer
  dec OEXTRA,x
timer: lda IG_TYPE
  cmp #IT_BOMB
  bne arrowtimer
  lda OANIM,x
  beq timercheck
  jsr IG_FOLLOW_ONE
  bne timercheck
  jsr IG_DETACH_ONE      \ the creature is gone
  jmp timercheck
arrowtimer:
  cmp #IT_ARROW
  bne held
timercheck:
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
held: lda OFL,x
  and #32
  beq carry
  jsr IG_BURIED_CHECK
  bne handled
carry: cpx IG_HELD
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
  lda IG_TYPE            \ light things 2 below his middle, jars and skulls at it, dice 2 above it, others 4
  cmp #IT_DICE
  beq die
  cmp #IT_JAR
  beq middle
  cmp #IT_SKULL
  beq middle
  cmp #IT_GOLDIDOL
  beq middle
  jsr IG_HEAVY_REG
  lda #2
  bcc duck
  lda #252
  bne duck
middle: lda #0
  beq duck
die: lda #254
duck:                    \ 2 lower while he ducks and is slower than 2, jars and skulls 4
  ldy H_STATE
  cpy #12
  bne heldy
  ldy H_VX+1
  cpy #2
  bcc low
  cpy #255
  beq low
  cpy #254
  bne heldy
  ldy H_VX
  beq heldy
low: clc
  adc #2
  cmp #2
  bne heldy
  ldy IG_TYPE
  cpy #IT_GOLDIDOL
  beq heldy
  asl a
heldy: ldy H_Y+1
  cmp #128
  bcc lower
  dey
lower: clc
  adc H_Y
  sta OYL,x
  tya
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
  cmp #IT_ARROW
  bne bombcheck
  lda OFRAME,x
  beq viewtest
  lda OEXTRA,x           \ in a wall: nothing more to do once both counters are at 0
  ora OTIMERL,x
  ora OTIMERH,x
  bne handled
  lda OSTATUS,x
  ora #8
  sta OSTATUS,x
  jmp handled
bombcheck:
  cmp #IT_BOMB
  bne viewtest
  lda OANIM,x
  bne handled
  lda OSTATUS,x
  and #16
  bne handled
viewtest: jsr OBJECT_VISIBLE
  bne motion
  lda OEXTRA,x
  bne handled
  lda IG_TYPE
  cmp #IT_BOMB
  beq timerwait
  cmp #IT_ARROW
  bne sleep
timerwait: lda OTIMERL,x
  ora OTIMERH,x
  bne handled
sleep: lda OSTATUS,x
  ora #4
  sta OSTATUS,x
  jmp handled
motion:
  lda OSTATUS,x
  and #$FE
  sta OSTATUS,x
  lda #255
  sta IG_SIDE+1
  lda IG_TYPE
  cmp #IT_JAR
  beq savemove
  cmp #IT_SKULL
  beq savemove
  cmp #IT_ARROW
  beq savemove
  cmp #IT_BOMB
  bne rockmove
  lda OFL,x
  and #64
  bne savemove
  beq profile
rockmove:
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
profile: jsr IG_PROFILE_OFFSET
  lda #1
  sta ITEM_BOUNCE_RATIO
  lda OFL,x
  bpl ordinarymotion
  lda #26
  sta ITEM_GRAVITY
  jsr IG_MOVE
  sta IG_CONTACT
  lda #154
  sta ITEM_GRAVITY
  lda IG_CONTACT
  beq moved
  lda OFL,x
  and #127
  sta OFL,x
  jmp moved
ordinarymotion:
  jsr IG_MOVE
  sta IG_CONTACT
moved:
  lda IG_TYPE
  cmp #IT_BOMB
  bne ropecheck
  lda OFL,x
  and #64
  beq ground
  lda OTIMERL,x
  ora OTIMERH,x
  beq ground
  lda IG_CONTACT
  beq stickyhit
  lda #0
  sta OVXL,x
  sta OVXH,x
  sta OVYL,x
  sta OVYH,x
stickyhit: lda #2
  jsr IG_FAST_SPEED
  beq ground             \ it may lie still, as any bomb
  lda #7
  jmp result
ropecheck:
  cmp #IT_ROPETHROW
  bne ground
  lda OVYH,x
  bmi handled
  lda #5
  jmp result
ground: lda IG_CONTACT
  and #1
  beq collision
  lda OSTATUS,x
  and #2
  ora OVXL,x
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
  cmp #IT_ARROW
  bne safetest
  lda OTIMERL,x
  ora OTIMERH,x
  bne collision
safetest:
  lda OEXTRA,x
  bne collision
  lda OSTATUS,x
  ora #17
  sta OSTATUS,x
  lda #1
  sta IG_REST_TODO
collision:
  lda IG_TYPE
  cmp #IT_ARROW
  beq arrow
  cmp #IT_SKULL
  beq fragile
  cmp #IT_JAR
  bne rock
fragile: lda IG_CONTACT
  beq handled
  ldy IG_TYPE
  cpy #IT_SKULL
  beq breakjar
  lda #3
  jsr IG_FAST_SPEED
  beq handled
breakjar: lda #2
  bne result
rock: cmp #IT_DICE
  bne stone
  lda OVXL,x
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  bne die8
  lda OFRAME,x
  and #2
  beq handled
die8: lda #8
  bne result
stone: cmp #IT_ROCK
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
arrow: lda IG_CONTACT
  and #4
  beq arrowhurt
  lda #6
  jsr IG_FAST_SPEED
  beq arrowhurt
  lda #$80             \ stick only after the creature hit has used the rebound
  bne arrowhero
arrowhurt: lda #0
arrowhero: pha
  lda OEXTRA,x
  bne endarrow
  jsr IG_ROCK_NEAR
  beq endarrow
  lda #3
  jsr IG_FAST_SPEED
  beq endarrow
  pla
  ora #6
  bne result
endarrow: pla
  jmp result
special: lda #1
  bne result
handled: lda #0
result: ldx IG_NEW_SLOT
  rts
END-CODE
CODE IG_STICK_ARROW \ The surviving arrow stops at the wall. Keeps X.
  ldy IG_SLOT
  lda #0
  sta OVXL,y
  sta OVXH,y
  sta OVYL,y
  sta OVYH,y
  lda #1
  sta OFRAME,y
  sta H_ARROWS
  rts
END-CODE
CODE IG_LOOP \ all slots in creation order; new objects wait until next step.
  stx IG_NEW_SLOT
  lda #255
  sta IG_SIDE+1
  lda #0
  sta IG_AGE_PHASE
  sta IG_END+1
  lda IG_BLAST_STATE     \ fixed start-of-loop count; newborn blasts wait until next step
  sta IG_BLAST_BUDGET
  lda IG_COUNT
  sta IG_END
  ldy #0
loop: cpy IG_END
  bcs done
  ldx IG_ORDER,y
  lda OSTATUS,x
  and #13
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
  bpl event
  pha
  jsr IG_STICK_ARROW
  pla
  and #$7F
  beq next
event: dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  lda #255
  sta IG_SIDE+1
  jsr IG_SPECIAL_NATIVE
  lda #255
  sta IG_SIDE+1
next: ldy IG_I
  iny
  jmp loop
done: ldx IG_NEW_SLOT
  rts
END-CODE
CODE IG_VIEW_WAKE
  lda LOGICX
  cmp IG_VIEW_X
  bne changed
  lda LOGICX+1
  cmp IG_VIEW_X+1
  bne changed
  lda LOGICY
  cmp IG_VIEW_Y
  bne changed
  lda LOGICY+1
  cmp IG_VIEW_Y+1
  beq done
changed:
  .rep 2
  lda LOGICX+I
  sta IG_VIEW_X+I
  lda LOGICY+I
  sta IG_VIEW_Y+I
  .end
  stx IG_TMP
  ldy #0
loop: cpy IG_COUNT
  bcs restore
  ldx IG_ORDER,y
  lda OSTATUS,x
  and #251
  sta OSTATUS,x
  iny
  bne loop
restore: ldx IG_TMP
done: rts
END-CODE

HEX
CODE IG_PREPARE ( pad -- )
  lda 0,x
  sta IG_PAD
  lda IG_PREV
  eor #$FF
  and IG_PAD
  and #$EF
  sta IG_PRESSED         \ bit 4: Select was let go, with neither A nor B down meanwhile. In IG_PREV: it is down so
  lda IG_PAD
  and #$20
  bne down
  lda IG_PREV
  and #$10
  ora IG_PRESSED
  sta IG_PRESSED
  lda #0
  beq other
down: lda IG_PAD
  and #$C0
  beq alone
  lda #0
  beq other
alone: lda IG_PRESSED
  and #$20
  lsr a
  ora IG_PREV
  and #$10
other: sta IG_PREV
  lda IG_PAD
  and #$EF
  ora IG_PREV
  sta IG_PREV
  lda #0
  sta IG_PAD+1
  sta IG_PRESSED+1
  lda #2
  sta IG_DEBRIS_BUDGET
  lda #1
  sta IG_AGE_PHASE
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
  ora H_WHIPTIMER      \ the whip is still out in the step in which he is free again
  bne yes
  lda H_STUN
  ora H_DEAD
  bne held
  lda IG_PRESSED
  and #$F0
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
CODE IG_WAKE_ALL \ a cell or a push block has changed since the last look: the things next to it wake. IG_LOOK in item-wake.fth
  lda IG_DIRTY
  bne look
  lda GRID_EPOCH
  cmp IG_GRID_EPOCH
  bne look
  lda GRID_EPOCH+1
  cmp IG_GRID_EPOCH+1
  beq done
look: lda #$9A
  ldy #$FC
  jmp IG_FAR
done: rts
END-CODE
DECIMAL
