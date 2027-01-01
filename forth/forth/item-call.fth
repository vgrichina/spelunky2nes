\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ Fixed-side entry points for the item gameplay bank at C000 (bank 18).
HEX
CODE IG_BANK
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE
VARIABLE IG_BLOCK_AT       \ scratch of IG_FAR
VARIABLE IG_SEEN           \ QTAIL at the last look at the map; + 1: the number of push blocks then
7CC0 CONSTANT IG_OLDX     \ low bytes of their places then, 36: the end of H_BLOCKS is never used
7CE4 CONSTANT IG_OLDY
CODE IG_FAR \ A = bank, Y = low byte of the door in it, less 1. X stays, the carry comes back, and so does the caller's bank
  sta IG_BLOCK_AT
  lda MAPPER_BANK
  pha
  lda IG_BLOCK_AT
  jsr IG_BANK
  jsr door
  pla
  jmp IG_BANK
door: lda #$DF
  pha
  tya
  pha
  rts
END-CODE
\ --- the shop, see item-shop.fth and mobs.fth ---
HEX
720F CONSTANT IG_SHOP      \ room of the last shop in the list, row * 4 + column, FF: the level has none
721B CONSTANT IG_SAY       \ what the shop said last, see SAY in reference/world.js. The game shows it and puts 0 there
7FC2 CONSTANT IG_BOUGHT    \ type just paid for, cleared by TALK-STEP. TSLOT uses this byte between caves
721C CONSTANT IG_BET       \ 1: he has bet
721D CONSTANT IG_LEVEL     \ 1 .. , set by the game after ITEM-GAME-INIT
721E CONSTANT IG_GEMWAY    \ address of ITEM_DIAMOND_SLOT for the ghost in bank 17
7202 CONSTANT IG_KEEPERS  \ of mobs.fth: MKALL, one bit for each shopkeeper of the level
7205 CONSTANT IG_ANGRY     \ MKANGRY, one bit for each, MKSHOP, MTHIEF, MMURDER, MCOST, MVOID, MFORSALE, MCOUNT, MORDER
7206 CONSTANT IG_KEPT     \ MKSHOP: one bit for each shopkeeper in whose shop he holds something unpaid, but not for the dice house
7ACC CONSTANT IG_ROOMS     \ which rooms are shops: a byte for each row, a bit for each column
7CA0 CONSTANT SHOP_DICE    \ room of the dice house, FF: none; + 1: 7 if she is there for kisses. Behind MKFIRE of mobs.fth
7207 CONSTANT IG_THIEF
7208 CONSTANT IG_MURDER
7209 CONSTANT IG_COST
720A CONSTANT IG_VOID
71F7 CONSTANT IG_LADY
7FE0 CONSTANT IG_ATTACK     \ what he swings: 0 the whip, 1 a machete, 2 a mattock; + 1: steps since the press
7FE2 CONSTANT IG_BOW        \ 1: he draws the bow; + 1: steps until the bomb at the arrow goes off, 0 = there is none
7FE4 CONSTANT IG_STRENGTH   \ of the bow, 8.8
7FE6 CONSTANT IG_ARROWS     \ the game keeps them from level to level, like bombs
7FE8 CONSTANT IG_COOL       \ steps until he can shoot again
7FE9 CONSTANT ARMS_AT       \ scratch, 4 bytes
4 CONSTANT HG_KAPALA       \ in H_GEAR_HI, next to HG_SPECTACLES
7FFF CONSTANT BL_ON        \ 4: the last four of H_BLOCKS are the idol's boulder, which nobody pushes and which does not fall as they do; or 0. See item-altar.fth
70D8 CONSTANT IG_CREATURES
7030 CONSTANT IG_CORDER
VARIABLE SHOP_SP           \ stack pointer; + 1: place in an order
VARIABLE SHOP_GOODS        \ 1: things with prices may be there; + 1: what SHOP_ANGER says
CODE IG-RECORD-PURCHASE ( slot -- slot )
  ldy 0,x
  lda OTYPE,y
  sta IG_BOUGHT
  rts
END-CODE
\ --- weapons, see item-arms.fth, bank 28 ---
CODE IG_UNREST \ X = slot: out of the background, if it is there. Carry clear: not possible now
  lda MAPPER_BANK
  pha
  jsr SELECT_DATA
  jsr REST_REMOVE_SLOT
  pla
  jmp IG_BANK
END-CODE
\ Allocate and initialize an ordinary item slot without using item scratch.
\ The public entry increments the wake epoch; the dispatcher registers its
\ own synchronous creations immediately.
CODE IG_ALLOC_NATIVE ( type x y vx vy -- slot|-1 )
  stx XS
  lda 8,x
  beq fail
  jsr ALLOC_OBJ
  cmp #$FF
  beq fail
  tax
  ldy XS
  lda 6,y
  sta OXL,x
  lda 7,y
  sta OXH,x
  lda 4,y
  sta OYL,x
  lda 5,y
  sta OYH,x
  lda 2,y
  sta OVXL,x
  lda 3,y
  sta OVXH,x
  lda 0,y
  sta OVYL,x
  lda 1,y
  sta OVYH,x
  lda #8
  sta OWIDTH,x
  sta OHEIGHT,x
  txa
  ldy #0
  beq result
