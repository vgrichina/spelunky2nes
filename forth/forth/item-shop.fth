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
FAST-WORDS item-walk.fth
FAST-WORDS r3-items-geometry.fth
CODE SHOP_IN \ IG_R = x, IG_SPEED = y. Record the room, with carry set for a shop.
  .fast SHOP-ROOM r3-items-shop.fth lda SHOP_ROOM
  lsr a
  lsr a
  tay
  lda IG_ROOMS,y
  and SHOP_ROOM+1
  cmp #1
  rts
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
  .fast CLEAR-PRICE items-events.fth jmp loop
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
CODE SHOP_SEEN \ X = slot: carry set if it is in view. X stays
  jsr IG_UPDATE_VIEW
  jsr OBJECT_VISIBLE
  cmp #1
  rts
END-CODE
CODE SHOP_MINDS \ X = slot of what a shopkeeper minds
  txa
  tay
  lda #10
  jmp SHOP_ANGER
END-CODE
CODE SHOP_HELD_PRICED
  ldy IG_HELD
  jsr SHOP_PRICED
  beq no
  sec
  rts
no: clc
  rts
END-CODE
CODE SHOP_NEXT
  ldy SHOP_BEST+1
  jsr SHOP_KEEPER
  sty SHOP_BEST+1
  rts
END-CODE
CODE SHOP_HIS_ROOM
  jsr SHOP_SLOT_IN
  lda SHOP_ROOM
  rts
END-CODE
CODE SHOP_FOLLOWS
  lda OEXTRA,x
  lsr a
  lsr a
  lsr a
  and #7
  tay
  lda bits,y
  ora IG_KEPT
  sta IG_KEPT
  rts
bits: .byte 1 2 4 8 16 32 64 128
END-CODE
CODE SHOP_AFTER \ oItem.gml:58-80, oDice.gml:25-32: what is outside is no longer for sale; then MCOST for the shopkeeper
  stx SHOP_SP
  .fast OUTSIDE item-outside.fth jmp cost
cost:
  .fast IN-HIS-HANDS item-cost.fth ldx SHOP_SP
  rts
END-CODE
\ --- distances between boxes, as closeBox of reference/creatures.js ---
IG_TMP 1 + CONSTANT SHOP_PROXIMITY_OK
CODE SHOP_NEAR \ A = squared-distance limit / 256. Carry set for a nearer box.
  sta IG_SPEED+1
  .fast SHOP-PROXIMITY r3-items-shop.fth lda SHOP_PROXIMITY_OK
  lsr a
  rts
END-CODE
CODE SHOP_BOX2 \ Place a keeper or damsel's box at its offset.
  .fast SHOP-CREATURE-BOX r3-items-shop.fth rts
END-CODE
IG_Y 1 + CONSTANT SHOP_UNMADE_OK
CODE SHOP_UNMADE_NEAR
  .fast NEAR-WAITING-KEEPER r3-items-shop.fth lda SHOP_UNMADE_OK
  lsr a
  rts
END-CODE
CODE SHOP_BOMB_NEAR \ X = bomb: carry set if it is nearer than 96 to a shopkeeper, dead, alive or yet to wake
  jsr IG_PROFILE_OFFSET
  jsr ITEM_BOX
  ldy #0                 \ is one of them near, dead or alive? Then all mind
keeper: lda #IT_SHOPKEEPER
  jsr SHOP_FIND+2
  bcc unmade
  sty SHOP_BEST+1
  .fast KEEPER-BOX items-cold-geometry.fth jsr SHOP_BOX2
  lda #36
  jsr SHOP_NEAR
  ldy SHOP_BEST+1
  iny
  bcc keeper
  rts
unmade: jmp SHOP_UNMADE_NEAR
END-CODE
CODE SHOP_ALL_MIND \ a burning bomb: terrorist
  lda #12
  ldy #$FE
  jmp SHOP_ANGER
END-CODE
CODE SHOP_LIVES
  ldy #0
  jmp SHOP_KEEPER
END-CODE
CODE SHOP_DICE_HOST \ Carry set for a living, calm keeper in the dice shop.
  ldy #0
loop: jsr SHOP_KEEPER
  bcc done
  lda OEXTRA,x
  and #7
  cmp #6
  bne loop
  lda OXF,x
  bne loop
