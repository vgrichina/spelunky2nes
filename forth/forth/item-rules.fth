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
48 CONSTANT Q0          \ where a FAST word that is called leaves its answer; the items' are all pasted into walks
49 CONSTANT Q1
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
  cmp #IT_SKULL
  bne bomb
  lda #$FB
  ldy #$A5             \ FX_IMPACT in bank 123
  jsr IG_FAR
  jmp classification
bomb: cmp #IT_BOMB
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
LIST: IG-BOX2! ( x y w h -- ) SIZE2 2 + ! SIZE2 ! BOX2 2 + ! BOX2 ! ;
: IG-POINT-AT? ( slot -- f ) DUP IG-X@ SWAP IG-Y@ IG-POINT ;
CODE IG_RANDOM_NEXT \ IG_R and A = low and high byte of the next number. X and Y stay
  .fast RANDOM-NUMBER random.fth rts
END-CODE
CODE IG_ROLL_REG \ A=n (1..255), A=0..n-1. X and Y stay
  sta $5205
  jsr IG_RANDOM_NEXT
  .fast SHARED random.fth rts
END-CODE
CODE IG-ROLL ( n -- r ) \ the same for colon words: n is a byte
  lda 0,x
  jsr IG_ROLL_REG
  sta 0,x
  lda #0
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
seed: lda IG_RANDOM-4,y
  pha
  lda (H_PTR),y
  sta IG_RANDOM-4,y
  iny
  cpy #8
  bcc seed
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
  ldy #4
scale: asl 2,x
  rol 3,x
  asl 0,x
  rol 1,x
  dey
  bne scale
  .fast BRICK-CENTRE rare-items-geometry.fth jsr IG_PIECE_VALUES
  ldy #7
save: lda IG_RANDOM-4,y
  sta (H_PTR),y
  pla
  sta IG_RANDOM-4,y
  dey
  cpy #4
  bcs save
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
  lda #0
  sta OFACE,x          \ a gun or bow lies as it is made
  lda OFL,x
  ora #16
  sta OFL,x
  .fast REGISTER-ITEM items-motion.fth lda OTYPE,x
  cmp #IT_EXPLOSION
  beq explosion
  cmp #IT_FLARECRATE+1
  bcc low
  sbc #175               \ gold chunk, 231, follows the flare crate, 55
low: tay
  lda shape-IT_ROCK,y
  pha
  and #15
  sta OWIDTH,x
  pla
  .rep 4
  lsr a
  .end
  clc
  adc #1
  sta OHEIGHT,x
  ldy OSOURCE,x
  iny
  beq new                \ made in play, not by the level
  .fast WOKEN item-price.fth rts
new: rts
explosion: jsr IG_BLAST_BORN
  lsr OEXTRA,x         \ ABLAST of area-base.fth has begun to shake
  bcs shaken
  lda #5
  cmp SHAKE_COUNT
  bcc shaken
  sta SHAKE_COUNT
shaken: lda #24
  sta OHEIGHT,x
  sta OWIDTH,x
  rts
\ setCollisionBounds of each object, rock to flare crate, then gold chunk to ankh: 16 * (height - 1) + width
shape: .byte 120 184 124 124 156 120 120 254 120 120 120 120 120 120 120 120
  .byte 120 120 120 120 124 124 156 124 120 120 120 120 120 156 188 188
  .byte 220 220 188 188 188 184 202 120 188 120 120 120 120 120 124 52
  .byte 120 120 120 120 120 120 120 52 52 52 120 120 120 120 120 154
  .byte 120 188 120 120 120 120 220 216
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
