\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ item-arms.fth, bank 28: what he does with a weapon in his hands, and what bullets, web balls and arrows touch. See build/hero/H8d-ABI.md.
\ Its doors are ARMS_STEP, ARMS_USE and BOW_FIRE; the stubs on the fixed side are in item-call.fth.
HEX
CODE ARMS_PUSH \ A, Y = low and high byte
  dex
  dex
  sta 0,x
  sty 1,x
  rts
END-CODE
CODE ARMS_BYTE \ A = a byte
  ldy #0
  jmp ARMS_PUSH
END-CODE
CODE HX ( -- x )
  lda H_X
  ldy H_X+1
  jmp ARMS_PUSH
END-CODE
CODE HY ( -- y )
  lda H_Y
  ldy H_Y+1
  jmp ARMS_PUSH
END-CODE
CODE ARMS-TYPE ( -- type|0 ) \ of what he holds
  ldy IG_HELD
  bmi none
  lda OTYPE,y
  jmp ARMS_BYTE
none: lda #0
  jmp ARMS_BYTE
END-CODE
CODE ARMS-KIND ( -- n ) \ 1 machete, 2 mattock
  lda IG_ATTACK
  jmp ARMS_BYTE
END-CODE
CODE ARMS-T ( -- n ) \ steps of the swing that are left, 11 .. 0
  lda H_WHIPTIMER
  jmp ARMS_BYTE
END-CODE
CODE ARMS-FACED ( n -- n ) \ to where he looks
  lda H_FACE+1
  bpl same
  sec
  lda #0
  sbc 0,x
  sta 0,x
  lda #0
  sbc 1,x
  sta 1,x
same: rts
END-CODE
CODE ARMS-HI ( n -- n*256 )
  lda 0,x
  sta 1,x
  lda #0
  sta 0,x
  rts
END-CODE
CODE ARMS-START ( kind -- )
  lda 0,x
  sta IG_ATTACK
  clc
  adc #$B
  sta H_WHIPTIMER
  lda #0
  sta H_WHIPTIMER+1
  sta H_WHIPPING+1
  lda #1
  sta H_WHIPPING
  inx
  inx
  rts
END-CODE
\ H_WHIPTIMER is the whip's: 11 - H_WHIPTIMER the picture of him, 1 the last step, in which he is free again. IG_ATTACK + 1: the side
\ where the blade came, FF is left. The mattock comes behind him twice, bit 0 is the first one's side then.
CODE ARMS-READY ( -- f ) \ the next step of the swing. Is there a blade in it, and the weapon in his hands?
  lda H_DEAD
  ora H_STUN
  beq count
  lda #1
  sta H_WHIPTIMER
count: dec H_WHIPTIMER
  ldy H_WHIPTIMER
  cpy #2
  bcs on
  lda #0
  sta H_WHIPPING
on: lda IG_ATTACK
  lsr a
  bcc his
  tya
  adc #12
  tay
his: cpy #10
  bne side
  lda IG_HELD
  bmi held             \ the built-in mattock makes only one back swing
side: lda sides,y
  beq held
  bmi no
  lsr a                \ 1: it comes before him, 2: behind him, 4: behind him again
  tay
  lda H_FACE+1
  bcs came
  eor #$FF
  dey
  beq came
  and #$FE
  asl IG_ATTACK+1
  adc #0
came: sta IG_ATTACK+1
held: ldy IG_HELD
  bmi builtin
  lda IG_ATTACK
  lsr a
  lda #IT_MACHETE
  bcs which
  lda #IT_MATTOCK
which: cmp OTYPE,y
  bne no
  beq yes
builtin: lda HHERO
  cmp #2
  bne no
  cmp IG_ATTACK
  bne no
  lda H_WHIPTIMER
  cmp #8               \ oMattockPre has expired, oMattockHit has not appeared yet
  beq no
  lda #IT_MATTOCK
yes: jmp ARMS_BYTE
no: lda #0
  beq yes
sides: .byte $FF 1 0 0 0 0 0 1 0 0 4 2 $FF     \ by H_WHIPTIMER: the mattock
  .byte $FF 0 0 1 0 0 1 $FF 0 0 2 $FF          \ and the machete, FF: no blade now
