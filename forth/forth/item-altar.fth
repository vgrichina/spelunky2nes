\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ item-altar.fth, bank 29: Kali's altar, the golden idol with its boulder, and the teleporter; rites() of reference/world.js. See build/hero/H8d-ABI.md.
\ Its doors are ALTAR_STEP, ALTAR_BLAST, ALTAR_BREAK, ALTAR_DROP, ALTAR-WORK, TELEPORT and ALTAR-WALL. The boulder moves in bank 24, mobs-boulder.fth.
DECIMAL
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
  txa
  pha
  ldx #0
chunk: lda IG_RANDOM,x
  and #15
  jsr part
  lda IG_RANDOM,x
  .rep 4
  lsr a
  .end
  jsr part
  inx
  cpx #2
  bcc chunk
  pla
  tax
  .fast DEBRIS-SEED! rare-items-events.fth ldy #0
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
  lda IG_TMP
  clc
  adc #64
  sta IG_TMP
  rts
weylLow: .byte 19 196
weylHigh: .byte 63 254
jump0: .byte 0 192 166 102 9 201 175 111 148 84 50 242 157 93 59 251 0 76 68 8 88 20 28 80 47 99 107 39 119 59 51 127 0 201 168 97 64 137 232 33 158 87 54 255 222 23 118 191 0 114 92 46 163 209 255 141 84 38 8 122 247 133 171 217
  .byte 0 210 246 36 113 163 135 85 10 216 252 46 123 169 141 95 0 181 38 147 196 113 226 87 120 205 94 235 188 9 154 47 0 215 29 202 25 206 4 211 240 39 237 58 233 62 244 35 0 180 129 53 179 7 50 134 185 13 56 140 10 190 139 63
  .byte 0 124 119 11 101 25 18 110 198 186 177 205 163 223 212 168 0 188 66 254 17 173 83 239 59 135 121 197 42 150 104 212 0 234 238 4 204 38 34 200 135 109 105 131 75 161 165 79 0 200 48 248 107 163 91 147 219 19 235 35 176 120 128 72
  .byte 0 132 248 124 80 212 168 44 96 228 152 28 48 180 200 76 0 103 208 183 181 210 101 2 114 21 162 197 199 160 23 112 0 228 122 158 214 50 172 72 145 117 235 15 71 163 61 217 0 64 219 155 37 101 254 190 87 23 140 204 114 50 169 233
END-CODE
HEX
\ --- of the game, forth/forth/game-base.fth ---
7DF8 CONSTANT KA_COL        \ ALTARCOL: left half of the altar, 0 = none
7DF9 CONSTANT KA_ROW
7DFA CONSTANT KA_FALL       \ ALTARFALL: not 0 while it falls apart
7D0F CONSTANT KA_DEFILED    \ DEFILED: altars destroyed so far
7FC1 CONSTANT IDOLOUT       \ area + 1 in the step in which the idol is sold at the exit; LEAVES? clears it
7AAC CONSTANT KA_EXIT       \ HEND: column, row of the exit
\ --- our own ---
7D00 CONSTANT KA_BODIES     \ four that lie on the altar: slot, steps left. Slot FF = free
7FED CONSTANT KALI_FAVOR    \ 2 bytes, in halves. The game keeps it, the gifts and KALI_SEEN from level to level
\ 7FF0-7FF3 are the status bar's, see game-base.fth
7FEF CONSTANT KALI_GIFT     \ what she has given so far
7FDD CONSTANT KALI_SEEN     \ how many of DEFILED she has punished
7FFE CONSTANT HEAD_TIME     \ steps until the idol's head lets the boulder go, 0 = it does not
\ BL_ON, 7FFF, see item-call.fth: 0, or 4: the last four of H_BLOCKS are the boulder
7FF4 CONSTANT BL_STATE      \ its x, y, speed x, y, rolling: 9 bytes
7FFD CONSTANT KALI_DARK     \ 1: the level is dark; + 80: the spiders come in the next step
7DFF CONSTANT BL_SP
7FDE CONSTANT BL_BACK      \ scratch, 2 bytes
6810 CONSTANT BL_KEPT      \ 60 bytes shared with DARKER and RELIGHT, after the last altar call of the step
CODE KA_PUSH \ A, Y = low and high byte
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE KA-CELL ( pixel -- cell ) \ a level is less than 1,024 wide
  lda 0,x
  lsr 1,x
  ror a
  lsr 1,x
  ror a
  lsr a
  lsr a
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
: KA-X ( slot -- slot x ) DUP IG-X@ ;
: KA-Y ( slot -- slot y ) DUP IG-Y@ ;
CODE KA_BANK19 ( .. reason -- ) \ IG-SPECIAL-TICK in item-step.fth
  lda #$93
  ldy #$F6
  jmp IG_FAR
