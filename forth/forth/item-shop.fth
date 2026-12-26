\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ item-shop.fth: bank 26: shops as in reference/world.js: prices, paying, theft, dice, the kiss, the damsel for sale, and picking up creatures.
\ Others come in through the doors at the end of the bank, see IG_SHOP_CALL in item-call.fth and build/hero/H8d-ABI.md.
\ The price of a thing (types paste .. paraPickup) is a number in OANIM: 0 none, 1 for sale, 2 prize of the dice game, 3 that prize without its price.
\ Dice: OANIM = the face, OFRAME bit 0 rolled, bit 1 rolling.
DECIMAL
VARIABLE SHOP_SP           \ stack pointer; + 1: place in an order
VARIABLE SHOP_BEST         \ slot, + 1: its distance; or number and sum of the dice
CODE SHOP_SKIP_DEBRIS ( count -- ) \ jump 21 or 28 rolls for a three/four-piece brick
  lda 0,x
  and #4
  asl a
  asl a
  asl a
  sta IG_TMP             \ 0 or 32
  lda #0
  sta IG_R
  sta IG_R+1
  lda IG_RANDOM
  and #15
  jsr part
  lda IG_RANDOM
  .rep 4
  lsr a
  .end
  ora #64
  jsr part
  lda IG_RANDOM+1
  and #15
  ora #128
  jsr part
  lda IG_RANDOM+1
  .rep 4
  lsr a
  .end
  ora #192
  jsr part
  lda IG_R
  sta IG_RANDOM
  lda IG_R+1
  sta IG_RANDOM+1
  ldy #0
  lda IG_TMP
  beq weyl
  iny
weyl: lda IG_RANDOM+2
  clc
  adc weylLow,y
  sta IG_RANDOM+2
  lda IG_RANDOM+3
  adc weylHigh,y
  sta IG_RANDOM+3
  inx
  inx
  rts
part: ora IG_TMP
  tay
  lda jump0,y
  eor IG_R
  sta IG_R
  lda jump0+16,y
  eor IG_R+1
  sta IG_R+1
  rts
weylLow: .byte 19 196
weylHigh: .byte 63 254
jump0: .byte 0 192 166 102 9 201 175 111 148 84 50 242 157 93 59 251 0 76 68 8 88 20 28 80 47 99 107 39 119 59 51 127 0 201 168 97 64 137 232 33 158 87 54 255 222 23 118 191 0 114 92 46 163 209 255 141 84 38 8 122 247 133 171 217
  .byte 0 210 246 36 113 163 135 85 10 216 252 46 123 169 141 95 0 181 38 147 196 113 226 87 120 205 94 235 188 9 154 47 0 215 29 202 25 206 4 211 240 39 237 58 233 62 244 35 0 180 129 53 179 7 50 134 185 13 56 140 10 190 139 63
  .byte 0 124 119 11 101 25 18 110 198 186 177 205 163 223 212 168 0 188 66 254 17 173 83 239 59 135 121 197 42 150 104 212 0 234 238 4 204 38 34 200 135 109 105 131 75 161 165 79 0 200 48 248 107 163 91 147 219 19 235 35 176 120 128 72
  .byte 0 132 248 124 80 212 168 44 96 228 152 28 48 180 200 76 0 103 208 183 181 210 101 2 114 21 162 197 199 160 23 112 0 228 122 158 214 50 172 72 145 117 235 15 71 163 61 217 0 64 219 155 37 101 254 190 87 23 140 204 114 50 169 233
END-CODE
CODE SHOP_IN \ IG_R = x, IG_SPEED = y: carry set if that is in the shop. X stays, A and Y are lost
  lda IG_SHOP
  and #3
  tay
  lda IG_R
  cmp xl,y
  lda IG_R+1
  sbc xh,y
  bcc no
  lda IG_R
  cmp xl+1,y
  lda IG_R+1
  sbc xh+1,y
  bcs out
  lda IG_SHOP
  lsr a
  lsr a
  tay
  lda IG_SPEED
  cmp yl,y
  lda IG_SPEED+1
  sbc yh,y
  bcc no
  lda IG_SPEED
  cmp yl+1,y
  lda IG_SPEED+1
  sbc yh+1,y
  bcs out
  sec
no: rts
out: clc
  rts
xl: .byte 0 176 80 240 255
xh: .byte 0 0 1 1 127
yl: .byte 0 144 16 144 255
yh: .byte 0 0 1 1 127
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
CODE SHOP_KEEPER \ carry set, X = slot of the first shopkeeper who lives, IG_KSTYLE = kind of his shop
  ldy #0                 \ there is a second one only when nothing is for sale: he is the nearest too
next: lda #IT_SHOPKEEPER
  jsr SHOP_FIND+2
  bcc none
  iny
  lda OHP,x
  beq next
  bmi next
  lda OEXTRA,x
  and #15
  sta IG_KSTYLE
none: rts
END-CODE
CODE SHOP_PRICED \ Y = slot: A, and the flag Z, not 0 if it has a price. X stays
  lda OTYPE,y
  cmp #IT_DAMSEL
  bne thing
  lda IG_LADY
  rts
thing: cmp #IT_PASTE
  bcc none
  cmp #IT_PARAPICKUP+1
  bcs none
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
  cmp #IT_PASTE
  bcc loop
  cmp #IT_PARAPICKUP+1
  bcs loop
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
CODE SHOP_INIT \ of a new level, before the things are there
  txa
  pha
  lda #0
  sta IG_SAY
  sta IG_BOUGHT
  sta IG_BET
  sta IG_COST
  sta SHOP_GOODS
  lda #1
  sta IG_LEVEL
  lda #<ITEM_DIAMOND_SLOT
  sta IG_GEMWAY
  lda #>ITEM_DIAMOND_SLOT
  sta IG_GEMWAY+1
  lda #255
  sta IG_SHOP
  lda #<THINGS
  sta H_PTR
  lda #>THINGS
  sta H_PTR+1
  ldx #160