done: rts
END-CODE
CODE SHOP_SETTLE_NOW
  ldx SHOP_SP
  jmp $DFD6
END-CODE
FAST-WORDS item-void.fth
FAST-WORDS item-bomb.fth
FAST-WORDS item-dice.fth
CODE SHOP_END
  stx SHOP_SP
  .fast FINISH-SHOP-STEP r3-items-shop.fth ldx SHOP_SP
  rts
END-CODE
\ --- money ---
LIST: SHOP-AFFORD? ( price-lo price-hi -- f )
  IG_MONEY_HI @ OVER = IF DROP IG_MONEY @ SWAP U< 0= EXIT THEN
  IG_MONEY_HI @ U< SWAP DROP ;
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
  jmp PAID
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
LIST: SHOP-SUPPLY ( slot n addr -- ) DUP @ ROT + 99 MIN SWAP ! ITEMS_GET ;
: SHOP-TAKE ( slot -- ) \ acquire() of the reference
  DUP IG-TYPE@ IT_DAMSEL = IF DROP 0 IG_LADY C! EXIT THEN
  DUP OANIM + DUP C@ 2 = IF 3 ELSE 0 THEN SWAP C!
  DUP IG-TYPE@
  DUP IT_BOMBBAG = IF DROP 3 IG_BOMBS SHOP-SUPPLY EXIT THEN
  DUP IT_BOMBBOX = IF DROP 12 IG_BOMBS SHOP-SUPPLY EXIT THEN
  DUP IT_ROPEPILE = IF DROP 3 IG_ROPES SHOP-SUPPLY EXIT THEN
  IG-GEAR? IF IG-ACQUIRE-GEAR ELSE DROP THEN ;
LIST: SHOP_STEAL IG_HELD @ SHOP-TAKE -246 SHOP-ANGER ;   \ FF0A
CODE SHOP-HERO-INSIDE? ( -- flag )
  jsr SHOP_HERO_IN
  lda #0
  sbc #0
  eor #$FF
  dex
  dex
  sta 0,x
  sta 1,x
  rts
END-CODE
LIST: SHOP_BEFORE \ Leaving with an unpaid item counts as theft before it is dropped.
  IG_HELD @ 0< IF EXIT THEN
  H_STUN C@ H_DEAD C@ OR IF EXIT THEN
  H_STATE C@ H_FLIP = IF EXIT THEN
  IG_HELD C@ SHOP-PRICED? IF SHOP-HERO-INSIDE? 0= IF SHOP_STEAL THEN THEN ;
LIST: SHOP_WALL ( -- ) \ oSolid.gml, Destroy: a wall of the shop is broken; oBlock has its own event
  IG_SCAN_KIND C@ DUP IK_SHOPSOLID = OVER IK_SHOPBRICK = OR SWAP IK_SHOPSMOOTH = OR IF -501 SHOP-ANGER THEN ;   \ FE0B
CODE SHOP_PUSH \ A, Y = result; restore the data stack from SHOP_SP
  ldx SHOP_SP
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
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
  .fast PAYMENT-STYLE rare-items-events.fth lda #255
  bne save
no: lda #0
save: tay
  jmp SHOP_PUSH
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
  .fast LADY-BOX items-cold-geometry.fth jsr SHOP_BOX2
  jsr IG_BOX_HERO
  lda #1
  jsr SHOP_NEAR
  bcc none
  txa
  ldy #0
  beq result
none: lda #255
  tay
result: jmp SHOP_PUSH
END-CODE
LIST: SHOP-BET ( -- say ) \ oPlayer1.gml:1690-1707
  IG_BET C@ IF 3 EXIT THEN
  IG_LEVEL C@ 500 * 1000 + 0 2DUP SHOP-AFFORD? IF SHOP-SPEND 1 IG_BET C! 2 ELSE 2DROP 4 THEN ;
