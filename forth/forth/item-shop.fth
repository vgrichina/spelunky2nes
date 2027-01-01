\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ item-shop.fth: bank 26: shops as in reference/world.js: prices, paying, theft, dice, the kiss, the damsel for sale, and picking up creatures.
\ Others come in through the doors at the end of the bank, see IG_SHOP_CALL in item-call.fth and build/hero/H8d-ABI.md.
\ The price of a thing (types paste .. paraPickup, the ankh) is a number in OANIM: 0 none, 1 for sale, 2 prize of the dice game, 3 that prize without its price.
\ Dice: OANIM = the face, OFRAME bit 0 rolled, bit 1 rolling.
DECIMAL
VARIABLE SHOP_BEST         \ slot, + 1: its distance; or number and sum of the dice
HEX
7CA2 CONSTANT SHOP_ROOM    \ the room that was asked about last, row * 4 + column; + 1: bit of its column
7FC7 CONSTANT SHOP_STYLE   \ 6 he can bet here, 7 he can pay for a kiss; in SHOP_AFTER his room. The count between the levels has it too
DECIMAL
CODE SHOP_IN \ IG_R = x, IG_SPEED = y: SHOP_ROOM, and carry set if it is a shop: shopAt() of the reference. X stays, A and Y are lost
  ldy #3
col: lda IG_R
  cmp xl-1,y
  lda IG_R+1
  sbc xh-1,y
  bcs c
  dey
  bne col
c: sty SHOP_ROOM
  lda bits,y
  sta SHOP_ROOM+1
  ldy #3
row: lda IG_SPEED
  cmp yl-1,y
  lda IG_SPEED+1
  sbc yh-1,y
  bcs r
  dey
  bne row
r: tya
  asl a
  asl a
  ora SHOP_ROOM
  sta SHOP_ROOM
  lda IG_ROOMS,y
  and SHOP_ROOM+1
  cmp #1
  rts
xl: .byte 176 80 240
xh: .byte 0 1 1
yl: .byte 144 16 144
yh: .byte 0 1 1
bits: .byte 1 2 4 8
END-CODE
CODE SHOP_SLOT_IN \ X = slot
  lda OXL,x
  sta IG_R
  lda OXH,x
  sta IG_R+1
  lda OYL,x
  sta IG_SPEED
  lda OYH,x
  sta IG_SPEED+1
  jmp SHOP_IN
END-CODE
CODE SHOP_HERO_IN \ the hero
  .rep 2
  lda H_X+I
  sta IG_R+I
  lda H_Y+I
  sta IG_SPEED+I
  .end
  jmp SHOP_IN
END-CODE
CODE SHOP_FIND \ A = type of a creature: carry set, X = its slot
  ldy #0
loop: cpy IG_CREATURES
  bcs none
  ldx IG_CORDER,y
  cmp OTYPE,x
  beq found
  iny
  bne loop
none: clc
found: rts               \ the comparison has set the carry
END-CODE
CODE SHOP_KEEPER \ Y = 0: carry set, X = slot of the first shopkeeper who lives; with Y as it comes back: the next one
next: lda #IT_SHOPKEEPER
  jsr SHOP_FIND+2
  bcc none
  iny
  lda OHP,x
  beq next
  bmi next
none: rts
END-CODE
CODE SHOP_SORT \ A = type: carry set if it is among what the shops sell. A, X, Y stay
  cmp #IT_ANKH
  beq yes
  cmp #IT_PASTE
  bcc no
  cmp #IT_PARAPICKUP+1
  bcs other
  sec
yes: rts
other: clc
no: rts
END-CODE
CODE SHOP_PRICED \ Y = slot: A, and the flag Z, not 0 if it has a price. X stays
  lda OTYPE,y
  cmp #IT_DAMSEL
  bne thing
  lda IG_LADY
  rts
thing: jsr SHOP_SORT
  bcc none
  lda OANIM,y
  cmp #3
  beq none
  cmp #0
  rts
none: lda #0
  rts
END-CODE
CODE SHOP_CLEAR \ nothing has a price any more. X stays
  txa
  pha
  lda #0
  sta SHOP_GOODS
  sta IG_LADY
  tay