END-CODE
CODE BOW-OFF
  lda #0
  sta IG_BOW
  sta IG_BOW+1
  sta IG_STRENGTH
  sta IG_STRENGTH+1
  rts
END-CODE
CODE ARMS-SHOP? ( -- f ) \ is he in the shop's room
  lda H_Y
  sec
  sbc #$10
  sta IG_R
  lda H_Y+1
  sbc #0
  asl IG_R
  rol a
  asl a
  asl a
  sta IG_SIDE
  lda H_X+1
  sta IG_R
  lda H_X
  sec
  sbc #$10
  bcs room
  dec IG_R
room: ldy IG_R
  bne next
  cmp #$A0
  bcc here
next: sec
  sbc #$A0
  bcs right
  dec IG_R
right: inc IG_SIDE
  bne room
here: lda IG_SIDE        \ row * 4 + column
  lsr a
  lsr a
  tay
  lda IG_ROOMS,y
  sta IG_R
  lda IG_SIDE
  and #3
  tay
bit_: lsr IG_R
  dey
  bpl bit_
  lda #0
  rol a
  iny                    \ 0
  jmp ARMS_PUSH
END-CODE
CODE ARMS-STOP ( slot -- ) \ a web ball: five steps later it is a web
  ldy 0,x
  lda #0
  sta OVXL,y
  sta OVXH,y
  sta OVYL,y
  sta OVYH,y
  lda OTIMERL,y
  cmp #6
  bcc soon
  lda #5
  sta OTIMERL,y
soon: inx
  inx
  rts
END-CODE
CODE ARMS_BLADE \ at a step that has one: BOX2, SIZE2 = the box of the blade, IG_BEST = x where it is. X stays
  ldy H_WHIPTIMER
  lda IG_ATTACK
  lsr a
  bcs machete
  lda mattocks-1,y
  bcc pick
machete: lda machetes-1,y
pick: tay
  lda boxes+2,y
  sta SIZE2
  lda boxes+3,y
  sta SIZE2+2
  lda #0
  sta SIZE2+1
  sta SIZE2+3
  lda IG_ATTACK+1
  bpl right
  clc                  \ to the left: - dx - width
  lda boxes,y
  adc boxes+2,y
  eor #$FF
  clc
  adc #1
  jmp place
right: lda boxes,y
place: sta IG_R
  clc
  adc H_X
  sta BOX2
  lda IG_R
  and #$80
  beq xh
  lda #$FF
xh: adc H_X+1
  sta BOX2+1
  clc
  lda boxes+1,y        \ always above him
  adc H_Y
  sta BOX2+2
  lda #$FF
  adc H_Y+1
  sta BOX2+3
  lda IG_ATTACK+1
  asl a
  bcs left
  lda H_X
  adc #16
  sta IG_BEST
  lda H_X+1
  adc #0
  sta IG_BEST+1
  rts
left: lda H_X
  sbc #16
  sta IG_BEST
  lda H_X+1
  sbc #0
  sta IG_BEST+1
  rts
machetes: .byte $C 8 4 $C 8 4 0 0 0 0         \ by H_WHIPTIMER, 1 ..
mattocks: .byte $14 $1C $1C $18 $18 $14 $14 $10 $10 $10 $10
boxes: .byte 8 $F8 7 9  $F6 $EC $11 8  $F9 $ED $16 8  10 $F0 9 $14
  .byte 8 $F8 $B $C  8 $FA $B $C  8 $FB $B $C  8 $FC $B $C
END-CODE
CODE ARMS_BLOWS \ the blade in BOX2, SIZE2 touches creatures: each feels it in each step, reference/world.js, swing
  lda IG_BEST
  sta ARMS_AT+2
  lda IG_BEST+1
  sta ARMS_AT+3
  jsr MI_AWAY
  lda #0
  sta ARMS_AT
next: ldx #3
b: lda BOX2,x
  sta $7210,x
  dex
  bpl b
  lda SIZE2
  sta $7214
  lda SIZE2+2
  sta $7215
  ldy ARMS_AT
  jsr CREATURE_FIND
  bcc over
  sty ARMS_AT
  lda ARMS_AT+2
  sta $7210
  lda ARMS_AT+3
  sta $7211
  lda #2
  sta $7212
  lda IG_ATTACK
  sta $7213
  ldy OTYPE,x
  cpy #$E1             \ the giant spider: 1 and then a pause before him, behind him as any other
  bne man
  ldy H_WHIPTIMER
  cpy #8
  bcs behind
  dec $7212
  bne hit
