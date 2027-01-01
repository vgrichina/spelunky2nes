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
CODE KA-X ( slot -- slot x )
  ldy 0,x
  lda OXL,y
  pha
  lda OXH,y
  tay
  pla
  jmp KA_PUSH
END-CODE
CODE KA-Y ( slot -- slot y )
  ldy 0,x
  lda OYL,y
  pha
  lda OYH,y
  tay
  pla
  jmp KA_PUSH
END-CODE
CODE KA_BANK19 ( .. reason -- ) \ IG-SPECIAL-TICK in item-step.fth
  lda #$93
  ldy #$F6
  jmp IG_FAR
END-CODE
\ --- the altar: oEnemy.gml:191-229, oDamsel.gml:362-398 ---
CODE KA-NEXT ( -- slot|-1 ) \ the next in the order that has lain on it for its time; those before it are counted
  stx IG_TMP
loop: ldy IG_J
  cpy IG_CREATURES
  bcc more
  lda #$FF
  tay
  bne give
more: inc IG_J
  ldx IG_CORDER,y
  cpx IG_HELD
  beq loop
  .fast LIES? item-lies.fth lda IG_R     \ his middle is so much to the right of his place, and his feet 8 more under it
  bmi loop
  lda IG_R
  clc
  adc OXL,x
  sta IG_X
  lda OXH,x
  adc #0
  jsr cell
  sec
  sbc KA_COL
  cmp #2
  bcs loop
  lda IG_R
  clc
  adc #8
  adc OYL,x
  sta IG_X
  lda OYH,x
  adc #0
  jsr cell
  cmp KA_ROW
  bne loop
  stx IG_R
  ldy #6
find: lda KA_BODIES,y
  cmp IG_R
  beq known
  dey
  dey
  bpl find
  ldy #6
free: lda KA_BODIES,y
  cmp #$FF
  beq new
  dey
  dey
  bpl free
again: jmp loop         \ more than four at once: he waits
new: txa
  sta KA_BODIES,y
  lda #20
  bne count
known: lda KA_BODIES+1,y
  and #127
  beq over
count: sec
  sbc #1
  ora #128             \ he lies there in this step too
  sta KA_BODIES+1,y
  bne again
over: lda #$FF
  sta KA_BODIES,y
  dec IG_J             \ he is going to leave the order
  txa
  ldy #0
give: ldx IG_TMP
  jmp KA_PUSH
cell: lsr a
  ror IG_X
  lsr a
  ror IG_X
  lda IG_X
  lsr a
  lsr a
  rts
END-CODE
CODE KA-LEFT ( -- ) \ who does not lie there any more is forgotten
  lda KA_BODIES
  and KA_BODIES+2
  and KA_BODIES+4
  and KA_BODIES+6
  bpl scan
  lda KA_BODIES+1
  ora KA_BODIES+3
  ora KA_BODIES+5
  ora KA_BODIES+7
  bpl done
scan: ldy #6
loop: lda KA_BODIES+1,y
  bmi stays
  lda #$FF
  sta KA_BODIES,y
stays: and #127
  sta KA_BODIES+1,y
  dey
  dey
  bpl loop
done: rts
END-CODE
CODE KA-WORTH ( slot -- slot halves ) \ half as much if he is dead, and she always the same
  ldy 0,x
  lda OTYPE,y
  cmp #IT_DAMSEL
  bne man
  lda #16
  bne save
man: cmp #IT_SHOPKEEPER
  bne cave
  lda #24
  bne dead
cave: cmp #IT_CAVEMAN
  bne other
  lda #4
  bne dead
other: lda #2
dead: sta IG_R
  lda OXF,y
  cmp #99
  lda IG_R
  bcc save
  lsr a
save: ldy #0
  jmp KA_PUSH
END-CODE
CODE KA-OUT ( slot -- )
  stx IG_TMP
  lda 0,x
  tax
  lda #0
  sta OTYPE,x
  sta OFL,x
  sta OANIM,x
  stx IG_R
  ldy #0
  ldx #0
loop: cpy IG_CREATURES
  bcs over
  lda IG_CORDER,y
  iny
  cmp IG_R
  beq loop
  sta IG_CORDER,x
  inx
  bne loop
over: stx IG_CREATURES
  ldx IG_TMP
  inx
  inx
  rts
END-CODE
: KA-AWAY DUP ITEM-GAME-DETACH KA-OUT ; \ ( slot -- ) a creature leaves the level, and that is no kill
CODE KA-GIFT ( n -- type ) \ scrGetFavorMsg.gml: from the n-th on the first that he does not have
  lda #8
  sta IG_R+1