loop: cpy IG_COUNT
  bcs done
  ldx IG_ORDER,y
  iny
  lda OTYPE,x
  jsr SHOP_SORT
  bcc loop
  lda OANIM,x
  cmp #2
  bcs prize
  lda #0
  beq put
prize: lda #3
put: sta OANIM,x
  jmp loop
done: pla
  tax
  rts
END-CODE
CODE SHOP_ANGER \ A = what he says, Y = slot of what he minds, FF: the hero, FE: each shopkeeper minds. X stays, Y is lost
  sta SHOP_GOODS+1
  lda IG_ANGRY
  pha
  jsr MI_AWAY
  jsr KEEPER_ANGER
  jsr MI_BACK
  pla
  cmp IG_ANGRY           \ nobody has become angry
  beq out
  lda SHOP_GOODS+1
  sta IG_SAY
  jmp SHOP_CLEAR
out: rts
END-CODE
CODE SHOP-ANGER ( say|who -- ) \ who in the high byte
  lda 0,x
  ldy 1,x
  inx
  inx
  jmp SHOP_ANGER
END-CODE
CODE SHOP_BEFORE \ oPlayer1.gml:812-830: he stands outside with something unpaid. X = stack pointer
  lda IG_HELD+1
  bmi out
  lda H_STUN
  ora H_DEAD
  bne out
  lda H_STATE
  cmp #H_FLIP
  beq out                \ he lets it go in this step
  ldy IG_HELD
  jsr SHOP_PRICED
  beq out
  jsr SHOP_HERO_IN
  bcs out
  jmp $DFD9              \ SHOP_STEAL
out: rts
END-CODE
CODE SHOP_AFTER \ oItem.gml:58-80, oDice.gml:25-32: what is outside is no longer for sale; then MCOST for the shopkeeper
  stx SHOP_SP
  lda IG_VOID
  lsr a
  bcc angry
  lda SHOP_GOODS
  beq angry
  jsr SHOP_CLEAR
angry: lda IG_ANGRY
  cmp IG_KEEPERS         \ all of them
  beq cost
  ldy #0
  sty SHOP_BEST          \ is there a bomb? SHOP_END asks
  lda IG_LADY            \ the damsel for sale is an oItem too
  beq loop
  lda #IT_DAMSEL
  jsr SHOP_FIND
  ldy #0
  bcs look
loop: cpy IG_COUNT
  bcs cost
  ldx IG_ORDER,y
  iny
  lda OTYPE,x
  cmp #IT_DICE
  bcc loop
  cmp #IT_PARAPICKUP+1
  bcs bomb
ware: lda OSTATUS,x
  and #$85               \ removed, out of view, at rest
  bne loop
  lda OTYPE,x
  cmp #IT_DICE
  beq look
  lda OANIM,x
  cmp #1
  bne loop
look: sty SHOP_SP+1
  jsr SHOP_SLOT_IN
  bcs next
  jsr IG_UPDATE_VIEW
  jsr OBJECT_VISIBLE
  cmp #0
  beq next
  lda OTYPE,x
  cmp #IT_PASTE          \ dice and the damsel are below
  bcc mind
  lda #0
  sta OANIM,x
mind: txa
  tay
  lda #10
  jsr SHOP_ANGER
next: ldy SHOP_SP+1
  jmp loop
bomb: cmp #IT_ANKH
  beq ware
  cmp #IT_BOMB
  bne loop
  sta SHOP_BEST
  bne loop
cost: lda #0
  sta IG_COST
  sta IG_KEPT
  lda IG_HELD+1
  bmi out
  ldy IG_HELD
  jsr SHOP_PRICED
  beq out
  inc IG_COST
  jsr SHOP_HERO_IN
  bcc out
  lda SHOP_ROOM
  sta SHOP_STYLE
  ldy #0                 \ who lives, is in the same shop and does not keep the dice, goes after him
keep: jsr SHOP_KEEPER
  bcc out
  lda OEXTRA,x
  and #7
  cmp #6
  beq keep
  sty SHOP_BEST+1
  jsr SHOP_SLOT_IN
  lda SHOP_ROOM
  cmp SHOP_STYLE
  bne kept
  lda OEXTRA,x
  lsr a
  lsr a
  lsr a
  and #7
  tay
  lda bits,y
  ora IG_KEPT
  sta IG_KEPT
kept: ldy SHOP_BEST+1
  bne keep