behind: ldy #4
  sty $7213
  bne hit
man: cpy #IT_CAVEMAN   \ a machete hurts him when he lies there too
  bne hit
  lsr a
  bcc hit
  lda OXF,x
  cmp #98
  bcc hit
  lda #0
  sta OXF,x
hit: lda $70D8          \ one that dies leaves the order, and the next takes its place
  pha
  jsr CREATURE_HIT
  pla
  cmp $70D8
  beq next
  dec ARMS_AT
  jmp next
over: jmp MI_BACK
END-CODE
ARMS_AT 1 + CONSTANT ARMS_WHAT
FAST-WORDS item-walk.fth
FAST: STOPS-WEB? ( -- f ) \ is it something loose, and of no worth?
  OTYPE C@ IT_EXPLOSION U<  IT_ARROW IT? OR  OTYPE C@ IT_MATTOCKHEAD U< 0= OR      \ from there on, and the kapala
  OHOLDER C@ OFL C@ 2 AND OR 0= AND  IT_BONES IT? 0= AND
  OTYPE C@ IT_GIANTTIKIHEAD U<  IT_SIGN OTYPE C@ U< OR  AND                         \ between them is what hangs or stands there
  TREASURE? 0= AND ;
FAST: STOPPER \ by ARMS_WHAT: 0 jars, 1 skulls too, 2 all that stop a web
  BEGIN IG_COUNT C@ MORE? WHILE TAKE
    $80 MARKED? 0= IF  OTYPE C@ IF
      ARMS_WHAT C@ 2 U< IF
        IT_JAR IT?  IT_SKULL IT? ARMS_WHAT C@ 0<> AND  OR IF  TOUCHES? IF EXIT THEN  THEN
      ELSE
        OX @ IG_X0 @ IG_Y0 @ WITHIN? IF  STOPS-WEB? IF  TOUCHES? IF EXIT THEN  THEN THEN
      THEN
    THEN THEN
  REPEAT NOTHING ;
FAST: ARMS-NEXT ( -- slot|-1 ) WALK STOPPER GIVE ;           \ the next one that touches BOX2, SIZE2, after ARMS-SCAN
DECIMAL
: ARMS-SCAN ( what -- ) ARMS_WHAT C! IG-COARSE-BOX 0 IG_J ! ;
: ARMS-JARS  0 ARMS-SCAN BEGIN ARMS-NEXT DUP -1 = 0= WHILE IG-BREAK-JAR REPEAT DROP ;
CODE ARMS-BANK19 ( .. reason -- ) \ IG-SPECIAL-TICK in item-step.fth
  lda #$93
  ldy #$F6
  jmp IG_FAR
END-CODE
CODE ARMS_CELL ( pixel -- cell )
  lda 0,x              \ a level is less than 1,024 wide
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
CODE ARMS-BACKDROP ( -- look ) \ empty cave at IG_COL, IG_ROW, as in CAVE_LOOK
  lda IG_COL
  and #3
  sta IG_R
  lda IG_ROW
  and #3
  asl a
  asl a
  ora IG_R
  tay
  lda L_CAVE,y
  jmp ARMS_BYTE
END-CODE
CODE WEB_CELLS ( mode -- last first ) \ IG_COL, IG_ROW = the first cell of BOX2; last = its last column and row, first = the first column
  lda 0,x
  sta ARMS_WHAT
  lda #0
  sta ARMS_AT
  dex
  dex
  ldy #2               \ y, then x
axis: clc
  lda BOX2,y
  adc SIZE2,y
  sta 0,x
  lda BOX2+1,y
  adc SIZE2+1,y
  sta 1,x
  lda 0,x
  bne low
  dec 1,x
low: dec 0,x
  jsr ARMS_CELL
  lda 0,x
  pha
  lda BOX2,y
  sta 0,x
  lda BOX2+1,y
  sta 1,x
  jsr ARMS_CELL
  lda 0,x
  pha
  dey
  dey
  bpl axis
  pla
  sta IG_COL
  sta 0,x
  pla
  sta 2,x
  pla
  sta IG_ROW
  pla
  sta 3,x
  lda #0
  sta IG_COL+1
  sta IG_ROW+1
  rts