loop: lda 0,x
  and #7
  tay
  lda gifts,y
  sta IG_SIDE
  jsr IG_GEAR_MASK
  and H_GEAR_LO,y
  bne next
  lda IG_SIDE
  cmp #IT_CAPEPICKUP
  bne found
  lda H_GEAR_LO        \ no cape with the jetpack
  and #HG_JET
  beq cape
next: inc 0,x
  dec IG_R+1
  bne loop
  lda H_GEAR_LO
  and #HG_JET
  bne box
  lda #IT_JETPACK
  bne found
box: lda #IT_BOMBBOX
  bne found
cape: lda IG_SIDE
found: sta 0,x
  lda #0
  sta 1,x
  rts
gifts: .byte IT_CAPEPICKUP IT_GLOVES IT_SPECTACLES IT_MITT IT_SPRINGSHOES IT_SPIKESHOES IT_PASTE IT_COMPASS
END-CODE
CODE KA-GHOST? ( -- f )
  ldy IG_CREATURES
loop: dey
  bmi none
  stx IG_TMP
  ldx IG_CORDER,y
  lda OTYPE,x
  ldx IG_TMP
  cmp #$E3
  bne loop
  lda #$FF
  tay
  jmp KA_PUSH
none: lda #0
  tay
  jmp KA_PUSH
END-CODE
CODE KA-HEAD ( type -- f ) \ of a thing in the level's list: IG_X, IG_Y = left and upper edge of its cell
  lda #<THINGS
  sta PTR
  lda #>THINGS
  sta PTR+1
loop: ldy #0
  lda (PTR),y
  beq none
  cmp 0,x
  beq found
  clc
  lda PTR
  adc #4
  sta PTR
  bcc loop
  inc PTR+1
  bne loop
found: iny
  lda (PTR),y
  jsr pixels
  sta IG_X+1
  lda IG_R
  sta IG_X
  iny
  lda (PTR),y
  jsr pixels
  sta IG_Y+1
  lda IG_R
  sta IG_Y
  lda #$FF
none: sta 0,x
  sta 1,x
  rts
pixels: sta IG_R
  lda #0
  .rep 4
  asl IG_R
  rol a
  .end
  rts
END-CODE
DECIMAL
: KA-GIVES ( type -- 20 ) \ over the right half
  KA_COL C@ 1+ 16 * IG_Y @ 0 0 IG-TRY-NEW DROP 20 ;
: KA-LIFE ( -- 23 )
  KALI_GIFT C@ 1+ KALI_GIFT C!
  5 IG-ROLL 4 + H_HP @ + 99 MIN H_HP ! 23 ;
KALI_FAVOR CONSTANT FAVOUR_LO  KALI_FAVOR 1 + CONSTANT FAVOUR_HI
IG_BOMBS CONSTANT ALTAR_BOMBS  IG_BOMBS 1 + CONSTANT ALTAR_BOMBS_HI
CODE KA_OWES \ carry clear: the favour is less than 32 for each gift
  lda KALI_GIFT
  lsr a
  lsr a
  lsr a
  sta IG_TMP
  lda KALI_GIFT
  asl a
  asl a
  asl a
  asl a
  asl a
  eor #$FF
  sec
  adc FAVOUR_LO        \ the carry of favour - 32 * gifts
  lda FAVOUR_HI
  sbc IG_TMP
  rts
END-CODE
CODE KA_FAVOUR
  .fast FAVOUR-SAYS favour.fth rts   \ the rule: forth/stitch/favour.fth
END-CODE
CODE KA_DECIDES ( -- say )
  jsr KA_FAVOUR
  dex
  dex
  lda IG_TMP
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
: KA-SAYS ( -- say ) \ scrGetFavorMsg.gml
  KA_DECIDES
  DUP 23 = IF DROP KA-LIFE EXIT THEN
  DUP 20 = IF DROP KALI_GIFT C@ 2 = IF IT_KAPALA ELSE 8 IG-ROLL KA-GIFT THEN KA-GIVES THEN ;
: KA-SACRIFICES
  0 IG_J C!
  BEGIN KA-NEXT DUP -1 = 0= WHILE
    IG_J C@ >R
    KALI_FAVOR @ -16 > IF KA-WORTH KALI_FAVOR +! THEN
    KA-Y 8 - IG_Y !
    KA-SAYS OVER OTYPE + C@ IT_DAMSEL = 128 AND OR IG_SAY C! KA-AWAY   \ 128: YOUR sacrifice, oDamsel.gml 375
    R> IG_J C!
  REPEAT DROP KA-LEFT ;
: KA-SPIDERS \ oKaliHead.gml 2_0
  IT_KALIHEAD KA-HEAD 0= IF EXIT THEN
  6 IG_I ! BEGIN
    224 IG_X @ IG_Y @ 4 IG-ROLL 4 IG-ROLL - 256 * -1 3 IG-ROLL - 256 * MOBS-ITEM-SPAWN DROP
    IG_I @ 1- DUP IG_I ! 0= UNTIL ;