LIST: SHOP-KISS ( poor? -- ) \ oPlayer1.gml:1708-1732
  SHOP-LADY DUP -1 = IF 2DROP EXIT THEN
  OVER 0= IG_LEVEL C@ 5000 UM* SHOP-AFFORD? AND IF
    IG_LEVEL C@ 5000 UM* SHOP-SPEND  H_HP @ 1+ 99 MIN H_HP !
    6 OVER OXF + C!  20 SWAP OTIMERL + C!  DROP 5
  ELSE DROP 128 AND 6 OR THEN IG_SAY C! ;     \ + 128: too poor for what he held, so it is her own price
LIST: SHOP-HOLDS ( -- used poor ) \ oPlayer1.gml:1630-1689
  HERO-HELD? 0= IF 0 0 EXIT THEN
  IG_HELD @ SHOP_COST 2DUP OR 0= IF 2DROP 0 0 EXIT THEN
  2DUP SHOP-AFFORD? IF SHOP-SPEND IG_HELD @ IG-RECORD-PURCHASE SHOP-TAKE -1 0 EXIT THEN
  2DROP 1 IG_SAY C! 0 0 IG-DROP -1 -1 ;
LIST: SHOP_PAY ( -- f ) \ pay() of the reference: the thing in his hands, then the bet or the kiss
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
PRIM SHOP_SORT A-C
FAST: FIND-PRIZE
  BEGIN IG_COUNT C@ MORE? WHILE TAKE
    $80 MARKED? 0= IF
      OTYPE C@ SHOP_SORT IF 1 OANIM C@ U< IF EXIT THEN THEN
    THEN
  REPEAT NOTHING ;
FAST: SHOP-FIND-PRIZE ( -- slot|-1 ) WALK 0 IG_J C! FIND-PRIZE GIVE ;
CODE SHOP-ODDS \ scrGenerateItem, the high end
  .byte 40 IT_JETPACK 25 IT_CAPEPICKUP 20 IT_SHOTGUN 10 IT_GLOVES 10 IT_TELEPORTER 8 IT_MATTOCK 8 IT_PASTE
  .byte 8 IT_SPRINGSHOES 8 IT_SPIKESHOES 8 IT_COMPASS 8 IT_PISTOL 8 IT_MACHETE 0 IT_BOMBBOX
END-CODE
LIST: SHOP-PRIZE-TYPE ( -- type )
  ['] SHOP-ODDS 2 + BEGIN DUP C@ DUP WHILE
    IG-ROLL 0= IF 1+ C@ EXIT THEN 2 +
  REPEAT DROP 1+ C@ ;
LIST: SHOP-PRIZE \ a new prize takes the place of the old one, which moves away from him and is his
  SHOP-FIND-PRIZE DUP -1 = IF DROP EXIT THEN
  SHOP-PRIZE-TYPE SWAP DUP >R DUP IG-X@ SWAP IG-Y@ 0 0 IG-TRY-NEW
  DUP -1 = IF R> 2DROP EXIT THEN
  OANIM + 2 SWAP C! 1 SHOP_GOODS C!
  R> IG-WAKE-ITEM 0 OVER OANIM + C!
  DUP IG-X@ DUP H_X @ > IF 32 - ELSE 32 + THEN SWAP IG-X! ;
CODE SHOP-UNROLL
  txa
  pha
  ldy IG_COUNT
  beq done
loop: ldx IG_ORDER-1,y
  .fast DICE-IDLE rare-items-events.fth dey
  bne loop
done: pla
  tax
  rts
END-CODE
LIST: SHOP_SETTLE \ both dice lie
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
  .fast BODY-SEARCH-BOX items-cold-geometry.fth ldy #0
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
  .fast PICKUP-HELD-HIGH rare-items-events.fth lda #255
  bne save
none: lda #0
save: tay
  jmp SHOP_PUSH
END-CODE
\ --- from item-step.fth: bank 19 is full ---
LIST: IG-EXTEND-ROPE
  IG_SLOT @ DUP OFRAME + C@ 16 = IF -1 ELSE
    DUP IG-X@ OVER IG-Y@ 12 + IG-POINT THEN
  IF IT_ROPE OVER OTYPE + C! 8 OVER OSTATUS + C!
    0 OVER IG-VX! 0 SWAP IG-VY! EXIT THEN
  DUP OFRAME + DUP C@ 1+ SWAP C!
  DUP IG-Y@ 8 + SWAP IG-Y! 1 H_COL_DIRTY C! ;