END-CODE
CODE WEB_NEXT ( last first -- last first f ) \ the next cell, row by row. f: that was the last one
  dex
  dex
  ldy #0
  lda IG_COL
  cmp 4,x
  bcc right
  lda IG_ROW
  cmp 5,x
  bcs done
  inc IG_ROW
  lda 2,x
  sta IG_COL
  bcc give
done: dey
  bmi give
right: inc IG_COL
give: sty 0,x
  sty 1,x
  rts
END-CODE
: ARMS-WEBS ( mode -- ) \ is a web in the cells of BOX2: 1 in ARMS_AT. Mode 3: destroy them, as oSlash does. An edit writes over BOX2
  WEB_CELLS
  BEGIN
    IG-CELL 32 AND IF
      1 ARMS_AT C!
      ARMS_WHAT C@ 3 = IF
        0 ARMS-BACKDROP IG_COL @ IG_ROW @ IG-EDIT IF HERO-DIRTY 1 IG_DIRTY C! 1 IG_MDIRTY C! ELSE 1 IG_FAILED C! THEN THEN THEN
  WEB_NEXT UNTIL DROP DROP ;
CODE ARMS-W@ ( slot array -- word )
  clc
  lda 0,x
  adc 2,x
  sta PTR
  lda 1,x
  adc #0
  sta PTR+1
  ldy #0
  lda (PTR),y
  sta 2,x
  ldy #64
  lda (PTR),y
  sta 3,x
  inx
  inx
  rts
END-CODE
: ARMS-AT ( n -- x ) ARMS-FACED HX + ;
: ARMS-SQUARE ( x y size -- ) DUP SIZE2 ! SIZE2 2 + ! BOX2 2 + ! BOX2 ! ;
: ARMS-DIGX IG_ATTACK 1+ C@ IF -16 ELSE 16 THEN HX + ;
: ARMS-DIG \ oMattockHit, at the end of its picture
  ARMS-DIGX HY
  OVER OVER IG-POINT 0= IF
    9 + OVER OVER IG-POINT 0= IF DROP DROP EXIT THEN THEN
  OVER ARMS_CELL IG_COL ! DUP ARMS_CELL IG_ROW !
  1 ARMS-SQUARE
  H_BLOCKCOUNT C@ 9 ARMS-BANK19 H_BLOCKCOUNT C@ = IF
    IG-CELL DUP 0= IF DROP EXIT THEN 10 ARMS-BANK19 THEN
  20 IG-ROLL 0= HHERO C@ 2 = 0= AND IF
    IG_HELD @ IG-MARK-DEAD
    IT_MATTOCKHEAD ARMS-DIGX HY 0 -512 IG-TRY-NEW DROP THEN ;
: ARMS-SWING
  ARMS-READY IF
    ARMS-T 8 < IF
      ARMS_BLADE
      ARMS-KIND 1 = IF 3 ARMS-WEBS ARMS_BLADE THEN
      ARMS_BLOWS ARMS-JARS
      ARMS-KIND 2 = IF ARMS-T 2 = IF ARMS-DIG THEN THEN
    ELSE
      ARMS-KIND 2 = IG_HELD @ 0< 0= AND IF ARMS-T DUP 9 = SWAP 10 = OR IF      \ 10 and 9: two of them
        IG_ATTACK 1+ C@ DUP 1 AND NEGATE IG_ATTACK 1+ C! ARMS_BLADE ARMS_BLOWS IG_ATTACK 1+ C! THEN THEN
      ARMS_BLADE ARMS_BLOWS
    THEN THEN ;
CODE ARMS-ANGER ( say|who -- ) \ SHOP-ANGER in item-shop.fth
  lda #$9A
  ldy #$D2
  jmp IG_FAR
END-CODE
CODE ARMS-DUCKS? ( -- f ) \ scrPlayerIsDucking.gml: does he duck, slower than 3 pixels a step, and does not swing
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
: BOW-HELD? ARMS-TYPE IT_BOW = ;
: BOW_FIRE \ scrFireBow.gml
  IG_BOW C@ 0= IF EXIT THEN
  BOW-HELD? 0= IF BOW-OFF EXIT THEN
  IT_ARROW
  14 ARMS-AT DUP HY IG-POINT IF DROP HX THEN
  HY ARMS-DUCKS? H_VX @ 0= AND 4 AND +
  H_VX @ ARMS-FACED IG_STRENGTH @ + 256 + 256 MAX ARMS-FACED
  0 IG-TRY-NEW DUP -1 = IF DROP ELSE
    10 OVER OEXTRA + C!
    IG_BOW 1+ C@ DUP 1 = IF DROP 0 THEN SWAP OTIMERL + C! THEN
  -1 IG_ARROWS +! 10 IG_COOL C! BOW-OFF ;
