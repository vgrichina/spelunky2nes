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
: HX ( -- x ) H_X @ ;
: HY ( -- y ) H_Y @ ;
: ARMS-TYPE ( -- type|0 )
  IG_HELD C@ DUP 80 AND IF DROP 0 ELSE IG-TYPE@ THEN ;
: ARMS-KIND ( -- n ) IG_ATTACK C@ ;
: ARMS-T ( -- n ) H_WHIPTIMER C@ ;
: ARMS-FACED ( n -- n ) H_FACE @ 0< IF NEGATE THEN ;
LIST: ARMS-START ( kind -- )
  DUP IG_ATTACK C! B + FF AND H_WHIPTIMER ! 1 H_WHIPPING ! ;
\ H_WHIPTIMER is the whip's: 11 - H_WHIPTIMER the picture of him, 1 the last step, in which he is free again. IG_ATTACK + 1: the side
\ where the blade came, FF is left. The mattock comes behind him twice, bit 0 is the first one's side then.
IG_R CONSTANT ARMS_READY_TYPE
IG_R 1 + CONSTANT ARMS_SIDE_CODE
CODE ARMS_SIDE_TABLE
  .byte $FF 1 0 0 0 0 0 1 0 0 4 2 $FF
  .byte $FF 0 0 1 0 0 1 $FF 0 0 2 $FF
END-CODE
CODE ARMS-READY ( -- type|0 )
  .fast READY-SWING r3-items-arms.fth lda ARMS_READY_TYPE
  jmp ARMS_BYTE
END-CODE
CODE BOW-OFF
  .fast BOW-RESET items-motion.fth rts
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
LIST: ARMS-STOP ( slot -- )
  0 OVER IG-VX! 0 OVER IG-VY!
  OTIMERL + DUP C@ 6 U< IF DROP ELSE 5 SWAP C! THEN ;
CODE ARMS_MACHETE_FRAMES
  .byte $C 8 4 $C 8 4 0 0 0 0
END-CODE
CODE ARMS_MATTOCK_FRAMES
  .byte $14 $1C $1C $18 $18 $14 $14 $10 $10 $10 $10
END-CODE
CODE ARMS_BLADE_BOXES
  .byte 8 $F8 7 9  $F6 $EC $11 8  $F9 $ED $16 8  10 $F0 9 $14
  .byte 8 $F8 $B $C  8 $FA $B $C  8 $FB $B $C  8 $FC $B $C
END-CODE
LIST: ARMS-SIGN ( byte -- signed )
  DUP 80 AND IF 100 - THEN ;