END-CODE
\ --- the altar: oEnemy.gml:191-229, oDamsel.gml:362-398 ---
CODE KA_LIES_AT ( slot -- )
  ldy 0,x
  inx
  inx
  txa
  pha
  tya
  tax
  .fast LIES? item-lies.fth pla
  tax
  rts
END-CODE
LIST: KA-ON-ALTAR? ( slot -- slot f )
  DUP KA_LIES_AT
  IG_R C@ FF = IF 0 EXIT THEN
  KA-X IG_R C@ + KA-CELL KA_COL C@ - 2 U<
  OVER IG-Y@ IG_R C@ + 8 + KA-CELL KA_ROW C@ = AND ;
LIST: KA-BODY-AT ( slot -- addr|0 )
  KA_BODIES 6 + BEGIN
    2DUP C@ = IF SWAP DROP EXIT THEN
    2 - DUP KA_BODIES U<
  UNTIL 2DROP 0 ;
LIST: KA-WAIT ( slot -- ready )
  DUP KA-BODY-AT DUP 0= IF
    DROP FF KA-BODY-AT DUP 0= IF 2DROP 0 EXIT THEN
    SWAP OVER C! 14
  ELSE SWAP DROP DUP 1+ C@ 7F AND THEN
  DUP IF 1- 80 OR SWAP 1+ C! 0 ELSE DROP FF SWAP C! -1 THEN ;
LIST: KA-NEXT ( -- slot|-1 )
  BEGIN IG_J C@ IG_CREATURES C@ U< WHILE
    IG_J C@ IG_CORDER + C@
    IG_J C@ 1+ IG_J C!
    DUP IG_HELD C@ = 0= IF
      KA-ON-ALTAR? IF DUP KA-WAIT IF
        IG_J C@ 1- IG_J C! EXIT
      THEN THEN
    THEN DROP
  REPEAT -1 ;
LIST: KA-LEFT ( -- )
  KA_BODIES 6 + BEGIN
    DUP 1+ C@ DUP 80 AND 0= IF OVER FF SWAP C! THEN
    7F AND OVER 1+ C! 2 - DUP KA_BODIES U<
  UNTIL DROP ;
IG_R CONSTANT WORTH_WHO  IG_R 1 + CONSTANT WORTH_STATE
CODE KA_VALUES
  .fast BODY-WORTH bodyworth.fth rts   \ the rule: forth/stitch/bodyworth.fth
END-CODE
CODE KA-WORTH ( slot -- slot halves ) \ half as much if he is dead, and she always the same
  ldy 0,x
  lda OTYPE,y
  sta IG_R
  lda OXF,y
  sta IG_R+1
  jsr KA_VALUES
  lda IG_TMP
  ldy #0
  jmp KA_PUSH
END-CODE
LIST: KA-OUT ( slot -- )
  0 OVER OTYPE + C! 0 OVER OFL + C! 0 OVER OANIM + C!
  DUP IG_R C! 0 0
  BEGIN DUP IG_CREATURES C@ U< WHILE
    DUP IG_CORDER + C@ >R 1+
    R@ IG_R C@ = IF R> DROP ELSE
      OVER IG_CORDER + R> SWAP C! SWAP 1+ SWAP
    THEN
  REPEAT DROP SWAP DROP IG_CREATURES C! ;
