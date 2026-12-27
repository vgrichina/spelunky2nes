\ H8a2 item actions and loot rules, bank 20.
DECIMAL
CODE SHOP_INIT \ of item-shop.fth: bank 26 is full; of a new level, before the things are there
  txa
  pha
  lda #0
  sta IG_SAY
  sta IG_BOUGHT
  sta IG_BET
  sta IG_COST
  sta IG_KEPT
  sta SHOP_GOODS
  sta SHOP_DICE+1
  .rep 4
  sta IG_ROOMS+I
  .end
  lda #1
  sta IG_LEVEL
  lda #<ITEM_DIAMOND_SLOT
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
  lda (H_PTR),y          \ MOBS_INIT was here: bits 0-2 his shop, bit 6 he guards the exit
  asl a
  bmi next
  lsr a
  and #7
  pha
  stx SHOP_SP
  dey
  lda (H_PTR),y          \ rows 1-8, 9-16, 17-24, 25-
  sec
  sbc #1
  lsr a
  lsr a
  lsr a
  cmp #4
  bcc r4
  lda #3
r4: tax
  dey
  lda (H_PTR),y          \ columns 1-10, 11-20, 21-30, 31-
  ldy #0
col: cmp #11
  bcc c4
  sbc #10
  iny
  cpy #3
  bcc col
c4: lda bits,y
  ora IG_ROOMS,x
  sta IG_ROOMS,x
  sty IG_SHOP
  txa
  asl a
  asl a
  ora IG_SHOP
  sta IG_SHOP
  tax
  pla
  cmp #6
  bne kiss
  stx SHOP_DICE
kiss: cmp #7
  bne been
  sta SHOP_DICE+1
been: ldx SHOP_SP
  jmp next
bits: .byte 1 2 4 8
END-CODE
CODE IG-SET-GEAR ( type -- )
  lda 0,x
  jsr IG_GEAR_MASK
  ora H_GEAR_LO,y
  sta H_GEAR_LO,y
  lda 0,x
  cmp #IT_SPIKESHOES
  bne jet
  lda #HG_SPIKES
  sta $70DF
jet: lda 0,x
  cmp #IT_JETPACK
  bne done
  jsr H_IS_GROUND
  bcs done
  lda #50
  sta H_FUEL
done: inx
  inx
  rts
END-CODE
: IG-REPLACE-GEAR ( type flag -- )
  DUP H_GEAR_LO C@ AND IF
    255 SWAP - H_GEAR_LO C@ AND H_GEAR_LO C!
    H_X @ H_Y @ 0 -256 IG-LOOT-NEW
    H_FLIGHT C@ 254 AND H_FLIGHT C! 0 H_FUEL C!
  ELSE 2DROP THEN ;
: IG-ACQUIRE-GEAR ( slot -- )
  DUP IG-TYPE@ DUP IT_JETPACK = IF IT_CAPEPICKUP HG_CAPE IG-REPLACE-GEAR ELSE
    DUP IT_CAPEPICKUP = IF IT_JETPACK HG_JET IG-REPLACE-GEAR THEN THEN
  IG-SET-GEAR IG-MARK-DEAD ;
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
CODE IG_CREATURE_FIND_PROJECTILE \ A=source type, Y=0 or iterator; MP0..MP5 box
  sta H_GEAR_TMP
loop: jsr CREATURE_FIND
  bcc done
  lda OTYPE,x
  cmp #IT_DAMSEL
  bne hit
  lda OXF,x              \ MSTAT for creatures
  cmp #99
  bne hit
  lda H_GEAR_TMP
  cmp #IT_JAR
  beq hit
  cmp #IT_SKULL
  bne loop