out: ldx SHOP_SP
  rts
bits: .byte 1 2 4 8 16 32 64 128
END-CODE
\ --- distances between boxes, as closeBox of reference/creatures.js ---
CODE SHOP_DELTA \ Y = 0 or 2: A = distance of BOX and BOX2 in x or y, at most 255. X stays
  lda BOX,y
  sec
  sbc BOX2,y
  sta IG_R
  lda BOX+1,y
  sbc BOX2+1,y
  bmi other
  sta IG_R+1
  lda SIZE2,y
  jmp width
other: lda BOX2,y
  sec
  sbc BOX,y
  sta IG_R
  lda BOX2+1,y
  sbc BOX+1,y
  sta IG_R+1
  lda BOXSIZE,y
width: sta IG_SPEED
  lda IG_R
  sec
  sbc IG_SPEED
  sta IG_R
  lda IG_R+1
  sbc #0
  bcc touch
  bne far
  lda IG_R
  adc #0                 \ carry is set: one more
  bcs far
  rts
touch: lda #0
  rts
far: lda #255
  rts
END-CODE
CODE SHOP_NEAR \ A = square of the distance / 256: carry set if they are nearer
  sta IG_SPEED+1
  ldy #0
  jsr SHOP_DELTA
  sta $5205
  sta $5206
  lda $5205
  sta IG_X
  lda $5206
  sta IG_X+1
  ldy #2
  jsr SHOP_DELTA
  sta $5205
  sta $5206
  lda $5205
  clc
  adc IG_X
  lda $5206
  adc IG_X+1
  bcs no
  cmp IG_SPEED+1
  bcs no
  sec
  rts
no: clc
  rts
END-CODE
CODE SHOP_BOX2 \ X = creature: BOX2, SIZE2 from its place, IG_X = to the right, IG_Y = down, IG_VX = width, IG_VY = height
  clc
  lda OXL,x
  adc IG_X
  sta BOX2
  lda OXH,x
  adc IG_X+1
  sta BOX2+1
  clc
  lda OYL,x
  adc IG_Y
  sta BOX2+2
  lda OYH,x
  adc IG_Y+1
  sta BOX2+3
  lda IG_VX
  sta SIZE2
  lda IG_VY
  sta SIZE2+2
  lda #0
  sta SIZE2+1
  sta SIZE2+3
  rts
END-CODE
CODE SHOP_UNMADE_NEAR \ A burning bomb can anger keepers beyond the wake window.
  lda MKMADE
  eor IG_KEEPERS
  beq done
  sta IG_Y
  ldx #0
find: lsr IG_Y
  bcc next
  stx SHOP_BEST+1
  lda MKTURN,x
  jsr cell
  ora #2
  sta BOX2
  sty BOX2+1
  lda MKFIRE,x
  and #$7F               \ SHOP_INIT marks the unspawned keeper's row
  jsr cell
  sta BOX2+2
  sty BOX2+3
  lda #12
  sta SIZE2
  lda #16
  sta SIZE2+2
  lda #0
  sta SIZE2+1
  sta SIZE2+3
  lda #36                 \ 96 pixels squared, divided by 256
  jsr SHOP_NEAR
  bcs found
  ldx SHOP_BEST+1
next: inx
  lda IG_Y
  bne find
done: clc
found: rts
cell: pha                 \ A, Y = coordinate in pixels
  .rep 4
  lsr a
  .end
  tay
  pla
  .rep 4
  asl a
  .end
  rts
END-CODE
CODE SHOP_END \ last of all in a step, when the creatures have moved too: shopRules() of the reference
  stx SHOP_SP
  lda #0
  sta IG_AGE_PHASE
  lda IG_VOID
  bne goods
  lda ROWS
  cmp #38               \ the ice caves let a shopkeeper fall out of the room
  bne goods
  lda MKMADE
  cmp IG_KEEPERS
  bne goods             \ a keeper who has yet to wake still counts
  ldy #0
  jsr SHOP_KEEPER
  ldx SHOP_SP
  bcs goods
  inc IG_VOID
goods: lda SHOP_GOODS
  ora IG_LADY
  beq priced
  lda IG_VOID
  and #1
  ora IG_THIEF
  ora IG_MURDER
  beq priced
  jsr SHOP_CLEAR