: ARMS-BOW ( -- ) \ oPlayer1.gml:300-318, 1723-1751
  BOW-HELD? 0= IF BOW-OFF EXIT THEN
  IG_BOW 1+ C@ DUP IF
    1- DUP IG_BOW 1+ C!
    DUP 0= IF IT_BOMB HX HY 0 0 IG-TRY-NEW DUP -1 = IF DROP ELSE 1 SWAP OTIMERL + C! THEN THEN
    DUP 81 < IF ARMS-SHOP? IF -244 ARMS-ANGER THEN THEN
  THEN DROP
  IG_PAD @ 64 AND 0= IF BOW_FIRE EXIT THEN
  IG_STRENGTH @ 3072 < IF 51 IG_STRENGTH +! 0 IG_BOW 1+ C! THEN ;
: ARMS-SHOTGUN? IG_TYPE @ IT_SHOTGUN = ;
HEX
CODE ARMS-SHOOT ( n -- ) \ n bullets, or a web ball, out of the weapon IG_TYPE. All rolls first, for none of them hangs on what is made; the speeds wait on the return stack
  lda 0,x
  sta MI_PLACE
  inx
  inx
  stx MI_FROM+1
  tsx
  stx MI_BY
roll: jsr r16         \ 6 + roll(3): the thirds begin at $5556 and $AAAB
  ldy #6
  cmp #$55
  bcc third
  bne second
  ldx IG_R
  cpx #$56
  bcc third
second: iny
  cmp #$AA
  bcc third
  bne last
  ldx IG_R
  cpx #$AB
  bcc third
last: iny
third: sty IG_TMP
  lda H_FACE+1
  bmi left
  ldy H_VX
  lda H_VX+1
  jmp add
left: sec
  lda #0
  sbc H_VX
  tay
  lda #0
  sbc H_VX+1
add: clc
  adc IG_TMP
  bmi least
  cmp #6
  bcs faced
least: lda #6          \ 6 pixels a step at least
  ldy #0
faced: bit H_FACE+1
  bpl push
  sta IG_TMP
  sty IG_TMP+1
  sec
  lda #0
  sbc IG_TMP+1
  tay
  lda #0
  sbc IG_TMP
push: pha
  tya
  pha
  lda IG_TYPE
  cmp #IT_SHOTGUN
  bne flat
  jsr r16
  sta IG_TMP
  jsr r16
  sta IG_TMP+1
  sec
  lda IG_TMP
  sbc IG_TMP+1
  tay
  lda #0
  sbc #0
  pha
  tya
  pha
  jmp rolled
flat: lda #0
  pha
  pha
rolled: dec MI_PLACE
  bne roll
  ldy #$E6             \ a bullet begins 8 before him, 9 to the left; a web ball 12
  ldx #8
  lda H_FACE+1
  bpl right
  inx
right: lda IG_TYPE
  cmp #IT_WEBCANNON
  bne gun
  dey
  ldx #12
gun: sty MI_FROM
  txa
  ldy H_FACE+1
  bpl ahead
  eor #$FF
  clc
  adc #1
ahead: ldy #0
  cmp #$80
  bcc plus
  dey
  clc
plus: adc H_X
  sta $7210
  tya
  adc H_X+1
  sta $7211
  sec
  lda H_Y
  sbc #2
  sta $7212
  lda H_Y+1
  sbc #0
  sta $7213
  ldx MI_FROM+1
  jsr MI_AWAY
  lda MI_BY
make: sta MI_PLACE
  lda MI_FROM
  jsr CREATURE_MAKE
  cpx #$FF
  beq full
  ldy MI_PLACE
  lda $0100,y
  sta OVXH,x
  lda $00FF,y
  sta OVXL,x
  lda $00FE,y
  sta OVYH,x
  lda $00FD,y
  sta OVYL,x
  tya
  sec
  sbc #4
  tsx
  stx MI_PLACE
  cmp MI_PLACE
  bne make