hit: sec
done: rts
END-CODE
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
: HERO-THROW ( pad -- )
  DROP HERO-HELD? 0= IF EXIT THEN
  IG_HELD @ IG-TYPE@ IT_BOMB = IG_HELD @ IG-TIMER@ 0= AND IF
    120 IG_HELD @ IG-ARM-STICKY IG-TIMER! EXIT THEN
  IG_HELD @ IG-TYPE@ IG-WEAPON? IF ARMS-USE EXIT THEN
  IG_HELD @ IG-TYPE@ IG-HEAVY? IG_SIDE !
  H_VX @ IG_SIDE @ IF H_FACE @ 0< IF -1024 ELSE 1024 THEN ELSE H_FACE @ 0< IF -2048 ELSE 2048 THEN THEN + IG_VX !
  IG_SIDE @ IF -512 ELSE -768 THEN IG_VY !
  IG_PAD @ 8 AND IF IG_SIDE @ IF -1024 ELSE -2304 THEN IG_VY ! THEN
  IG_PAD @ 4 AND IF
    H_GROUND? IF
      IG_HELD @ IG-Y@ 2 - IG_HELD @ IG-Y!
      IG_VX @ 3 5 ITEM-SCALE IG_VX ! 128 IG_VY !
    ELSE 768 IG_VY ! THEN
  ELSE H_GEAR_LO C@ HG_MITT AND 0= IF
    H_X @ H_FACE @ 0< IF -8 ELSE 8 THEN + H_Y @ 10 - IG-POINT IF
      0 IG_VY ! IG_VX @ H_FACE @ 0< IF -256 ELSE 256 THEN + IG_VX ! THEN THEN
  THEN
  H_GEAR_LO C@ HG_MITT AND IG-DUCK? 0= AND IF
    IG_VX @ DUP 0< IF -1536 ELSE 1536 THEN + IG_VX !
    IG_PAD @ 12 AND 0= IF -102 IG_VY ! ELSE IG_PAD @ 4 AND IF 1536 IG_VY ! THEN THEN
    IG_HELD @ IG-CREATURE? 0= IF IG_HELD @ OFL + DUP C@ 128 OR SWAP C! THEN
  THEN
  H_X @ H_FACE @ 0< IF -8 ELSE 8 THEN + H_Y @ IG-POINT IF
    IG_HELD @ IG-X@ H_FACE @ 0< IF 8 ELSE -8 THEN + IG_HELD @ IG-X!
  THEN
  IG_HELD @ IG-CREATURE? IF
    IG_HELD @ IG-TYPE@ IT_DAMSEL = IF
      2 IG_HELD @ OXF + C! 120 IG_HELD @ OTIMERL + C! IG_HELD @ IG-Y@ 4 - IG_HELD @ IG-Y! THEN
  ELSE 10 IG_HELD @ OEXTRA + C! THEN
  IG_VX @ IG_VY @ IG-DROP ;
: IG-USE-BOMB
  IG_BOMBS @ 0= H_WHIPPING @ OR IF EXIT THEN
  IG_BOW C@ IF IG_BOW 1+ DUP C@ IF DROP ELSE 82 SWAP C! THEN EXIT THEN
  H_VX @ H_FACE @ 0< IF -2048 ELSE 2048 THEN + IG_VX ! -768 IG_VY !
  IG_PAD @ 8 AND IF -2304 IG_VY ! THEN
  IG_PAD @ 4 AND IF 768 IG_VY ! H_GROUND? IF IG_VX @ 1 10 ITEM-SCALE IG_VX ! THEN THEN
  IT_BOMB H_X @ H_Y @ IG_VX @ IG_VY @ IG-TRY-NEW DUP -1 = IF DROP EXIT THEN IG-ARM-STICKY
  DUP 120 SWAP IG-TIMER! 10 SWAP OEXTRA + C!
  -1 IG_BOMBS +! ;
: IG-DEPLOY ( slot dropped -- success? )
  >R
  DUP IG-X@ DUP 8 + 65520 AND IG_X !
  R> IF IG_X @ > ELSE
    DROP DUP IG-TIMER@ IG_X @ < \ oRopeThrow.gml:16-29, try the launch side first
  THEN IF -8 ELSE 8 THEN IG_SIDE !
  IG_X @ IG_SIDE @ + OVER IG-Y@ IG-POINT IF IG_SIDE @ NEGATE IG_SIDE ! THEN
  IG_X @ IG_SIDE @ + OVER IG-Y@ IG-POINT IF IG-MARK-DEAD 0 EXIT THEN
  IG_X @ IG_SIDE @ + OVER IG-X!
  0 OVER IG-VX! 0 OVER IG-VY!
  IT_ROPEEND OVER OTYPE + C! 0 OVER OFRAME + C!
  H_TIME @ IG_AGE_PHASE C@ - SWAP IG-TIMER!
  1 H_ROPECOUNT C@ + H_ROPECOUNT C! -1 ;
: IG-USE-ROPE
  IG_ROPES @ 0= H_WHIPPING @ OR IF EXIT THEN
  IG_PAD @ 4 AND 0= IF H_X @ H_Y @ 9 - IG-POINT IF EXIT THEN THEN
  IT_ROPETHROW H_X @ IG_PAD @ 4 AND IF H_FACE @ 0< IF -16 ELSE 16 THEN + THEN H_Y @ 0 -3072 IG-TRY-NEW
  DUP -1 = IF DROP EXIT THEN
  IG_PAD @ 4 AND IF -1 IG-DEPLOY 0= IF EXIT THEN ELSE H_X @ SWAP IG-TIMER! THEN
  -1 IG_ROPES +! ;
CODE IG_CLEAR_WHIP
  stx IG_TMP
  ldy #0
loop: cpy IG_COUNT
  bcs done
  ldx IG_ORDER,y
  lda OSTATUS,x
  and #191
  sta OSTATUS,x
  iny
  bne loop
done: ldx IG_TMP
  rts
