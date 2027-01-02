\ H8a2 item actions and loot rules, bank 20.
DECIMAL
CODE SHOP_THING
  lda (H_PTR),y
  rts
END-CODE
CODE SHOP_ONWARD
  lda H_PTR
  clc
  adc #4
  sta H_PTR
  bcc more
  inc H_PTR+1
more: dec IG_R+1
  beq last
  sec
  rts
last: clc
  rts
END-CODE
CODE SHOP_QUARTER
  ldy #0
col: cmp #11
  bcc found
  sbc #10
  iny
  cpy #3
  bcc col
found: tya
  rts
END-CODE
CODE SHOP_STOREY
  sec
  sbc #1
  lsr a
  and #$FC
  cmp #16
  bcc found
  lda #12
found: rts
END-CODE
CODE SHOP_OPENS
  lda IG_SHOP
  and #3
  tay
  lda IG_SHOP
  lsr a
  lsr a
  tax
  lda bits,y
  ora IG_ROOMS,x
  sta IG_ROOMS,x
  rts
bits: .byte 1 2 4 8
END-CODE
CODE SHOP_INIT \ of item-shop.fth: bank 26 is full; of a new level, before the things are there
  txa
  pha
  .fast RESET-SHOPS items-init.fth lda #<ITEM_DIAMOND_SLOT
  sta IG_GEMWAY
  lda #>ITEM_DIAMOND_SLOT
  sta IG_GEMWAY+1
  lda #255
  sta IG_SHOP
  sta SHOP_DICE
  lda #<THINGS
  sta H_PTR
  lda #>THINGS
  sta H_PTR+1
  lda #160
  sta IG_R+1
  .fast FIND-SHOPS item-rooms.fth pla
  tax
  rts
END-CODE
CODE IG-SET-GEAR ( type -- )
  lda 0,x
  jsr IG_GEAR_MASK
  ora H_GEAR_LO,y
  sta H_GEAR_LO,y
  .fast EQUIP-EXTRAS items-cold-geometry.fth inx
  inx
  rts
END-CODE
LIST: IG-REPLACE-GEAR ( type flag -- )
  DUP H_GEAR_LO C@ AND IF
    255 SWAP - H_GEAR_LO C@ AND H_GEAR_LO C!
    H_X @ H_Y @ 0 -256 IG-LOOT-NEW
    H_FLIGHT C@ 254 AND H_FLIGHT C! 0 H_FUEL C!
  ELSE 2DROP THEN ;
: IG-ACQUIRE-GEAR ( slot -- )
  DUP IG-TYPE@ DUP IT_JETPACK = IF IT_CAPEPICKUP HG_CAPE IG-REPLACE-GEAR ELSE
    DUP IT_CAPEPICKUP = IF IT_JETPACK HG_JET IG-REPLACE-GEAR THEN THEN
  IG-SET-GEAR ITEMS_GET ;
: HERO-PICKUP
  -1 IG_BEST ! 32767 IG_DISTANCE ! 0 IG_J ! IG-PICK-BOUNDS
  BEGIN IG-NEXT-PICK DUP -1 = 0= WHILE
        DUP IG-POINT-AT? 0= IF
          DUP IG-X@ H_X @ - IG-ABS OVER IG-Y@ H_Y @ - IG-ABS +
          DUP IG_DISTANCE @ U< IF IG_DISTANCE ! DUP IG_BEST ! ELSE DROP THEN
        THEN
        DROP
  REPEAT DROP
  IG-PICK-CREATURE IF EXIT THEN
  IG_BEST @ -1 = 0= IF
    IG_BEST @ IG-BIRTH@ IG_AGE !
    IG_BEST @ 1 IG-PICK IF
      IG_BEST @ IG-WAKE-ITEM IG_HELD ! IG_AGE @ IG_BEST @ IG-BIRTH! 0 IG_BOW !
      IG_HELD @ IG-TYPE@ IT_BOW = IF IG_HELD @ OFRAME + DUP C@ 0= IF 1 SWAP C! 6 IG_ARROWS +! ELSE DROP THEN THEN
      IG_HELD @ IG-TYPE@ IG-GEAR? IF
        IG_HELD @ ITEM-PRICE OR 0= IF IG_HELD @ IG-ACQUIRE-GEAR THEN
      THEN
    THEN
  THEN ;
CODE IG-DUCK? ( -- f ) \ scrPlayerIsDucking.gml: does he duck, slower than 3 pixels a step, and does not swing
  ldy #0
  lda H_STATE
  cmp #12
  bne no
  lda H_WHIPPING
  bne no
  lda H_VX+1
  bpl right
  sec
  lda #0
  sbc H_VX
  lda #0
  sbc H_VX+1
right: cmp #3
  bcs no
  dey
no: dex
  dex
  sty 0,x
  sty 1,x
  rts
END-CODE
: IG-ARM-STICKY ( slot -- slot )
  DUP OFL + DUP C@ 191 AND H_GEAR_LO C@ HG_PASTE AND IF 64 OR THEN SWAP C! ;
CODE IG-FIND-CREATURE ( slot projectile? -- target|-1 )
  stx IG_TMP
  lda 2,x
  tax
  jsr IG_PROFILE_OFFSET
  jsr ITEM_BOX
  ldx IG_TMP
  lda 0,x
  pha
  ldy 2,x
  lda OTYPE,y
  pha
  jsr MI_AWAY
  ldx #3
copy: lda BOX,x
  sta $7210,x
  dex
  bpl copy
  lda BOXSIZE
  sta $7214
  lda BOXSIZE+2
  sta $7215
  pla
  sta H_GEAR_TMP
  pla
  beq sticky
  lda H_GEAR_TMP
  ldy #0
  jsr IG_CREATURE_FIND_PROJECTILE
  jmp found
sticky: ldy #0
  jsr CREATURE_FIND
found:
  bcc none
  txa
  tay
  jmp result
none: ldy #255
result: jsr MI_BACK
  inx
  inx
  sty 0,x
  lda #0
  cpy #255
  bne high
  tya
high: sta 1,x
  rts
END-CODE
: IG-STICKY-FIND 0 IG-FIND-CREATURE ;
: IG-PROJECTILE-FIND -1 IG-FIND-CREATURE ;
: IG-ATTACH-STICKY
  IG_SLOT @ IG-STICKY-FIND DUP -1 = IF DROP EXIT THEN
  DUP 1+ IG_SLOT @ OANIM + C!
  DUP IG-X@ IG_SLOT @ IG-X@ SWAP - IG_SLOT @ OFACE + C!
  IG-Y@ IG_SLOT @ IG-Y@ SWAP - IG_SLOT @ OFRAME + C!
  0 IG_SLOT @ IG-VX! 0 IG_SLOT @ IG-VY!
  H_ATTACHED_COUNT C@ 1+ H_ATTACHED_COUNT C! ;