: KA-AWAY DUP ITEM_GAME_DETACH KA-OUT ; \ ( slot -- ) a creature leaves the level, and that is no kill
CODE KA_GIFTS
  .byte IT_CAPEPICKUP IT_GLOVES IT_SPECTACLES IT_MITT IT_SPRINGSHOES IT_SPIKESHOES IT_PASTE IT_COMPASS
END-CODE
CODE KA-GIFT-OWNED? ( type -- f )
  lda 0,x
  jsr IG_GEAR_MASK
  and H_GEAR_LO,y
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
LIST: KA-GIFT ( n -- type )
  8 BEGIN DUP WHILE
    OVER 7 AND ['] KA_GIFTS 2 + + C@
    DUP KA-GIFT-OWNED? 0= IF
      DUP IT_CAPEPICKUP = H_GEAR_LO C@ HG_JET AND 0= 0= AND 0= IF
        >R 2DROP R> EXIT
      THEN
    THEN DROP
    SWAP 1+ SWAP 1-
  REPEAT 2DROP
  H_GEAR_LO C@ HG_JET AND IF IT_BOMBBOX ELSE IT_JETPACK THEN ;
LIST: KA-GHOST? ( -- f )
  IG_CREATURES C@ BEGIN DUP WHILE
    1- DUP IG_CORDER + C@ IG-TYPE@ E3 = IF DROP -1 EXIT THEN
  REPEAT DROP 0 ;
LIST: KA-HEAD ( type -- f )
  THINGS PTR !
  BEGIN PTR @ C@ DUP WHILE
    OVER = IF
      DROP PTR @ 1+ C@ 10 * IG_X !
      PTR @ 2 + C@ 10 * DUP IG_Y ! FF AND IG_R C!
      -1 EXIT
    THEN 4 PTR +!
  REPEAT 2DROP 0 ;
DECIMAL
HEX
CODE KA_GIFT_POOFS
  lda #$FB
  ldy #$BA            \ FX_GIFT
  jmp IG_FAR
END-CODE
DECIMAL
: KA-GIVES ( type -- 20 )
  KALI_GIFT C@ 1 = IF KA_GIFT_POOFS THEN \ over the right half
  KA_COL C@ 1+ 16 * IG_Y @ 0 0 IG-TRY-NEW DROP 20 ;
LIST: KA-LIFE ( -- 23 )
  KALI_GIFT C@ 1+ KALI_GIFT C!
  5 IG-ROLL 4 + H_HP @ + 99 MIN H_HP ! 23 ;
LIST: KA-PLENTY ( -- say )
  KALI_GIFT C@ 3 U< 0= IF
    KALI_FAVOR @ KALI_GIFT C@ 32 * U< IF 24 ELSE 23 THEN EXIT
  THEN
  IG_BOMBS @ 80 U< IF 3 KALI_GIFT C! 99 IG_BOMBS C! 22 ELSE 23 THEN ;
LIST: KA_DECIDES ( -- say )
  KALI_FAVOR @ DUP 0< IF -16 > IF 16 ELSE 15 THEN EXIT THEN
  DUP 64 U< 0= IF DROP KA-PLENTY EXIT THEN
  DUP 0= IF DROP 17 EXIT THEN
  DUP 32 U< 0= IF
    DROP KALI_GIFT C@ 2 U< IF 2 KALI_GIFT C! 20 ELSE 21 THEN EXIT
  THEN
  16 U< IF 18 EXIT THEN
  KALI_GIFT C@ IF 19 ELSE 1 KALI_GIFT C! 20 THEN ;
LIST: KA-SAYS ( -- say ) \ scrGetFavorMsg.gml
  KA_DECIDES
  DUP 23 = IF DROP KA-LIFE EXIT THEN
  DUP 20 = IF DROP KALI_GIFT C@ 2 = IF IT_KAPALA ELSE 8 IG-ROLL KA-GIFT THEN KA-GIVES THEN ;
LIST: KA-SACRIFICES
  0 IG_J C!
  BEGIN KA-NEXT DUP -1 = 0= WHILE
    IG_J C@ >R
    KALI_FAVOR @ -16 > IF KA-WORTH KALI_FAVOR +! THEN
    KA-Y 8 - IG_Y !
    KA-SAYS OVER OTYPE + C@ IT_DAMSEL = 128 AND OR IG_SAY C! 14 OLDNOISE C! 10 SHAKE! KA-AWAY   \ 128: YOUR sacrifice, oDamsel.gml 375
    R> IG_J C!
  REPEAT DROP KA-LEFT ;
LIST: KA-SPIDERS \ oKaliHead.gml 2_0
  IT_KALIHEAD KA-HEAD 0= IF EXIT THEN
  6 IG_I ! BEGIN
    224 IG_X @ IG_Y @ 4 IG-ROLL 4 IG-ROLL - 256 * -1 3 IG-ROLL - 256 * MOBS-ITEM-SPAWN DROP
    IG_I @ 1- DUP IG_I ! 0= UNTIL ;
HEX
LIST: KA_UNRESERVE
  40 BEGIN DUP WHILE
    1- DUP OTYPE + C@ GHOST_RESERVED = IF 0 SWAP OTYPE + C! EXIT THEN
  REPEAT DROP ;
DECIMAL
LIST: KA-GHOST \ beside the picture of the original, half way up
  KA_UNRESERVE
  227 H_X @ COLS C@ 8 * > IF 328 ELSE -32 THEN LOGICX @ + LOGICY @ 120 + 0 0 MOBS-ITEM-SPAWN DROP ;
LIST: BALL-NEW \ where he is
  IT_BALL H_X @ H_Y @ 0 0 IG-TRY-NEW DUP 0< IF DROP ELSE 2 OVER OSTATUS + C! 128 OR BALLS C! THEN ;   \ 2: partly in a wall, perhaps
: KA-PUNISHES \ oSacAltarLeft.gml:19-77
  -32 KALI_FAVOR +! 14 IG_SAY C! 10 SHAKE
  KALI_SEEN C@
  DUP 0= OVER 1 > KALI_DARK C@ 0= 0= AND KA-GHOST? AND OR IF DROP KALI_DARK C@ 128 OR KALI_DARK C! ELSE
    1 = IF BALL-NEW ELSE 1 KALI_DARK C! KA-GHOST? 0= IF KA-GHOST THEN THEN THEN
  KALI_SEEN C@ 1+ KALI_SEEN C! ;
\ --- the idol: oGoldIdol.gml, oPlayer1.gml:1493, 2342-2360 ---
HEX
LIST: KA-IDOL ( -- slot|-1 )
  IG_COUNT C@ BEGIN DUP WHILE
    1- DUP IG_ORDER + C@
    DUP IG-TYPE@ IT_GOLDIDOL = IF
      DUP IG-STATUS@ 80 AND OVER OFL + C@ 20 AND OR 0= IF SWAP DROP EXIT THEN
    THEN DROP
  REPEAT DROP -1 ;
LIST: KA-CALM-KEEPER ( -- slot|-1 )
  IG_SHOP C@ 80 AND IG_THIEF C@ OR IG_MURDER C@ OR IF -1 EXIT THEN
  IG_CREATURES C@ BEGIN DUP WHILE
    1- DUP IG_CORDER + C@
    DUP IG-TYPE@ IT_SHOPKEEPER = OVER OXF + C@ 0= AND IF SWAP DROP EXIT THEN DROP
  REPEAT DROP -1 ;
CODE KA-FLOOR ( col row -- kind )
  lda 2,x
  ldy 0,x
  jsr CELL_PTR
  bcc empty
  ldy #0
  lda (PTR),y
  jmp done
empty: lda #0
done: inx
  inx
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
LIST: KA-WANTED? ( slot -- slot f )
  KA-CALM-KEEPER DUP -1 = IF DROP 0 EXIT THEN
  IG-X@ OVER IG-X@ - IG-ABS 50 U< IF
    KA-X KA-CELL OVER IG-Y@ 4 + KA-CELL KA-FLOOR IK_SHOPSMOOTH =
  ELSE 0 THEN ;
DECIMAL
: KA-SKULL? ( -- f ) IG_AREA C@ 1 = IF 32480 C@ 2 AND ELSE 0 THEN ; \ $7EE0: in a graveyard the idol is oCrystalSkull
: KA-FIVES ( -- n ) IG_AREA C@ 1+ KA-SKULL? IF 3 * THEN ;           \ its price, in 5000
LIST: KA-PAID ( slot -- )
  1 XCOUNTS 1+ +! 6 OLDNOISE C!
  KA-FIVES 5000 * IG-ADD-PENDING
  IG_COLLECT_COUNTER C@ 20 + 100 MIN IG_COLLECT_COUNTER C! IG-MARK-DEAD ;
: KA-MOVED ( slot -- slot ) 1 OVER OFRAME + C! ; \ its trigger is gone
HEX
LIST: KA_INWAY ( column row -- f )
  2DUP KA_EXIT 1+ C@ = SWAP KA_EXIT C@ = AND IF 2DROP -1 EXIT THEN
  67FE C@ = SWAP 67FD C@ = AND
  67FF C@ DUP 0= 0= SWAP 80 AND 0= AND AND ;
DECIMAL
: KA-HELD ( slot -- ) \ in his hands
  DUP OFRAME + C@ 0= IF KA-MOVED 100 HEAD_TIME C! IG_AREA C@ IF 1 26542 C! KA-SKULL? IF KA-GHOST? 0= IF KA-GHOST THEN THEN ELSE 100 SHAKE THEN THEN
  H_DEAD @ 0= H_X @ KA-CELL H_Y @ KA-CELL KA_INWAY AND IF KA-PAID KA-FIVES IDOLOUT C! KA-SKULL? IF 255 32273 +! THEN ELSE DROP THEN ; \ XCOUNTS+1: one idol less, one skull more
LIST: KA-IDOLS
  KA-IDOL DUP -1 = IF DROP EXIT THEN
  DUP IG_HELD @ = IF KA-HELD EXIT THEN
  KA-WANTED? IF KA-PAID 25 IG_SAY C! EXIT THEN
  DUP OFRAME + C@ 0= IF \ in the air: no boulder any more
    KA-X 4 - >R KA-Y 4 + R>
    OVER OVER SWAP IG-POINT 0= IF 7 + SWAP IG-POINT 0= IF KA-MOVED THEN ELSE 2DROP THEN THEN
  DROP ;
\ --- the boulder: oGiantTikiHead.gml 2_0, oBoulder.gml ---
HEX
CODE BL_CALL \ Y = low byte of the door in bank 24, less 1. All below $3C is lost
  stx BL_SP
  tya
  pha
  ldy #8
in: lda BL_STATE,y
  sta $20,y
  dey
  bpl in
  lda #<IG_FAR         \ a wall that breaks and a block that it crushes: ALTAR_BREAK, ALTAR_DROP
  sta $2A
  sta $2C
  lda #>IG_FAR
  sta $2B
  sta $2D
  lda #0
  sta $29
  sta BL_ON            \ while it moves its blocks are not in the list
  pla
  tay
  lda #$98
  jsr IG_FAR
  ldy #8
out: lda $20,y
  sta BL_STATE,y
  dey
  bpl out
  lda #4
  sta BL_ON
  ldx BL_SP
  rts
END-CODE
CODE BL-MAKE \ at IG_X, IG_Y + 12
  .fast PLACE-BOULDER items-events.fth ldy #$F9
  jmp BL_CALL
END-CODE
CODE BL-MOVE ( -- f ) \ has it moved, or broken something
  ldy #$F6             \ BOULDER_MOVE
  jsr BL_CALL
  lda $29
  ldy #0
  jmp KA_PUSH
END-CODE
CODE BL_AWAY \ the numbers of the boulder's code
  ldx #$3B
l: lda 0,x
  sta BL_KEPT,x
  dex
  bpl l
  ldx BL_SP
  lda #0
  sta IG_AGE_PHASE
  rts
END-CODE
CODE BL_HOME \ jump
  ldx #0
l: lda BL_KEPT,x
  sta 0,x
  inx
  cpx #$3C
  bne l
  rts
END-CODE
DECIMAL
: ALTAR-WALL IG-CELL DUP IF 10 KA_BANK19 ELSE DROP THEN ;
HEX
CODE ALTAR_BREAK \ $7210, $7211 = column, row of a wall
  jsr BL_AWAY
  lda #0
  sta IG_COL+1
  sta IG_ROW+1
  lda $7210
  sta IG_COL
  lda $7211
  sta IG_ROW
  jsr $DFEB            \ ALTAR-WALL
  lda IG_AREA            \ only a boulder crunches: no melting ice, no falling tree, no ray
  bne quiet
  lda #34
  sta OLDNOISE
quiet:
  jmp BL_HOME
END-CODE
CODE ALTAR_DROP \ $7210 = 4 * number of a push block
  jsr BL_AWAY
  ldy $7210
  .rep 4
  lda H_BLOCKS+I,y
  sta BOX2+I
  .end
  lda #1
  sta SIZE2
  sta SIZE2+2
  lda #0
  sta SIZE2+1
  sta SIZE2+3
  dex
  dex
  sta 1,x
  lda #9
  sta 0,x
  jsr KA_BANK19
  jmp BL_HOME
END-CODE
CODE BL-HIT? ( -- f ) \ does the box in BOX2, SIZE2 touch it
  .fast BOULDER-BOX items-cold-geometry.fth stx XS
  jsr BOX_TOUCH
  ldx XS
  ldy #0
  jmp KA_PUSH
END-CODE
DECIMAL
LIST: BL-SCATTER ( n -- n ) 16 IG-ROLL + 16 IG-ROLL - ;
LIST: ALTAR_BLAST \ oExplosion.gml 4_521: it breaks, and each of three rocks comes one time in three
  BL-HIT? 0= IF EXIT THEN
  H_BLOCKCOUNT C@ 4 - H_BLOCKCOUNT C! 0 BL_ON C! BLOCKS-REBUILD HERO-DIRTY 1 IG_MDIRTY C! 1 IG_DIRTY C!
  3 IG_LOOT ! BEGIN
    3 IG-ROLL 0= IF IT_ROCK BL_STATE @ BL-SCATTER BL_STATE 2 + @ BL-SCATTER 0 0 IG-TRY-NEW DROP THEN
    IG_LOOT @ 1- DUP IG_LOOT ! 0= UNTIL ;
LIST: ALTAR-WORK
  0 IG_AGE_PHASE C!
  KA_COL C@ IF KA_FALL C@ 0= IF KA-SACRIFICES THEN THEN
  KALI_DARK C@ DUP 127 AND KALI_DARK C! 128 AND >R
  KA_DEFILED C@ KALI_SEEN C@ = 0= IF KA-PUNISHES THEN
  R> IF KA-SPIDERS HEADS_F 1+ C@ IF F_HOLE HEADS_F 1+ C! 33 OLDNOISE C! THEN THEN \ alarm[0] = 1: one step after
  HEAD_TIME C@ DUP IF
    1- DUP HEAD_TIME C! 0= IF IT_GIANTTIKIHEAD KA-HEAD IF BL_ON C@ 0= IF BL-MAKE F_HOLE HEADS_F C! 0 BOULDERAT ! 33 OLDNOISE C! BLOCKS-REBUILD HERO-DIRTY 1 IG_MDIRTY C! THEN THEN THEN
  ELSE DROP THEN
  KA-IDOLS
  BL_ON C@ IF BL-MOVE IF BLOCKS-REBUILD THEN THEN
  IG_REMOVED C@ IF 11 KA_BANK19 THEN ;
: GHOST-COMES KA-GHOST? 0= IF KA-GHOST THEN ;
HEX
CODE ALTAR_STEP \ after the creatures have moved, in every step. Then the shop
  lda HEAD_TIME
  ora BL_ON
  bne work
  lda KA_DEFILED
  cmp KALI_SEEN
  bne work
  lda KALI_DARK
  bmi work
  lda KA_COL
  beq idol
  lda IG_CREATURES
  bne work
idol: ldy IG_COUNT
  beq shop
  stx IG_TMP
  lda #IT_GOLDIDOL
loop: ldx IG_ORDER-1,y
  cmp OTYPE,x
  beq found
  dey
  bne loop
  ldx IG_TMP
shop: ldy IG_HELD
  bmi goods
  lda OTYPE,y
  cmp #IT_KEY
  bne goods
  lda #$9C             \ KEY_FITS
  ldy #$E7
  jsr IG_FAR
  lda IG_REMOVED
  beq goods
  dex
  dex
  lda #0
  sta 1,x
  lda #11
  sta 0,x
  jsr KA_BANK19
goods: lda IG_SHOP
  bmi none
  ldy #$F0
  jmp IG_SHOP_CALL
none: rts
found: ldx IG_TMP
work: jsr $DFF1         \ ALTAR-WORK
  jmp shop
END-CODE
\ --- the teleporter: scrUseItem.gml:421-485 ---
CODE TP-CRUSH ( -- slot|-1 ) \ who is where he comes out dies, even a body. Not the damsel, ghosts and what flies: oEnemy's only
  jsr IG_BOX_HERO
  jsr MI_AWAY
  ldy #0
next: ldx #3
b: lda BOX,x
  sta $7210,x
  dex
  bpl b
  lda BOXSIZE
  sta $7214
  lda BOXSIZE+2
  sta $7215
  jsr CREATURE_FIND
  bcc over
  lda OTYPE,x
  cmp #IT_DAMSEL
  beq next
  cmp #$E3
  bcs next
  lda H_X
  sta $7210
  lda H_X+1
  sta $7211
  lda #99
  sta $7212
  lda #7
  sta $7213
  jsr CREATURE_HIT
  jsr HIT_GONE
  inc ITEM_EPOCH       \ what he drops belongs to the items from this step on
  stx BL_BACK
  jsr MI_BACK
  ldy BL_BACK
  lda OTYPE,y          \ a body is left
  beq gone
  cmp #$FF
  beq gone
  tya
  ldy #0
  jmp KA_PUSH
over: jsr MI_BACK
gone: lda #$FF
  tay
  jmp KA_PUSH
END-CODE
DECIMAL
LIST: TP-CORNER ( dx dy -- f ) IG_Y @ + SWAP IG_X @ + SWAP IG-POINT ;
LIST: TP-WALL? ( -- f ) -4 -4 TP-CORNER 4 -4 TP-CORNER OR -4 4 TP-CORNER OR 4 4 TP-CORNER OR ;
CODE TP_BALL ( -- ) \ he comes out of the teleporter
  ldy BALLS
  beq none
  lda H_X
  sta OXL-$80,y
  lda H_X+1
  sta OXH-$80,y
  lda H_Y
  sta OYL-$80,y
  lda H_Y+1
  sta OYH-$80,y
  lda #2
  sta OSTATUS-$80,y
none: rts
END-CODE
: TELEPORT ( -- )
  IG_PAD C@ 4 AND IF EXIT THEN
  H_X @ IG_X ! H_Y @ IG_Y !
  IG_PAD C@ 8 AND 0= IF IG_COOL C@ IF EXIT THEN THEN
  5 IG-ROLL 4 + 16 *
  IG_PAD C@ 8 AND IF NEGATE IG_Y @ + BEGIN DUP 16 < WHILE 16 + REPEAT IG_Y !
  ELSE H_FACE @ 0< IF NEGATE THEN IG_X @ + 8 MAX COLS C@ 16 * 8 - MIN IG_X ! THEN
  3 BEGIN DUP IF IG_Y @ 16 > IF TP-WALL? ELSE 0 THEN ELSE 0 THEN WHILE -16 IG_Y +! 1- REPEAT DROP
  IG_X @ H_X ! IG_Y @ H_Y ! TP_BALL H_FALLING H_STATE ! HERO-DIRTY TP-CRUSH DUP -1 = IF DROP ELSE KA-AWAY THEN ;