priced: lda IG_VOID      \ once only, oShopkeeper.gml:396-403: a prize that comes later keeps its price. Bit 7: what wakes later has none
  beq whole
  lda #$80
  sta IG_VOID
whole:
  lda IG_ANGRY
  cmp IG_KEEPERS
  beq bet
  lda SHOP_BEST
  beq bet
  ldy #0                 \ oBomb.gml:50-62: a burning bomb in the shop, nearer than 96 to him
loop: cpy IG_COUNT
  bcs bet
  ldx IG_ORDER,y
  iny
  lda OTYPE,x
  cmp #IT_BOMB
  bne loop
  lda OSTATUS,x
  bmi loop
  lda OTIMERL,x
  ora OTIMERH,x
  beq loop
  sty SHOP_SP+1
  jsr SHOP_SLOT_IN
  bcc next
  jsr IG_PROFILE_OFFSET
  jsr ITEM_BOX
  ldy #0                 \ is one of them near, dead or alive? Then all mind
keeper: lda #IT_SHOPKEEPER
  jsr SHOP_FIND+2
  bcc unmade
  sty SHOP_BEST+1
  lda #2
  sta IG_X
  lda #0
  sta IG_X+1
  sta IG_Y
  sta IG_Y+1
  lda #12
  sta IG_VX
  lda #16
  sta IG_VY
  jsr SHOP_BOX2
  lda #36
  jsr SHOP_NEAR
  ldy SHOP_BEST+1
  iny
  bcc keeper
anger: lda #12
  ldy #$FE
  jsr SHOP_ANGER
  jmp bet
unmade: jsr SHOP_UNMADE_NEAR
  bcs anger
next: ldy SHOP_SP+1
  bne loop
bet: lda IG_BET          \ oShopkeeper.gml:213-277
  beq out
  ldy #0
house: jsr SHOP_KEEPER
  bcc out
  lda OEXTRA,x
  and #7
  cmp #6
  bne house
  lda OXF,x
  bne house
  sta SHOP_BEST
  sta SHOP_BEST+1
  tay
dice: cpy IG_COUNT
  bcs thrown
  ldx IG_ORDER,y
  iny
  lda OTYPE,x
  cmp #IT_DICE
  bne dice
  lda OFRAME,x
  lsr a
  bcc out
  inc SHOP_BEST
  lda OANIM,x
  clc
  adc SHOP_BEST+1
  sta SHOP_BEST+1
  bne dice
thrown: lda SHOP_BEST
  cmp #2
  bne out
  ldx SHOP_SP
  jmp $DFD6              \ SHOP_SETTLE
out: ldx SHOP_SP
  rts
END-CODE
\ --- money ---
CODE SHOP-AFFORD? ( price-lo price-hi -- f )
  lda IG_MONEY
  cmp 2,x
  lda IG_MONEY+1
  sbc 3,x
  lda IG_MONEY_HI
  sbc 0,x
  lda IG_MONEY_HI+1
  sbc 1,x
  lda #0
  sbc #0
  eor #255
  inx
  inx
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE SHOP-SPEND ( price-lo price-hi -- )
  sec
  lda IG_MONEY
  sbc 2,x
  sta IG_MONEY
  lda IG_MONEY+1
  sbc 3,x
  sta IG_MONEY+1
  lda IG_MONEY_HI
  sbc 0,x
  sta IG_MONEY_HI
  lda IG_MONEY_HI+1
  sbc 1,x
  sta IG_MONEY_HI+1
  .rep 4
  inx
  .end
  rts
END-CODE
CODE SHOP-PRICED? ( slot -- f )
  ldy 0,x
  jsr SHOP_PRICED
  beq save
  lda #255
save: sta 0,x
  sta 1,x
  rts
END-CODE
CODE SHOP-PRICES \ in hundreds, paste to paraPickup
  .byte 30 100 25 20 150 50 70 10 25 50 80 80 40 120 40 30 80 200 100 20