HEX
CODE KA_UNRESERVE
  ldy #$3F
slot: lda OTYPE,y
  cmp #GHOST_RESERVED
  beq release
  dey
  bpl slot
  rts
release: lda #0
  sta OTYPE,y
  rts
END-CODE
DECIMAL
: KA-GHOST \ beside the picture of the original, half way up
  KA_UNRESERVE
  227 H_X @ COLS C@ 8 * > IF 328 ELSE -32 THEN LOGICX @ + LOGICY @ 120 + 0 0 MOBS-ITEM-SPAWN DROP ;
: KA-PUNISHES \ oSacAltarLeft.gml:19-77. The second time it is ball and chain, which the hero does not have yet
  -32 KALI_FAVOR +! 14 IG_SAY C!
  KALI_SEEN C@
  DUP 0= OVER 1 > KALI_DARK C@ 0= 0= AND KA-GHOST? AND OR IF DROP KALI_DARK C@ 128 OR KALI_DARK C! ELSE
    1 = 0= IF 1 KALI_DARK C! KA-GHOST? 0= IF KA-GHOST THEN THEN THEN
  KALI_SEEN C@ 1+ KALI_SEEN C! ;
\ --- the idol: oGoldIdol.gml, oPlayer1.gml:1493, 2342-2360 ---
HEX
CODE KA-IDOL ( -- slot|-1 )
  stx IG_TMP
  ldy IG_COUNT
loop: dey
  bmi none
  ldx IG_ORDER,y
  lda OTYPE,x
  cmp #IT_GOLDIDOL
  bne loop
  lda OSTATUS,x
  bmi loop
  lda OFL,x
  and #32              \ buried
  bne loop
  txa
  ldy #0
  beq give
none: lda #$FF
  tay
give: ldx IG_TMP
  jmp KA_PUSH
END-CODE
CODE KA-WANTED? ( slot -- slot f ) \ the shopkeeper buys it: it is on his floor, less than 80 from him, and he is calm
  stx IG_TMP
  ldy 0,x
  sty IG_R
  lda IG_SHOP
  bmi no
  lda IG_THIEF
  ora IG_MURDER
  bne no
  ldy IG_CREATURES
loop: dey
  bmi no
  ldx IG_CORDER,y
  lda OTYPE,x
  cmp #IT_SHOPKEEPER
  bne loop
  lda OXF,x
  bne loop
  ldy IG_R
  sec
  lda OXL,y
  sbc OXL,x
  sta IG_X
  lda OXH,y
  sbc OXH,x
  beq right
  cmp #$FF
  bne no
  lda #0
  sec
  sbc IG_X
  beq no
  sta IG_X
right: lda IG_X
  cmp #80
  bcs no
  lda OXL,y
  sta IG_X
  lda OXH,y
  jsr cell
  pha
  lda OYL,y
  clc
  adc #4
  sta IG_X
  lda OYH,y
  adc #0
  jsr cell
  tay
  pla
  jsr CELL_PTR
  bcc no
  ldy #0
  lda (PTR),y
  cmp #IK_SHOPSMOOTH
  bne no
  lda #$FF
  bne give
no: lda #0
give: ldx IG_TMP
  tay
  jmp KA_PUSH
cell: lsr a
  ror IG_X
  lsr a
  ror IG_X
  lda IG_X
  lsr a
  lsr a
  rts
END-CODE
DECIMAL
: KA-SKULL? ( -- f ) IG_AREA C@ 1 = IF 32480 C@ 2 AND ELSE 0 THEN ; \ $7EE0: in a graveyard the idol is oCrystalSkull
: KA-FIVES ( -- n ) IG_AREA C@ 1+ KA-SKULL? IF 3 * THEN ;           \ its price, in 5000
: KA-PAID ( slot -- )
  KA-FIVES 5000 * IG-ADD-PENDING
  IG_COLLECT_COUNTER C@ 20 + 100 MIN IG_COLLECT_COUNTER C! IG-MARK-DEAD ;
: KA-MOVED ( slot -- slot ) 1 OVER OFRAME + C! ; \ its trigger is gone
HEX
CODE KA_INWAY ( column row -- f ) \ is it a way out? Also the open second one, game-beasts.fth: oXMarket and oXGold are oExits too
  lda 0,x
  ldy 2,x
  inx
  inx
  cpy KA_EXIT
  bne second
  cmp KA_EXIT+1
  beq yes
second: cpy $67FD
  bne no
  cmp $67FE
  bne no
  lda $67FF            \ 0: none, bit 7: still closed
  beq no
  bpl yes
no: lda #0
  beq give