LIST: ARMS-BLADE-FRAME ( -- address )
  ARMS-T 1-
  ARMS-KIND 1 = IF ['] ARMS_MACHETE_FRAMES ELSE ['] ARMS_MATTOCK_FRAMES THEN
  2 + + C@ ['] ARMS_BLADE_BOXES 2 + + ;
LIST: ARMS_BLADE
  ARMS-BLADE-FRAME
  DUP 2 + C@ SIZE2 ! DUP 3 + C@ SIZE2 2 + !
  DUP C@ ARMS-SIGN
  IG_ATTACK 1+ C@ 80 AND IF NEGATE SIZE2 @ - THEN
  DUP IG_R C! H_X @ + BOX2 !
  1+ C@ ARMS-SIGN H_Y @ + BOX2 2 + !
  H_X @ IG_ATTACK 1+ C@ 80 AND IF 10 - ELSE 10 + THEN IG_BEST ! ;
CODE ARMS_SEARCH_BOX \ pass BOX2 to the creature finder, keeping its cursor in Y
  ldx #3
b: lda BOX2,x
  sta $7210,x
  dex
  bpl b
  lda SIZE2
  sta $7214
  lda SIZE2+2
  sta $7215
  rts
END-CODE
CODE ARMS_BLOWS \ the blade in BOX2, SIZE2 touches creatures: each feels it in each step, reference/world.js, swing
  lda IG_BEST
  sta ARMS_AT+2
  lda IG_BEST+1
  sta ARMS_AT+3
  jsr MI_AWAY
  lda #0
  sta ARMS_AT
next: jsr ARMS_SEARCH_BOX
  ldy ARMS_AT
  jsr CREATURE_FIND
  bcc over
  sty ARMS_AT
  .fast BLADE-HIT rare-items-arms.fth lda $70D8          \ one that dies leaves the order, and the next takes its place
  pha
  jsr CREATURE_HIT
  jsr HIT_GONE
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
LIST: WEB-RECT ( mode -- max-col max-row first-col )
  ARMS_WHAT C! 0 ARMS_AT C!
  BOX2 @ SIZE2 @ + 1- ARMS_CELL
  BOX2 2 + @ SIZE2 2 + @ + 1- ARMS_CELL
  BOX2 @ ARMS_CELL DUP IG_COL !
  BOX2 2 + @ ARMS_CELL IG_ROW ! ;
LIST: WEB-NEXT ( max-col max-row first-col -- max-col max-row first-col done )
  >R OVER IG_COL C@ SWAP U< IF
    IG_COL C@ 1+ IG_COL C! R> 0 EXIT
  THEN
  DUP IG_ROW C@ SWAP U< IF
    IG_ROW C@ 1+ IG_ROW C! R> DUP IG_COL C! 0
  ELSE R> -1 THEN ;
LIST: ARMS-WEBS ( mode -- ) \ Mode 3 destroys webs. The edit can overwrite BOX2.
  WEB-RECT
  BEGIN
    IG-CELL $20 AND IF
      1 ARMS_AT C!
      ARMS_WHAT C@ 3 = IF
        0 ARMS-BACKDROP IG_COL @ IG_ROW @ IG-EDIT IF HERO-DIRTY 1 IG_DIRTY C! 1 IG_MDIRTY C! ELSE 1 IG_FAILED C! THEN THEN THEN
  WEB-NEXT UNTIL DROP 2DROP ;
: ARMS-AT ( n -- x ) ARMS-FACED HX + ;
: ARMS-SQUARE ( x y size -- ) DUP SIZE2 ! SIZE2 2 + ! BOX2 2 + ! BOX2 ! ;
: ARMS-DIGX IG_ATTACK 1+ C@ IF -16 ELSE 16 THEN HX + ;
CODE ARMS_LIFTS
  lda #$B5
  ldy #$F9
  jmp IG_FAR
END-CODE
: ARMS-DIG \ oMattockHit, at the end of its picture
  ARMS-DIGX HY
  OVER OVER IG-POINT 0= IF
    9 + OVER OVER IG-POINT 0= IF DROP DROP EXIT THEN THEN
  OVER ARMS_CELL IG_COL ! DUP ARMS_CELL IG_ROW !
  1 ARMS-SQUARE ARMS_LIFTS
  H_BLOCKCOUNT C@ 9 ARMS-BANK19 H_BLOCKCOUNT C@ = IF
    IG-CELL DUP 0= IF DROP EXIT THEN 10 ARMS-BANK19 THEN
  20 IG-ROLL 0= HHERO C@ 2 = 0= AND IF
    IG_HELD @ IG-MARK-DEAD
    IT_MATTOCKHEAD ARMS-DIGX HY 0 -512 IG-TRY-NEW DROP THEN ;
LIST: ARMS-SWING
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
: ARMS-DUCKS? ( -- f )
  H_STATE C@ 12 = H_WHIPPING C@ 0= AND H_VX @ IG-ABS 768 U< AND ;
: BOW-HELD? ARMS-TYPE IT_BOW = ;
LIST: BOW_FIRE \ scrFireBow.gml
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
H_VX CONSTANT SHOT_VX_L  H_VX 1 + CONSTANT SHOT_VX_H  H_FACE 1 + CONSTANT SHOT_LEFT
IG_TMP CONSTANT SHOT_N  IG_R CONSTANT SHOT_V_L  IG_R 1 + CONSTANT SHOT_V_H
IG_Y CONSTANT SHOT_FALL
FAST-WORDS shotspeed.fth
CODE ARMS_SHOT_BYTE
  .fast RANDOM-NUMBER random.fth rts
END-CODE
CODE ARMS_SHOT_ROLL
  sta $5205
  .fast ROLLED random.fth rts
END-CODE
CODE ARMS-SHOOT ( n -- ) \ Stage four velocity bytes per projectile on the hardware stack.
  lda 0,x
  sta MI_PLACE
  inx
  inx
  stx MI_FROM+1
  tsx
  stx MI_BY
roll:
  .fast NEXT-SHOT r3-items-shoot.fth lda SHOT_V_H
  pha
  lda SHOT_V_L
  pha
  lda SHOT_FALL+1
  pha
  lda SHOT_FALL
  pha
  dec MI_PLACE
  bne roll
  .fast SHOT-ORIGIN r3-items-shoot.fth ldx MI_FROM+1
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
END-CODE
DECIMAL
LIST: ARMS-GUN ( type -- ) \ scrUseItem.gml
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
CODE ARMS-CAST-WAVE \ AWAVES in area-king.fth
  lda #$B0
  ldy #$F9
  jmp IG_FAR
END-CODE
LIST: ARMS-WAVE \ 20 steps apart
  IG_COOL C@ IF EXIT THEN
  $14 IG_COOL C!  $30 $7DFC C!   \ sndPsychic
  ARMS-CAST-WAVE ;
LIST: ARMS_USE \ B is pressed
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
  DUP IG-X@ 1- SWAP IG-VX@ IG_PIXELS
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
next: jsr ARMS_SEARCH_BOX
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
LIST: ARMS-WEBBALL ( slot -- ) \ oWebBall.gml: a web, a thing or a creature stops it
  255 ARMS_AT 3 + C!
  DUP IG-X@ 4 - OVER IG-Y@ 4 - 8 ARMS-SQUARE
  ARMS-CAUGHT 0= IF 2 ARMS-SCAN ARMS-NEXT -1 = IF 2 ARMS-WEBS ARMS_AT C@ 0= IF DROP EXIT THEN THEN THEN
  ARMS-STOP ;
LIST: ARMS-FLIGHT ( slot -- ) DUP OTYPE + C@ 230 = IF ARMS-BULLET ELSE ARMS-WEBBALL THEN ;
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
OTYPE CONSTANT ARMS_TYPES
IG_TMP 1 + CONSTANT SHOT_HAS_JAR
CODE ARMS_JARS
  stx IG_BEST
  .fast JARS-IN-ORDER r3-items-flight.fth ldx IG_BEST
  rts
END-CODE
CODE ARMS_PASSES \ Carry clear if the bullet reaches brittle loot before a brick.
  .fast FIND-SHOT-JAR r3-items-flight.fth lda SHOT_HAS_JAR
  beq miss
  lda #$9A
  ldy #$E1
  jsr IG_FAR
  ldx IG_BEST
  rts
miss: sec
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
CODE ARMS_STEP
  .fast CHECK-ACTIVE-ARMS r3-items-flight.fth lda ARMS_AT+1
  beq done
  jmp $DFF4
done: rts
END-CODE
DECIMAL