full: ldx MI_BY
  txs
  jmp MI_BACK
r16:
  .fast RANDOM-NUMBER random.fth rts
END-CODE
DECIMAL
: ARMS-GUN ( type -- ) \ scrUseItem.gml
  IG_COOL C@ IF DROP EXIT THEN
  IG_TYPE !
  ARMS-SHOTGUN? IF 6 ELSE 1 THEN ARMS-SHOOT
  20 -256 ARMS-SHOTGUN? IF DROP DROP 40 -768 THEN
  H_STATE @ DUP H_HANGING = SWAP H_CLIMB = OR IF DROP ELSE -256 H_VY +! ARMS-FACED H_VX +! THEN
  IG_COOL C! ;
CODE ARMS-TELEPORT \ TELEPORT in item-altar.fth
  lda #$9D
  ldy #$ED
  jmp IG_FAR
END-CODE
CODE ARMS-WAVE \ AWAVES in area-king.fth, 20 steps apart
  lda IG_COOL
  bne r
  lda #20
  sta IG_COOL
  lda #48              \ sndPsychic of compiler/sound-catalog.js
  sta $7DFC            \ OLDNOISE
  lda #$B0
  ldy #$F9
  jmp IG_FAR
r: rts
END-CODE
: ARMS_USE \ B is pressed
  ARMS-DUCKS? IF
    IG_PAD @ 4 AND IF
      10 IG_HELD @ OEXTRA + C!
      H_VX @ 2048 ARMS-FACED + 2 5 ITEM-SCALE 128 IG-DROP THEN EXIT THEN
  ARMS-TYPE
  DUP IT_TELEPORTER = IF DROP ARMS-TELEPORT EXIT THEN
  DUP 253 = IF DROP ARMS-WAVE EXIT THEN   \ the sceptre
  DUP IT_BOW = IF DROP
    IG_PAD @ 4 AND IF EXIT THEN
    IG_ARROWS @ 0= IF 13 IG_SAY C! EXIT THEN
    IG_COOL C@ IG_BOW C@ OR 0= IF BOW-OFF 1 IG_BOW C! THEN EXIT THEN
  DUP IT_MACHETE = IF DROP 1 ELSE
    DUP IT_MATTOCK = 0= IF ARMS-GUN EXIT THEN
    DROP H_GROUND? 0= IF EXIT THEN 2 THEN
  H_WHIPPING @ IF DROP EXIT THEN
  DUP 2 = IF 20 H_CANTJUMP ! THEN ARMS-START ;
HEX
CODE ARMS_FAR \ carry set: 40 or more away from him, across or down. Else IG_X = the square of the distance
  lda OXL,x
  sec
  sbc H_X
  sta IG_R
  lda OXH,x
  sbc H_X+1
  jsr square
  bcs far
  sta IG_X
  sty IG_X+1
  lda OYL,x
  sec
  sbc H_Y
  sta IG_R
  lda OYH,x
  sbc H_Y+1
  jsr square
  bcs far
  adc IG_X
  sta IG_X
  tya
  adc IG_X+1
  sta IG_X+1
  rts
square: beq plus        \ high byte in A, low in IG_R: carry clear, A, Y = the square. Carry set: too far
  cmp #$FF
  bne far
  lda #0
  sec
  sbc IG_R
  beq far
  jmp low
plus: lda IG_R
low: cmp #40
  bcs far
  sta $5205
  sta $5206
  lda $5205
  ldy $5206
  clc
  rts
far: sec
  rts
END-CODE
PRIM ARMS_FAR -C  WVAR IG_DISTANCE  WVAR IG_X  BVAR IG_BEST  BVAR IG_SIDE
FAST: CALM? ( -- f ) \ less than a pixel a step either way
  OVXH C@ 0=  OVXH C@ 255 =  OVXL C@ 0<> AND  OR  OVYH C@ 0=  OVYH C@ 255 =  OVYL C@ 0<> AND  OR  AND ;