yes: lda #$FF
give: sta 0,x
  sta 1,x
  rts
END-CODE
DECIMAL
: KA-HELD ( slot -- ) \ in his hands
  DUP OFRAME + C@ 0= IF KA-MOVED 100 HEAD_TIME C! THEN
  H_DEAD @ 0= H_X @ KA-CELL H_Y @ KA-CELL KA_INWAY AND IF KA-PAID KA-FIVES IDOLOUT C! KA-SKULL? IF 255 32273 +! THEN ELSE DROP THEN ; \ XCOUNTS+1: one idol less, one skull more
: KA-IDOLS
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
  lda IG_X
  sta BL_STATE
  lda IG_X+1
  sta BL_STATE+1
  lda IG_Y
  clc
  adc #12
  sta BL_STATE+2
  lda IG_Y+1
  adc #0
  sta BL_STATE+3
  ldy #$F9             \ BOULDER_BIRTH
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
  lda BL_STATE
  sec
  sbc #14
  sta BOX
  lda BL_STATE+1
  sbc #0
  sta BOX+1
  lda BL_STATE+2
  sec
  sbc #16
  sta BOX+2
  lda BL_STATE+3
  sbc #0
  sta BOX+3
  lda #28
  sta BOXSIZE
  lda #32
  sta BOXSIZE+2
  lda #0
  sta BOXSIZE+1
  sta BOXSIZE+3
  stx XS
  jsr BOX_TOUCH
  ldx XS
  ldy #0
  jmp KA_PUSH
END-CODE
DECIMAL
: BL-SCATTER ( n -- n ) 16 IG-ROLL + 16 IG-ROLL - ;
: ALTAR_BLAST \ oExplosion.gml 4_521: it breaks, and each of three rocks comes one time in three
  BL-HIT? 0= IF EXIT THEN
  H_BLOCKCOUNT C@ 4 - H_BLOCKCOUNT C! 0 BL_ON C! BLOCKS-REBUILD HERO-DIRTY 1 IG_MDIRTY C! 1 IG_DIRTY C!
  3 IG_LOOT ! BEGIN
    3 IG-ROLL 0= IF IT_ROCK BL_STATE @ BL-SCATTER BL_STATE 2 + @ BL-SCATTER 0 0 IG-TRY-NEW DROP THEN
    IG_LOOT @ 1- DUP IG_LOOT ! 0= UNTIL ;
: ALTAR-WORK
  0 IG_AGE_PHASE C!
  KA_COL C@ IF KA_FALL C@ 0= IF KA-SACRIFICES THEN THEN
  KALI_DARK C@ DUP 127 AND KALI_DARK C! 128 AND >R
  KA_DEFILED C@ KALI_SEEN C@ = 0= IF KA-PUNISHES THEN
  R> IF KA-SPIDERS THEN \ alarm[0] = 1: one step after
  HEAD_TIME C@ DUP IF
    1- DUP HEAD_TIME C! 0= IF IT_GIANTTIKIHEAD KA-HEAD IF BL_ON C@ 0= IF BL-MAKE BLOCKS-REBUILD HERO-DIRTY 1 IG_MDIRTY C! THEN THEN THEN
  ELSE DROP THEN
  KA-IDOLS
  BL_ON C@ IF BL-MOVE IF BLOCKS-REBUILD THEN THEN
  IG_REMOVED C@ IF 11 KA_BANK19 THEN ;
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
shop: lda IG_SHOP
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
: TP-CORNER ( dx dy -- f ) IG_Y @ + SWAP IG_X @ + SWAP IG-POINT ;
: TP-WALL? ( -- f ) -4 -4 TP-CORNER 4 -4 TP-CORNER OR -4 4 TP-CORNER OR 4 4 TP-CORNER OR ;
: TELEPORT ( -- )
  IG_PAD C@ 4 AND IF EXIT THEN
  H_X @ IG_X ! H_Y @ IG_Y !
  IG_PAD C@ 8 AND 0= IF IG_COOL C@ IF EXIT THEN THEN
  5 IG-ROLL 4 + 16 *
  IG_PAD C@ 8 AND IF NEGATE IG_Y @ + BEGIN DUP 16 < WHILE 16 + REPEAT IG_Y !
  ELSE H_FACE @ 0< IF NEGATE THEN IG_X @ + 8 MAX COLS C@ 16 * 8 - MIN IG_X ! THEN
  3 BEGIN DUP IF IG_Y @ 16 > IF TP-WALL? ELSE 0 THEN ELSE 0 THEN WHILE -16 IG_Y +! 1- REPEAT DROP
  IG_X @ H_X ! IG_Y @ H_Y ! H_FALLING H_STATE ! HERO-DIRTY TP-CRUSH DUP -1 = IF DROP ELSE KA-AWAY THEN ;