fail: lda #$FF
  tay
result: ldx XS
  .rep 8
  inx
  .end
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE ITEM-GAME-SPAWN ( type x y vx vy -- slot|-1 )
  jsr IG_ALLOC_NATIVE
  lda 1,x
  bmi done
  inc ITEM_EPOCH
done: rts
END-CODE
\ Bank 26, item-shop.fth: Y = low byte of the door less 1. X stays, the carry comes back, and so does the caller's bank.
CODE IG_SHOP_CALL
  lda #$9A
  jmp IG_FAR
END-CODE
CODE SHOP-PAY ( -- f )
  ldy #$ED
  jmp IG_SHOP_CALL
END-CODE
CODE SHOP-DIE
  ldy #$EA
  jmp IG_SHOP_CALL
END-CODE
CODE SHOP-WALL
  lda IG_SHOP
  bmi none
  ldy #$E7
  jmp IG_SHOP_CALL
none: rts
END-CODE
CODE IG-PICK-CREATURE ( -- f )
  ldy #$E4
  jmp IG_SHOP_CALL
END-CODE
CODE IG-SKIP-DEBRIS ( count -- )
  ldy #$DE
  lda #$9D
  jmp IG_FAR
END-CODE
CODE ITEM-PRICE ( slot -- price-lo price-hi ) \ of a thing or the damsel, 0 = none
  ldy #$DB
  jmp IG_SHOP_CALL
END-CODE
CODE SHOP-INIT
  ldy #$FC
  lda #$9B
  jmp IG_FAR
END-CODE
CODE ARMS-USE ( -- ) \ B is pressed, a weapon is in his hands
  ldy #$F9
  lda #$9C
  jmp IG_FAR
END-CODE
CODE BOW-FIRE ( -- ) \ if he draws it
  ldy #$F6
  lda #$9C
  jmp IG_FAR
END-CODE
CODE ITEM-GAME-INIT
  lda MAPPER_BANK
  pha
  lda #$92
  jsr IG_BANK
  jsr $DFFA
  pla
  jmp IG_BANK
END-CODE
CODE ITEM-GAME-STEP ( pad -- ) \ after HERO-STEP and FOLLOW
  lda MAPPER_BANK
  pha
  lda #$92
  jsr IG_BANK
  jsr $DFFD
  pla
  jmp IG_BANK
END-CODE
CODE ITEM-GAME-ACTIONS ( pad -- ) \ before TRAPS-STEP
  lda MAPPER_BANK
  pha
  lda #$92
  jsr IG_BANK
  jsr $DFF4
  pla
  jmp IG_BANK
END-CODE
CODE ITEM-GAME-MOTION \ after TRAPS-STEP
  lda MAPPER_BANK
  pha
  lda #$92
  jsr IG_BANK
  jsr $DFF7
  pla
  jsr IG_BANK
  lda H_HP             \ an arrow, a rock or a blast has hurt him: no blink, oPlayer1.gml 1783-1895
  cmp $7DFD            \ MOBHP
  beq no
  clc
  adc #99              \ AFTER-CREATURES then sees a loss of 99 or more
  sta $7DFD
no: rts
END-CODE
CODE ITEM-ROPE-CELL ( col row -- mask )
  lda MAPPER_BANK
  pha
  lda #$94
  jsr IG_BANK
  jsr $DFFA
  pla
  jmp IG_BANK
END-CODE
\ Engine primitives that inspect the KIND/LOOK data bank must switch from
\ fixed code, so their return address never points into the wrong bank.
VARIABLE IG_SAVED_BANK
CODE IG_RESTORE
  lda IG_SAVED_BANK
  jmp IG_BANK
END-CODE
: IG-DATA MAPPER_BANK C@ IG_SAVED_BANK C! SELECT_DATA ;
: IG-EDIT IG-DATA CHANGE-CELL IG_RESTORE ;
: IG-PICK IG-DATA ITEM-PICKUP IG_RESTORE ;
: IG-LAUNCH IG-DATA ITEM-LAUNCH IG_RESTORE ;
CODE IG-FREE ( slot -- ok ) \ native form of OBJECT-TRY-FREE, using REST_REMOVE_SLOT
  stx XS
  lda 0,x
  cmp #64
  bcs fail
  tax
  lda OTYPE,x
  beq fail
  jsr IG_UNREST
  bcc fail
free: lda #0
  sta OTYPE,x
  lda #$FF
  bne result