END-CODE
: HERO-WHIP-BEGIN
  HHERO C@ 2 = IF
    H_GROUND? IF
      2 IG_ATTACK ! 11 H_CANTJUMP !
    ELSE
      0 H_WHIPPING ! 0 H_WHIPTIMER !
    THEN
  ELSE
    0 IG_ATTACK ! IG_CLEAR_WHIP MOBS-WHIP-BEGIN
  THEN ;
: IG-SCATTER-SLOT ( type slot -- newslot )
  OVER >R
  DUP IG-X@ SWAP IG-Y@ 4 IG-ROLL 4 IG-ROLL - 256 * -512
  R> DUP IT_SNAKE = OVER IT_SPIDER = OR IF DROP MOBS-ITEM-SPAWN ELSE
    IT_BOMB = IF IG-TRY-NEW ELSE IG-LOOT-NEW -1 THEN THEN ;
: IG-SCATTER IG-SCATTER-SLOT DROP ;
CODE IG-CRATE-ODDS
  .byte <500 >500 IT_JETPACK <200 >200 IT_CAPEPICKUP <100 >100 IT_SHOTGUN
  .byte 100 0 IT_MATTOCK 100 0 IT_TELEPORTER 90 0 IT_GLOVES 90 0 IT_SPECTACLES
  .byte 80 0 IT_WEBCANNON 80 0 IT_PISTOL 80 0 IT_MITT 60 0 IT_PASTE
  .byte 60 0 IT_SPRINGSHOES 60 0 IT_SPIKESHOES 60 0 IT_MACHETE
  .byte 40 0 IT_BOMBBOX 40 0 IT_BOW 20 0 IT_COMPASS 10 0 IT_PARAPICKUP 2 0 IT_ROPEPILE
  .byte 0 0 IT_BOMBBAG
END-CODE
: IG-CRATE-TYPE ( -- type )
  ['] IG-CRATE-ODDS 2 + BEGIN DUP @ DUP WHILE
    IG-ROLL 0= IF 2 + C@ EXIT THEN 3 +
  REPEAT DROP 2 + C@ ;
: IG-OPEN-CRATE ( slot -- )
  DUP IG-MARK-DEAD DUP OANIM + C@ DUP 0= OVER IT_THING_COUNT U< 0= OR IF DROP IG-CRATE-TYPE ELSE IG-CANONICAL-TYPE THEN
  OVER IG-X@ ROT IG-Y@ 0 0 IG-LOOT-NEW ;
: IG-OPEN-CHEST ( slot -- )
  1 OVER OFRAME + C!
  12 IG-ROLL 0= IF IT_BOMB SWAP IG-SCATTER-SLOT DUP -1 = IF DROP ELSE 40 SWAP IG-TIMER! THEN EXIT THEN
  2 IG-ROLL 3 + >R BEGIN R@ WHILE
    3 IG-ROLL IT_EMERALD + OVER IG-SCATTER R> 1- >R
  REPEAT R> DROP
  4 IG-ROLL 0= IF 3 IG-ROLL IT_EMERALDBIG + SWAP IG-SCATTER ELSE DROP THEN ;
: IG-OPEN-NEAR ( -- flag )
  IG-FIND-OPEN DUP -1 = IF DROP 0 EXIT THEN
  DUP IG-TYPE@ IT_CHEST = IF IG-OPEN-CHEST ELSE IG-OPEN-CRATE THEN -1 ;
: IG-BREAK-JAR ( slot -- )
  DUP IG-ALIVE? 0= IF DROP EXIT THEN
  DUP IG-MARK-DEAD
  3 IG-ROLL 0= IF IT_GOLDCHUNK ELSE
  6 IG-ROLL 0= IF IT_GOLDNUGGET ELSE
  12 IG-ROLL 0= IF IT_EMERALDBIG ELSE
  12 IG-ROLL 0= IF IT_SAPPHIREBIG ELSE
  12 IG-ROLL 0= IF IT_RUBYBIG ELSE
  6 IG-ROLL 0= IF IT_SPIDER ELSE
  12 IG-ROLL 0= IF IT_SNAKE ELSE 0 THEN THEN THEN THEN THEN THEN THEN
  DUP IF SWAP IG-SCATTER ELSE 2DROP THEN ;
: HERO-WHIP-BOX ( x y width height -- )
  IG-BOX2! IG-COARSE-BOX 0 IG_J !
  BEGIN IG-NEXT-WHIP DUP -1 = 0= WHILE
    DUP IG-TYPE@ IT_JAR = IF DUP IG-BREAK-JAR ELSE
      IG-WAKE-ITEM DUP IG-TYPE@ IT_BOMB = IF BOX2 @ H_X @ < IF -768 ELSE 768 THEN OVER IG-VX! THEN
    THEN DROP
  REPEAT DROP MOBS-WHIP-BOX ;