END-CODE
: SHOP_COST ( slot -- price-lo price-hi ) \ 0: none. scrInitItemPrices and scrShopItemsGen
  DUP SHOP-PRICED? 0= IF DROP 0 0 EXIT THEN
  DUP IG-TYPE@ IT_DAMSEL = IF DROP IG_LEVEL C@ 15000 UM* EXIT THEN
  DUP IG-TYPE@ IT_ANKH = IF DROP 50000 0 EXIT THEN   \ oAnkh.gml: in every level
  DUP OANIM + C@ 1 = IG_LEVEL C@ 2 > AND IF IG_LEVEL C@ 8 + 10 * ELSE 100 THEN
  SWAP IG-TYPE@ IT_PASTE - ['] SHOP-PRICES 2 + + C@ UM* ;
: SHOP-SUPPLY ( slot n addr -- ) DUP @ ROT + 99 MIN SWAP ! IG-MARK-DEAD ;
: SHOP-TAKE ( slot -- ) \ acquire() of the reference
  DUP IG-TYPE@ IT_DAMSEL = IF DROP 0 IG_LADY C! EXIT THEN
  DUP OANIM + DUP C@ 2 = IF 3 ELSE 0 THEN SWAP C!
  DUP IG-TYPE@
  DUP IT_BOMBBAG = IF DROP 3 IG_BOMBS SHOP-SUPPLY EXIT THEN
  DUP IT_BOMBBOX = IF DROP 12 IG_BOMBS SHOP-SUPPLY EXIT THEN
  DUP IT_ROPEPILE = IF DROP 3 IG_ROPES SHOP-SUPPLY EXIT THEN
  IG-GEAR? IF IG-ACQUIRE-GEAR ELSE DROP THEN ;
: SHOP_STEAL IG_HELD @ SHOP-TAKE -246 SHOP-ANGER ;   \ FF0A
: SHOP_WALL ( -- ) \ oSolid.gml, Destroy: a wall of the shop is broken; oBlock has its own event
  IG_SCAN_KIND C@ DUP IK_SHOPSOLID = OVER IK_SHOPBRICK = OR SWAP IK_SHOPSMOOTH = OR IF -501 SHOP-ANGER THEN ;   \ FE0B
CODE SHOP-CALM? ( -- f ) \ he can pay: in the shop, not wanted, and the shopkeeper lives
  stx SHOP_SP
  lda IG_SHOP
  bmi no
  lda IG_THIEF
  ora IG_MURDER
  bne no
  jsr SHOP_HERO_IN
  bcc no
  ldy #0
  jsr SHOP_KEEPER
  bcc no
  lda #6                 \ oPlayer1.gml:1690: does he keep the dice?
  ldy SHOP_ROOM
  cpy SHOP_DICE
  beq kind
  lda SHOP_DICE+1
kind: sta SHOP_STYLE
  lda #255
  bne save
no: lda #0
save: ldx SHOP_SP
  dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE SHOP-LADY ( -- slot|-1 ) \ for sale, not in his arms, and nearer than 16 to him
  stx SHOP_SP
  lda IG_LADY
  beq none
  lda #IT_DAMSEL
  jsr SHOP_FIND
  bcc none
  cpx IG_HELD
  beq none
  lda #252
  sta IG_X
  sta IG_Y
  lda #255
  sta IG_X+1
  sta IG_Y+1
  lda #8
  sta IG_VX
  lda #12
  sta IG_VY
  jsr SHOP_BOX2
  jsr IG_BOX_HERO
  lda #1
  jsr SHOP_NEAR
  bcc none
  txa
  ldy #0
  beq save
none: lda #255
  tay
save: ldx SHOP_SP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
: SHOP-BET ( -- say ) \ oPlayer1.gml:1690-1707
  IG_BET C@ IF 3 EXIT THEN
  IG_LEVEL C@ 500 * 1000 + 0 2DUP SHOP-AFFORD? IF SHOP-SPEND 1 IG_BET C! 2 ELSE 2DROP 4 THEN ;
: SHOP-KISS ( poor? -- ) \ oPlayer1.gml:1708-1732
  SHOP-LADY DUP -1 = IF 2DROP EXIT THEN
  OVER 0= IG_LEVEL C@ 5000 UM* SHOP-AFFORD? AND IF
    IG_LEVEL C@ 5000 UM* SHOP-SPEND  H_HP @ 1+ 99 MIN H_HP !
    6 OVER OXF + C!  20 SWAP OTIMERL + C!  DROP 5
  ELSE DROP 128 AND 6 OR THEN IG_SAY C! ;     \ + 128: too poor for what he held, so it is her own price
: SHOP-HOLDS ( -- used poor ) \ oPlayer1.gml:1630-1689
  HERO-HELD? 0= IF 0 0 EXIT THEN
  IG_HELD @ SHOP_COST 2DUP OR 0= IF 2DROP 0 0 EXIT THEN
  2DUP SHOP-AFFORD? IF SHOP-SPEND IG_HELD @ IG-RECORD-PURCHASE SHOP-TAKE -1 0 EXIT THEN
  2DROP 1 IG_SAY C! 0 0 IG-DROP -1 -1 ;
: SHOP_PAY ( -- f ) \ pay() of the reference: the thing in his hands, then the bet or the kiss
  SHOP-CALM? 0= IF 0 EXIT THEN
  SHOP-HOLDS
  SHOP_STYLE C@ 6 = IF 2DROP SHOP-BET IG_SAY C! -1 EXIT THEN
  SHOP_STYLE C@ 7 = IF SHOP-KISS DROP -1 EXIT THEN
  DROP ;
\ --- the dice ---
: SHOP_DIE \ oDice.gml:225-239, after a die has moved
  IG_SLOT @ IG-VX@ IG-ABS 512 > IG_SLOT @ IG-VY@ IG-ABS 512 > OR IF
    6 IG-ROLL 1+ IG_SLOT @ OANIM + C!
    IG_BET C@ IF IG_SLOT @ OFRAME + DUP C@ 2 OR SWAP C! THEN EXIT THEN
  IG_CONTACT C@ 1 AND IG_SLOT @ OFRAME + C@ 2 AND 0= 0= AND IG_SLOT @ IG-VY@ 0= AND IF
    IG_SLOT @ OFRAME + C@ 1 AND IF IG_SLOT C@ 256 * 10 + SHOP-ANGER THEN
    1 IG_SLOT @ OFRAME + C!
  THEN ;
CODE SHOP-FIND-PRIZE ( -- slot|-1 )
  stx SHOP_SP
  ldy #0
loop: cpy IG_COUNT
  bcs none
  ldx IG_ORDER,y
  iny
  lda OTYPE,x
  jsr SHOP_SORT
  bcc loop
  lda OSTATUS,x
  bmi loop
  lda OANIM,x
  cmp #2
  bcc loop
  txa
  ldy #0
  beq save
none: lda #255
  tay
save: ldx SHOP_SP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE SHOP-ODDS \ scrGenerateItem, the high end
  .byte 40 IT_JETPACK 25 IT_CAPEPICKUP 20 IT_SHOTGUN 10 IT_GLOVES 10 IT_TELEPORTER 8 IT_MATTOCK 8 IT_PASTE
  .byte 8 IT_SPRINGSHOES 8 IT_SPIKESHOES 8 IT_COMPASS 8 IT_PISTOL 8 IT_MACHETE 0 IT_BOMBBOX
END-CODE
: SHOP-PRIZE-TYPE ( -- type )
  ['] SHOP-ODDS 2 + BEGIN DUP C@ DUP WHILE
    IG-ROLL 0= IF 1+ C@ EXIT THEN 2 +
  REPEAT DROP 1+ C@ ;
: SHOP-PRIZE \ a new prize takes the place of the old one, which moves away from him and is his
  SHOP-FIND-PRIZE DUP -1 = IF DROP EXIT THEN
  SHOP-PRIZE-TYPE SWAP DUP >R DUP IG-X@ SWAP IG-Y@ 0 0 IG-TRY-NEW
  DUP -1 = IF R> 2DROP EXIT THEN
  OANIM + 2 SWAP C! 1 SHOP_GOODS C!
  R> IG-WAKE-ITEM 0 OVER OANIM + C!
  DUP IG-X@ DUP H_X @ > IF 32 - ELSE 32 + THEN SWAP IG-X! ;
CODE SHOP-UNROLL
  txa
  pha
  ldy #0
loop: cpy IG_COUNT
  bcs done
  ldx IG_ORDER,y
  iny
  lda OTYPE,x
  cmp #IT_DICE
  bne loop
  lda OFRAME,x
  and #2
  sta OFRAME,x
  jmp loop
done: pla
  tax
  rts
END-CODE
: SHOP_SETTLE \ both dice lie
  SHOP_BEST 1+ C@ DUP 7 > IF DROP
    IG_LEVEL C@ 500 * 1000 + DUP + IG-ADD-PENDING
    IG_COLLECT_COUNTER C@ 20 + 100 MIN IG_COLLECT_COUNTER C! 8
  ELSE 7 = IF SHOP-PRIZE 7 ELSE 9 THEN THEN IG_SAY C!
  0 IG_BET C! SHOP-UNROLL ;
\ --- creatures in his hands ---
CODE SHOP_ABS \ IG_R, A = low and high byte: A = its size, at most 255
  beq plus
  cmp #255
  bne far
  lda #0
  sec
  sbc IG_R
  beq far
  rts
plus: lda IG_R
  rts
far: lda #255
  rts
END-CODE
CODE SHOP_FAR \ X = slot: IG_X, IG_X+1 = how far from him in x and y, A = both, at most 255
  lda OXL,x
  sec
  sbc H_X
  sta IG_R
  lda OXH,x
  sbc H_X+1
  jsr SHOP_ABS
  sta IG_X
  lda OYL,x
  sec
  sbc H_Y
  sta IG_R
  lda OYH,x
  sbc H_Y+1
  jsr SHOP_ABS
  sta IG_X+1
  clc
  adc IG_X
  bcc done
  lda #255
done: rts
END-CODE
CODE SHOP_BODY \ oPlayer1.gml:1571-1580: carry set, X = the nearest that touches the box at his feet, if it is stunned or dead
  jsr MI_AWAY
  lda H_X
  sec
  sbc #8
  sta $7210
  lda H_X+1
  sbc #0
  sta $7211
  lda H_Y
  sta $7212
  lda H_Y+1
  sta $7213
  lda #17
  sta $7214
  lda #9
  sta $7215
  lda #255
  sta SHOP_BEST
  sta SHOP_BEST+1
  ldy #0
loop: jsr CREATURE_FIND
  bcc over
  lda OTYPE,x
  cmp #IT_DAMSEL
  beq loop
  sty SHOP_SP+1
  jsr SHOP_FAR
  ldy SHOP_SP+1
  cmp SHOP_BEST+1
  bcs loop
  sta SHOP_BEST+1
  stx SHOP_BEST
  bcc loop
over: jsr MI_BACK
  ldx SHOP_BEST
  bmi none
  lda OXF,x
  cmp #98
  rts
none: clc
  rts
END-CODE
CODE SHOP_PICK ( -- f ) \ after the things: IG_BEST, IG_DISTANCE. The damsel if she is nearer; bodies if there is nothing else
  stx SHOP_SP
  lda #IT_DAMSEL
  jsr SHOP_FIND
  bcc bodies
  lda OXF,x
  cmp #4                 \ she is leaving
  beq bodies
  jsr SHOP_FAR
  ldy IG_X
  cpy #13
  bcs bodies
  ldy IG_X+1
  cpy #11
  bcs bodies
  ldy IG_DISTANCE+1
  bne free
  cmp IG_DISTANCE
  bcs bodies
free: stx SHOP_BEST
  txa
  tay
  lda SHOP_SP
  sec
  sbc #4
  tax
  lda OXL,y
  sta 2,x
  lda OXH,y
  sta 3,x
  lda OYL,y
  sta 0,x
  lda OYH,y
  sta 1,x
  jsr IG_POINT_STACK
  lda 0,x
  bne bodies
  ldx SHOP_BEST
  bpl take
bodies: lda IG_BEST+1
  bpl none
  jsr SHOP_BODY
  bcc none
take: stx IG_HELD
  lda #0
  sta IG_HELD+1
  lda #255
  bne save
none: lda #0
save: ldx SHOP_SP
  dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE
\ --- from item-step.fth: bank 19 is full ---
: IG-EXTEND-ROPE
  IG_SLOT @ DUP OFRAME + C@ 16 = IF -1 ELSE
    DUP IG-X@ OVER IG-Y@ 12 + IG-POINT THEN
  IF IT_ROPE OVER OTYPE + C! 8 OVER OSTATUS + C!
    0 OVER IG-VX! 0 SWAP IG-VY! EXIT THEN
  DUP OFRAME + DUP C@ 1+ SWAP C!
  DUP IG-Y@ 8 + SWAP IG-Y! 1 H_COL_DIRTY C! ;