FAST: NEAREST
  0 IG_SIDE C!  0 IG_J C!  255 IG_BEST C!  -1 IG_DISTANCE !
  BEGIN IG_COUNT C@ MORE? WHILE TAKE
    IT_ARROW IT? IF  $80 MARKED? 0= IF  ARMS_FAR 0= IF
      IG_X @ IG_DISTANCE @ U< IF  ITS-SLOT IG_BEST C!  IG_X @ IG_DISTANCE !  THEN
      IG_BOX_CANDIDATE IG_SIDE C@ OR IG_SIDE C!
    THEN THEN THEN
  REPEAT
  IG_SIDE C@ IF  IG_BEST C@ 255 = 0= IF  IG_BEST C@ LOOK-AT
    OFRAME C@ 0= IF  CALM? IF EXIT THEN THEN   \ it does not stick, nor fly
  THEN THEN NOTHING ;
FAST: ARMS-NEAREST ( -- slot|-1 ) WALK NEAREST GIVE ;        \ of the arrows, if one of them touches the box: oPlayer1.gml:2242-2257
DECIMAL
: ARMS-ARROWS
  HX 8 - HY 8 - 17 ARMS-SQUARE IG-COARSE-BOX
  ARMS-NEAREST DUP -1 = IF DROP EXIT THEN
  IG-MARK-DEAD 1 IG_ARROWS +! ;
: ARMS-WAY ( slot 0|128 -- ) \ BOX2, SIZE2 for x or y: where a bullet, 2 x 2, is and comes to in this step
  DUP IF 2 ELSE 0 THEN BOX2 + >R +
  DUP OXL ARMS-W@ 1- SWAP OVXL ARMS-W@ IG_PIXELS
  DUP 0< IF SWAP OVER + SWAP THEN
  H_ABS 2 + OVER 0< IF + 0 SWAP THEN \ BOX_TOUCH takes no negative places
  R@ 4 + ! R> ! ;
: ARMS-BULLET ( slot -- ) \ oJar 4_669, oSkull 4_669: jars and skulls on its way in this step break, and it flies on
  DUP 0 ARMS-WAY 128 ARMS-WAY
  1 ARMS-SCAN BEGIN ARMS-NEXT DUP -1 = 0= WHILE
    255 ARMS_AT 3 + C! DUP OTYPE + C@ IT_JAR = IF IG-BREAK-JAR ELSE IG-MARK-DEAD THEN REPEAT DROP ;
HEX
CODE ARMS-CAUGHT ( -- f ) \ the box touches a creature that stops a web: not in his hands, no giant spider
  jsr MI_AWAY
  ldy #0
next: ldx #3
b: lda BOX2,x
  sta $7210,x
  dex
  bpl b
  lda SIZE2
  sta $7214
  lda SIZE2+2
  sta $7215
  jsr CREATURE_FIND
  bcc over
  cpx IG_HELD
  beq next
  lda OTYPE,x
  cmp #$E1
  beq next
  cmp #IT_GIANTSPIDERHANG
  beq next
  sec
over: lda #0
  sbc #0
  eor #$FF
  sta ARMS_AT
  jsr MI_BACK
  dex
  dex
  lda ARMS_AT
  sta 0,x
  sta 1,x
  rts
END-CODE
DECIMAL
: ARMS-WEBBALL ( slot -- ) \ oWebBall.gml: a web, a thing or a creature stops it
  255 ARMS_AT 3 + C!
  DUP OXL ARMS-W@ 4 - OVER OYL ARMS-W@ 4 - 8 ARMS-SQUARE
  ARMS-CAUGHT 0= IF 2 ARMS-SCAN ARMS-NEXT -1 = IF 2 ARMS-WEBS ARMS_AT C@ 0= IF DROP EXIT THEN THEN THEN
  ARMS-STOP ;
: ARMS-FLIGHT ( slot -- ) DUP OTYPE + C@ 230 = IF ARMS-BULLET ELSE ARMS-WEBBALL THEN ;
HEX
CODE ARMS_UP \ carry set: X = the next of the creatures, from ARMS_AT + 2 on
  ldy ARMS_AT+2
  cpy $70D8
  bcs none
  ldx $7030,y
  inc ARMS_AT+2
  sec
  rts
none: clc
  rts
END-CODE
CODE ARMS_JARS \ the jars and skulls into MI_KEEP, ARMS_AT + 3 of them, once in a scan. X stays
  stx IG_BEST
  ldy ARMS_AT+3
  cpy #$FF
  bne listed
  ldx #0               \ the jars and skulls. MI_KEEP is free until creatures are called