loop: ldy #0
  lda (H_PTR),y
  beq done
  cmp #IT_SHOPKEEPER
  beq him
next: lda H_PTR
  clc
  adc #4
  sta H_PTR
  bcc more
  inc H_PTR+1
more: dex
  bne loop
done: pla
  tax
  rts
him: ldy #3
  lda (H_PTR),y
  cmp #8                 \ he guards the exit
  beq next
  dey
  lda (H_PTR),y          \ rows 1-8, 9-16, 17-24, 25-
  ldx #0
row: cmp #9
  bcc rows
  sbc #8
  inx
  bne row
rows: txa
  asl a
  asl a
  sta IG_SHOP
  dey
  lda (H_PTR),y          \ columns 1-10, 11-20, 21-30, 31-
col: cmp #11
  bcc done
  sbc #10
  inc IG_SHOP
  bne col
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
  beq angry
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
  lda OSTATUS,x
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
bomb: cmp #IT_BOMB
  bne loop
  sta SHOP_BEST
  bne loop
cost: lda #0
  sta IG_COST
  lda IG_HELD+1
  bmi out
  ldy IG_HELD
  jsr SHOP_PRICED
  beq out
  inc IG_COST
  jsr SHOP_HERO_IN
  bcc out
  jsr SHOP_KEEPER
  bcc out
  jsr SHOP_SLOT_IN
  bcc out
  lda #$81
  sta IG_COST
out: ldx SHOP_SP
  rts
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
CODE SHOP_END \ last of all in a step, when the creatures have moved too: shopRules() of the reference
  stx SHOP_SP
  lda #0
  sta IG_AGE_PHASE
  lda SHOP_GOODS
  ora IG_LADY
  beq priced
  lda IG_VOID
  ora IG_THIEF
  ora IG_MURDER
  beq priced
  jsr SHOP_CLEAR
priced: lda IG_ANGRY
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
  bcc next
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
  lda #12
  ldy #$FE
  jsr SHOP_ANGER
  jmp bet
next: ldy SHOP_SP+1
  bne loop
bet: lda IG_BET          \ oShopkeeper.gml:213-277
  beq out
  jsr SHOP_KEEPER
  bcc out
  lda IG_KSTYLE
  cmp #6
  bne out
  lda OXF,x
  bne out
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
CODE SHOP-AFFORD? ( price -- f )
  lda IG_MONEY
  cmp 0,x
  lda IG_MONEY+1
  sbc 1,x
  lda #255
  bcs save
  lda IG_MONEY_HI
  ora IG_MONEY_HI+1
  beq save
  lda #255
save: sta 0,x
  sta 1,x
  rts
END-CODE
CODE SHOP-SPEND ( price -- )
  sec
  lda IG_MONEY
  sbc 0,x
  sta IG_MONEY
  lda IG_MONEY+1
  sbc 1,x
  sta IG_MONEY+1
  bcs done
  lda IG_MONEY_HI
  bne low
  dec IG_MONEY_HI+1
low: dec IG_MONEY_HI
done: inx
  inx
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
: SHOP_COST ( slot -- price ) \ 0: none. scrInitItemPrices and scrShopItemsGen
  DUP SHOP-PRICED? 0= IF DROP 0 EXIT THEN
  DUP IG-TYPE@ IT_DAMSEL = IF DROP IG_LEVEL C@ 15000 * EXIT THEN
  DUP OANIM + C@ 1 = IG_LEVEL C@ 2 > AND IF IG_LEVEL C@ 8 + 10 * ELSE 100 THEN
  SWAP IG-TYPE@ IT_PASTE - ['] SHOP-PRICES 2 + + C@ * ;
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
  jsr SHOP_KEEPER
  bcc no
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
  IG_LEVEL C@ 500 * 1000 + DUP SHOP-AFFORD? IF SHOP-SPEND 1 IG_BET C! 2 ELSE DROP 4 THEN ;
: SHOP-KISS ( poor? -- ) \ oPlayer1.gml:1708-1732
  SHOP-LADY DUP -1 = IF 2DROP EXIT THEN
  SWAP 0= IG_LEVEL C@ 5000 * SHOP-AFFORD? AND IF
    IG_LEVEL C@ 5000 * SHOP-SPEND  H_HP @ 1+ 99 MIN H_HP !
    6 OVER OXF + C!  20 SWAP OTIMERL + C!  5
  ELSE DROP 6 THEN IG_SAY C! ;
: SHOP-HOLDS ( -- used poor ) \ oPlayer1.gml:1630-1689
  HERO-HELD? 0= IF 0 0 EXIT THEN
  IG_HELD @ SHOP_COST DUP 0= IF 0 EXIT THEN
  DUP SHOP-AFFORD? IF SHOP-SPEND IG_HELD @ IG-RECORD-PURCHASE SHOP-TAKE -1 0 EXIT THEN
  DROP 1 IG_SAY C! 0 0 IG-DROP -1 -1 ;
: SHOP_PAY ( -- f ) \ pay() of the reference: the thing in his hands, then the bet or the kiss
  SHOP-CALM? 0= IF 0 EXIT THEN
  SHOP-HOLDS
  IG_KSTYLE C@ 6 = IF 2DROP SHOP-BET IG_SAY C! -1 EXIT THEN
  IG_KSTYLE C@ 7 = IF SHOP-KISS DROP -1 EXIT THEN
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
  cmp #IT_PASTE
  bcc loop
  cmp #IT_PARAPICKUP+1
  bcs loop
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