fail: lda #0
result: ldx XS
  sta 0,x
  sta 1,x
  rts
END-CODE
: IG-REST IG-DATA ITEM-REST IG_RESTORE ;
: IG-REST-LOOK IG-DATA REST-LOOK IG_RESTORE ;
: IG-WAKE-OVERLAY IG-DATA WAKE-OBJECT? IG_RESTORE ;
: IG-WAKE-SUPPORT IG-DATA WAKE-REST IG_RESTORE ;
CODE IG_MOVE_NATIVE \ X=slot, return contact bits, preserve the calling bank
  lda MAPPER_BANK
  pha
  jsr SELECT_DATA
  jsr ITEM_MOTION
  pla
  jsr IG_BANK
  lda ITEM_CONTACT
  rts
END-CODE
CODE IG_SPECIAL_NATIVE ( reason -- ) \ bank 18 common loop -> bank 19 events
  lda #$93
  jsr IG_BANK
  jsr $DFF7
  lda #$92
  jmp IG_BANK
END-CODE
CODE IG_ACTION_NATIVE
  lda #$93
  jsr IG_BANK
  jsr $DFFA
  lda #$92
  jmp IG_BANK
END-CODE
CODE IG_POST_NATIVE
  lda #$93
  jsr IG_BANK
  jsr $DFFD
  lda #$92
  jmp IG_BANK
END-CODE
CODE IG_FLUSH_NATIVE
  lda #$94
  jsr IG_BANK
  jsr $DFFD
  lda #$92
  jmp IG_BANK
END-CODE
CODE IG_POINT_FROM ( x y -- solid ) \ Y: first block to check after terrain
  sty IG_R+1
  stx XS
  lda MAPPER_BANK
  pha
  jsr SELECT_DATA
  lda 2,x
  ldy 3,x
  jsr PIXEL_CELL
  sta IG_R
  lda 0,x
  ldy 1,x
  jsr PIXEL_CELL
  tay
  lda IG_R
  jsr SOLID_AT
  bne hit
  ldy IG_R+1
  cpy H_BLOCKCOUNT
  bcs clear
  lda H_BLOCKCOUNT
  sec
  sbc IG_R+1
  sta IG_R+1
  tya
  asl a
  asl a
  tax
  ldy XS
block: lda 2,y         \ AND preserves the borrow for an exact check after a low-byte match
  sec
  sbc H_BLOCKS,x
  and #$F0
  bne next
  lda 3,y
  sbc H_BLOCKS+1,x
  bne next
  lda 0,y
  sec
  sbc H_BLOCKS+2,x
  and #$F0
  bne next
  lda 1,y
  sbc H_BLOCKS+3,x
  beq hit
next: inx
  inx
  inx
  inx
  dec IG_R+1
  bne block
clear: lda #0
  beq result
hit: lda #1
result: sta IG_R
  pla
  jsr IG_BANK
  ldx XS
  inx
  inx
  lda IG_R
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE IG_POINT_STACK ( x y -- solid )
  ldy #0
  jmp IG_POINT_FROM
END-CODE
: IG-POINT IG_POINT_STACK ;
CODE IG-ROUND-PIXELS ( velocity -- pixels )
  lda 0,x
  clc
  adc #128
  lda 1,x
  adc #0
  sta 0,x
  ldy #0
  cmp #0
  bpl done
  dey
done: sty 1,x
  rts
END-CODE
CODE IG_BOX_HERO \ BOX/SIZE, no bank switch
  lda H_X
  sec
  sbc H_HALF
  sta BOX
  lda H_X+1
  sbc #0
  sta BOX+1
  lda H_Y
  sec
  sbc H_TOP
  sta BOX+2
  lda H_Y+1
  sbc #0
  sta BOX+3
  lda H_HALF
  asl a
  sta BOXSIZE
  lda H_TOP
  clc
  adc #8
  sta BOXSIZE+2
  lda #0
  sta BOXSIZE+1
  sta BOXSIZE+3
  rts
END-CODE
CODE IG-HERO-OVERLAP? ( -- f ) \ caller BOX2/SIZE2
  stx XS
  jsr IG_BOX_HERO
  jsr BOX_TOUCH
  ldx XS
  dex
  dex
  cmp #0
  beq done
  lda #$FF
done: sta 0,x
  sta 1,x
  rts
END-CODE
CODE IG_UPDATE_VIEW
  stx XS
  jsr VIEW_BOUNDS
  ldx XS
  rts
END-CODE

71DB CONSTANT IG_BLAST_STATE \ 2 when empty, 3 for one, $7F plus count for several

CODE IG_BLAST_BORN \ Keep the single-blast dispatch on the direct path.
  inc IG_BLAST_STATE
  lda IG_BLAST_STATE
  cmp #4
  bne done
  lda #$81
  sta IG_BLAST_STATE
done: rts
END-CODE
DECIMAL