order: cpx IG_COUNT
  bcs made
  ldy IG_ORDER,x
  inx
  lda OTYPE,y
  cmp #IT_JAR
  beq one
  cmp #IT_SKULL
  bne order
one: lda OSTATUS,y
  bmi order
  inc ARMS_AT+3
  tya
  ldy ARMS_AT+3
  sta MI_KEEP,y
  cpy #$3B
  bcc order
made: inc ARMS_AT+3
listed: ldx IG_BEST
  rts
END-CODE
CODE ARMS_PASSES \ carry clear: the bullet in slot X is near one of them, and no brick comes first. X stays
  lda OYL,x
  sec
  sbc #7               \ a jar reaches 6 up and down and 4 to the sides, a skull 4; one more for the part of a pixel
  sta IG_X
  lda OYH,x
  sbc #0
  sta IG_X+1
  lda OXL,x
  sec
  sbc #4
  sta IG_DISTANCE
  lda OXH,x
  sbc #0
  sta IG_DISTANCE+1
  lda OVXH,x
  bpl wide
  clc
  adc IG_DISTANCE
  sta IG_DISTANCE
  bcs same
  dec IG_DISTANCE+1
same: lda #0
  sec
  sbc OVXH,x
wide: clc
  adc #$A
  sta IG_SIDE
  ldy ARMS_AT+3
near: dey
  bmi far
  ldx MI_KEEP,y
  lda OYL,x
  sec
  sbc IG_X
  sta IG_R
  lda OYH,x
  sbc IG_X+1
  bne near
  lda IG_R
  cmp #$F
  bcs near
  sbc #1               \ carry is clear: 2 less
  cmp #$B
  bcc across
  lda OTYPE,x
  cmp #IT_SKULL
  beq near
across:
  lda OXL,x
  sec
  sbc IG_DISTANCE
  sta IG_R
  lda OXH,x
  sbc IG_DISTANCE+1
  bne near
  lda IG_R
  cmp IG_SIDE
  bcs near
  lda #$9A
  ldy #$E1
  jsr IG_FAR           \ a brick contact comes before the jar or skull
  ldx IG_BEST
  rts
far: sec
  ldx IG_BEST
  rts
END-CODE
PRIM ARMS_UP -C  PRIM ARMS_JARS -  PRIM ARMS_PASSES -C  BFIELD OTIMERL
FAST: FLYING \ the next bullet that is near a jar or a skull, or web ball that flies or has lain for 6 steps
  BEGIN ARMS_UP WHILE
    $E6 IT? IF  ARMS_JARS  ARMS_PASSES 0= IF EXIT THEN  THEN
    $E5 IT? IF
      OVXL C@ OVXH C@ OR OVYL C@ OR OVYH C@ OR IF EXIT THEN
      OTIMERL C@ 6 U< 0= IF EXIT THEN
    THEN
  REPEAT NOTHING ;
FAST: ARMS-FLYING ( -- slot|-1 ) WALK FLYING GIVE ;
DECIMAL
: ARMS-BUSY
  IG_BOW C@ IF ARMS-BOW THEN
  H_WHIPTIMER @ IF ARMS-KIND IF ARMS-SWING THEN THEN
  BOW-HELD? H_STUN @ H_DEAD @ OR 0= AND IF ARMS-ARROWS THEN
  0 ARMS_AT 2 + C! 255 ARMS_AT 3 + C!
  BEGIN ARMS-FLYING DUP -1 = 0= WHILE ARMS-FLIGHT REPEAT DROP ;
HEX
CODE ARMS_STEP \ after his actions in every step
  lda IG_BOW
  bne busy
  lda H_WHIPTIMER
  beq hands
  lda IG_ATTACK
  bne busy
hands: ldy IG_HELD
  bmi air
  lda OTYPE,y
  cmp #IT_BOW
  beq busy
air: ldy $70D8
  beq rest
loop: stx IG_TMP
l: ldx $702F,y
  lda OTYPE,x
  cmp #$E5
  beq fly
  cmp #$E6
  beq fly
  dey
  bne l
  ldx IG_TMP
rest: rts
fly: ldx IG_TMP
busy: jmp $DFF4        \ ARMS-BUSY
END-CODE
DECIMAL
