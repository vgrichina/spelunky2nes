\ Low-priority effects share the four rubble slots at the end of OAM.
HEX
51 CONSTANT FX_FLIES     \ 81, list of sYetiDieLL and sHawkDieLL, the next is ..DieLR: compiler/area-beasts.js checks it
70DF CONSTANT MSPIKES   \ of mobs.fth: not 0, he wears spike shoes; bit 7: MSTOMP has just put the slot of a creature there
FX_ORIGIN 1 + CONSTANT FX_LOWER
FX_ORIGIN 2 + CONSTANT FX_DOWN
7213 CONSTANT HIT_BY   \ what hits a creature: 0 whip, 1 machete, 2 mattock, 3 stomp, 4 thing, 5 bullet, 6 blast. MP3 of mobs.fth
7F79 CONSTANT FX_IN_LAVA \ HL_LAVA of hero-later.fth: 2, he has entered lava
05F9 CONSTANT FX_KIND   \ the kind that a word has to make
DECIMAL
FAST-WORDS particles.fth
CODE FX_STORE \ A = kind, Y = reserved slot, FX_ORIGIN = x,y
  sta EFF_T,y
  lda #0
  sta EFF_A,y
  lda FX_ORIGIN
  clc
  adc #8
  sta EFF_XL,y
  lda FX_ORIGIN+1
  adc #0
  sta EFF_XH,y
  lda FX_ORIGIN+2
  sta EFF_YL,y
  lda FX_ORIGIN+3
  sta EFF_YH,y
  rts
END-CODE

CODE FX_EMIT \ A = kind, FX_ORIGIN = x,y. X stays. Drop the effect if the four slots are occupied. Blood is never lost: bits 5-7 = drops less 1
  pha
  and #$1E
  cmp #16
  beq drops
  ldy #7
find: lda EFF_T,y
  beq free
  cmp #32
  bcs free
  dey
  cpy #3
  bne find
  pla
  rts
free: jmp red
drops: ldy #7          \ a free slot, else that of a cosmetic effect, else that of anything but blood
f: lda EFF_T,y
  beq red
  cmp #32
  bcs red
  dey
  cpy #3
  bne f
  ldy #7
c: lda EFF_T,y
  cmp #22
  bcs red
  dey
  cpy #3
  bne c
  ldy #7
o: lda EFF_T,y
  cmp #16
  bcc red
  cmp #18
  bcs red
  dey
  cpy #3
  bne o
  ldy #7               \ four of blood: the youngest carries these too, up to 16
  lda EFF_A+7
  cmp EFF_A+6
  bcc y1
  dey
  lda EFF_A+6
y1: cmp EFF_A+5
  bcc y2
  ldy #5
  lda EFF_A+5
y2: cmp EFF_A+4
  bcc y3
  ldy #4
y3: pla
  and #$E0
  lsr a
  adc #$10
  adc EFF_XH,y
  bcs seen
  sta EFF_XH,y
  jmp seen
red: pla
  pha
  and #$1F
  jsr FX_STORE
  pla
  and #$E0
  lsr a
  ora EFF_XH,y         \ bits 4-7 there: drops less 1
  sta EFF_XH,y
seen:
  lda EFF_ANY
  bne active
  lda #$80
  sta EFF_ANY
active: lda EFF_SEEN
  ora #$80
  sta EFF_SEEN
  rts
END-CODE

CODE FX_NEW \ A = cosmetic kind. A late frame can leave plenty of wait before the following vblank.
  tay
  lda GIVEN             \ LIGHT-PIECES clears this when the previous frame missed its deadline
  beq done
  lda SPARE
  cmp #5
  bcc done
  lda LATE
  cmp LASTLATE
  bne done
  cpy #24
  bcc common
  cpy #28
  bcs emit
  lda AREA_NUMBER       \ bubble, drip and bone frames live on the Jungle page, bones on the Temple's too
  cmp #1
  beq jungle
  cmp #2
  bne temple
  cpy #25
  beq emit
  rts
temple: cmp #3
  bne done
  cpy #26
  bcs emit
  rts
jungle:
  cpy #24
  beq bubbles
  bne emit
common: cpy #18
  bne emit
  lda GEN_FLAGS
  and #2               \ dead cemetery branches have no leaves
  bne done
emit: tya
  jmp FX_EMIT
bubbles: txa            \ leave at least two places for other effects
  pha
  ldx #2
  ldy #7
count: lda EFF_T,y
  cmp #24
  bne next
  dex
  beq capped
next: dey
  cpy #3
  bne count
  pla
  tax
  lda #24
  jmp FX_EMIT
capped: pla
  tax
done: rts
END-CODE

CODE FX_SHIFT_X \ A = signed offset of the next particle from FX_ORIGIN
  ldy #0
  cmp #0
  bpl add
  dey
add: clc
  adc FX_ORIGIN
  sta FX_ORIGIN
  tya
  adc FX_ORIGIN+1
  sta FX_ORIGIN+1
  rts
END-CODE
CODE FX_SINK \ A = how much lower
  clc
  adc FX_DOWN
  sta FX_DOWN
  bcc same
  inc FX_DOWN+1
same: rts
END-CODE
CODE FX_RAISE \ A = how much higher the next particle begins
  eor #$FF
  sec
  adc FX_DOWN
  sta FX_DOWN
  bcs same
  dec FX_DOWN+1
same: rts
END-CODE
FAST: FX_AT_HIM  H_X @ FX_ORIGIN !  H_Y @ FX_DOWN ! ;
CODE FX_ACTOR_POINT \ X = slot, A and Y = x and y offsets. X stays
  .fast POINT particles.fth rts
END-CODE
FAST: FX_AT_IT 0 0 AT ;
CODE FX_ICON \ FX_KIND: one of the four small pictures, if there is a free place. X stays. Bank 124 calls it too, through a door that takes A and Y
  ldy #3
find: lda EFF_T,y
  beq free
  dey
  bpl find
  rts
free: lda #1
  sta EFF_ANY
  lda FX_KIND
  jmp FX_STORE
END-CODE

FAST: FX_IMPACT \ X = a jar or skull that breaks, or a bullet that meets a solid: oJar.gml:15-24,234-239, oSkull.gml:14-28, oBullet.gml:103-106
  7 ROOM? IF                                                 \ more room than for a single ordinary particle
    EFF_SEEN C@ 2 OR EFF_SEEN C!
    EFF_ANY C@ 0= IF EFF_SEEN C@ 1 OR EFF_SEEN C! THEN       \ there is no other picture waiting: show this birth picture
    FX_AT_IT  $3C FX_EMIT                                      \ kind 28, variant 1: sSmokePuff
    -2 FX_SHIFT_X  2 FX_RAISE
    IT_JAR IT? IF  $5C FX_EMIT  $7C FX_EMIT  $9C FX_EMIT THEN \ variants 2-4: sRubbleSmall, left, right, middle
    T_SKULL IT? IF  $BC FX_EMIT  $DC FX_EMIT THEN             \ variants 5 and 6: skull pieces moving left and right
  THEN ;
CODE FX-JAR ( slot -- )
  stx GPX
  lda 0,x
  tax
  jsr FX_IMPACT
  ldx GPX
  inx
  inx
  rts
END-CODE

CODE FX_BLOOD \ break up the directions without using the game's random stream
  lda LTIME
  and #1
  ora #16
  jmp FX_EMIT
END-CODE

CODE FX_DROPS \ A = 1-8 drops at FX_ORIGIN: those of one side fly alike and are one picture. X stays
  cmp #1
  bne more
  jmp FX_BLOOD
more: pha
  lsr a
  jsr side
  ora #17
  jsr FX_EMIT
  pla
  clc
  adc #1
  lsr a
  jsr side
  ora #16
  jmp FX_EMIT
side: sec
  sbc #1
  .rep 5
  asl a
  .end
  rts
END-CODE

CODE FX_FLAMES \ by DOLLARTIME
  .byte 1 0 0 1 0 0 1 0 0 0
END-CODE
FAST: BURNS \ asked for in each step: every third one a flame at x + 0-15, y + 0-15, oUFOCrash.gml
  DOLLARTIME C@ FX_FLAMES OF IF
    LTIME C@ 8* LTIME C@ XOR  FX_DOWN C@ XOR  FX_KIND C!
    FX_KIND C@ 15 AND FX_SHIFT_X  FX_KIND C@ NIBBLE FX_SINK
    FX_KIND C@ 32 AND 31 OR FX_NEW
  THEN ;
FAST: BOMB-GOES \ a fire frog's; FX_AREA_ACTOR has gone to the middle of a creature
  -8 FX_SHIFT_X  3 FX_DROPS                                  \ oFireFrogBomb.gml 15
  AREA_NUMBER C@ 1 = IF 159 FX_NEW ELSE 21 FX_NEW THEN ;     \ effect 31, variant 4: flame and its trail; outside the jungle a spark
FAST: BY-KIND \ FX_KIND: some are not particles but what a creature asks for. The blood of the dead: FX_SPILL
  FX_KIND C@ 32 = IF 8 FX_SHIFT_X 26 FX_KIND C! THEN         \ those of the mega mouth, from around x+24, y+16
  FX_KIND C@ 26 = IF 26 FX_NEW 27 FX_NEW EXIT THEN           \ two bones
  FX_KIND C@ 33 = IF BOMB-GOES EXIT THEN
  FX_KIND C@ 34 U< IF FX_KIND C@ FX_NEW EXIT THEN
  FX_KIND C@ 34 = IF 28 FX_NEW EXIT THEN                     \ smoke at the place of a creature, not at its middle
  FX_KIND C@ 35 = IF 95 FX_NEW EXIT THEN                     \ where a ray ends
  FX_KIND C@ 37 = IF BURNS EXIT THEN
  -14 FX_SHIFT_X 127 FX_NEW ;                                \ 36: from 30 to the left of the boss's middle to it
FAST: FX_AREA ( kind in X ) IN-X FX_KIND C! BY-KIND ;        \ at the point that the scan of the ice cells found

CODE FX_REDDEN \ A = column, Y = row: spikes there show blood for the rest of the level. They stay the same kind. Carry set: they were spikes. X stays
  sta CELLX
  sty CELLY
  jsr CELL_PTR
  bcc no
  jsr LOOK_PTR
  ldy #0
  lda (PTR),y
  sec
  sbc L_SPIKES
  beq clean
  cmp #1               \ red before?
  beq red
  clc
  rts
clean: lda L_SPIKES    \ the carry is set
  adc #0               \ the next look, sSpikesBlood
  sta (PTR),y
  lda QCOUNT
  cmp #32              \ no room: the cell gets its new look when it next comes into view
  bcs red
  lda CELLX
  jsr QUEUE_RECORD
red: sec
no: rts
END-CODE
CODE FX_BLOODY \ X = a creature or the damsel, just deep and fast enough in spikes: oEnemy.gml 173, oDamsel.gml 147. X stays, carry set
  ldy #4
dry: lda OTYPE,x        \ `bloodless`
  cmp none,y
  beq out
  dey
  bpl dry
  lda PTR
  pha
  lda PTR+1
  pha
  ldy #0               \ the point that has met them: x+8, y+16
  lda OTYPE,x
  cmp #T_GIANT         \ x+16, y+16
  bne n
  iny
n: cmp #T_DAMSEL       \ x, y+6
  bne m
  ldy #2
m: tya
  pha
  lda down,y
  clc
  adc 2
  pha
  lda 3
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  sta CELLY
  pla
  tay
  lda right,y
  clc
  adc 0                \ MXL and MYL of mobs.fth
  pha
  lda 1
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  ldy CELLY
  jsr FX_REDDEN
  pla
  sta PTR+1
  pla
  sta PTR
out: sec
  rts
none: .byte T_SKELETON IT_VAMPIRE IT_TOMBLORD IT_SCARAB IT_DEADFISH
right: .byte 8 $10 0
down: .byte $10 $10 6
END-CODE
CODE FX_HERO_RED \ the hero dies on spikes, or falls into them dead: oPlayer1.gml 1961-1982. X stays
  lda H_VY+1
  bmi out
  ora H_VY
  beq out
  lda H_STUN
  bne deep
  lda H_FALL+1
  bne deep
  lda H_FALL
  cmp #5
  bcc out
deep: txa
  pha
  ldx #5               \ x-4 .. x+3, y-4 .. y+7: first those under his middle
point: lda down,x
  ldy #0
  cmp #$80
  bcc below
  dey
below: clc
  adc H_Y
  pha
  tya
  adc H_Y+1
  tay
  pla
  jsr PIXEL_CELL
  sta CELLY
  lda right,x
  ldy #0
  cmp #$80
  bcc plus
  dey
plus: clc
  adc H_X
  pha
  tya
  adc H_X+1
  tay
  pla
  jsr PIXEL_CELL
  ldy CELLY
  jsr FX_REDDEN
  bcs done
  dex
  bpl point
done: pla
  tax
out: rts
right: .byte 3 $FC 0 3 $FC 0
down: .byte $FC $FC $FC 7 7 7
END-CODE
FAST: FX_AREA_ACTOR \ X = slot; FX_ORIGIN and FX_LOWER hold a kind and how far down, on entry
  FX_ORIGIN C@ 128 AND IF FX_AT_IT 191 FX_NEW EXIT THEN        \ a trail
  FX_ORIGIN C@ 16 = IF $FC $9F DOOR EXIT THEN               \ FX_BLOODY: AWIDER of area-base.fth has met spikes
  FX_ORIGIN C@ FX_KIND C!  FX_LOWER C@ FX_ORIGIN C!
  0 FX_ORIGIN C@ AT
  FX_KIND C@ 34 U< IF  8 FX_SHIFT_X                          \ in its middle; the others at its place
    AREA_NUMBER C@ 3 U< 0= IF 8 FX_SHIFT_X THEN THEN         \ the tomb lord is twice as wide
  BY-KIND ;
FAST: FX_ROPE_FIRE FX_AT_IT 223 FX_NEW ;                       \ X = rope, at its newly exposed end

CODE FX_JET \ called only after a frame of thrust spent fuel
  lda #$FB
  sta $5115
  jsr $AFF1             \ JET_ORIGIN, bank 123 is already mapped at C000
  lda #$81
  sta $5115
  bcc quiet
  lda #22
  jmp FX_EMIT
quiet: rts
END-CODE

CODE FX_BLEED \ A drops from Y right of and below the place of X. X stays
  pha
  tya
  jsr FX_ACTOR_POINT
  pla
  jmp FX_DROPS
END-CODE

CODE FX_CAVE_BLOW \ bank 23 MBLOW has already checked the ice immunity. Carry set for an accepted hit.
  lda OXF,x
  cmp #98
  bcc stun
  lda $7213             \ MP3: a machete, bullet or blast can hit a stunned caveman
  cmp #1
  beq stun
  cmp #5
  beq stun
  cmp #6
  bne miss
stun: lda #98
  sta OXF,x
  sta $702E             \ MFLY
  ldy #200
  lda $7213
  cmp #4
  bcs other
  lda OSTATUS,x
  and #$BF
  sta OSTATUS,x
  bcc time
other: cmp #5
  bne time
  ldy #20
time: tya
  sta OTIMERL,x
  sec
  rts
miss: clc
  rts
END-CODE
CODE FX_COUNT_BEAST \ X = dead creature, GTMP = its kill column. C000 caller: game-beasts.fth.
  ldy GTMP
  inc ITEM_EPOCH
  lda OSTATUS,x
  and #$40
  bne no
  lda OFRAME,x
  cmp #$FF             \ the terrain's kill; the mega mouth can also use that frame while turning
  bne counts
  cpy #COUNT_MEGAMOUTHS
  bne no
counts:
  clc
  lda XCOUNTS,y
  adc #1
  bcs no
  sta XCOUNTS,y
no: rts
END-CODE
FAST: FX_SPILL \ GTMP = the list of pictures that the creature had which has just left slot X, or $80 + drops, + $40 from the middle of a wide one. X stays
  MODE C@ 1 AND IF EXIT THEN                                 \ on the way out nobody dies
  GTMP C@ 128 AND IF
    GTMP C@ 64 AND IF GTMP C@ 15 AND 16 FX_BLEED ELSE GTMP C@ 15 AND 8 FX_BLEED THEN EXIT THEN
  OFL C@ 16 AND IF EXIT THEN                                 \ GONE of game-gone.fth: a thing's price
  GTMP C@ 18 7 MANY? IF MSPIKES C@ 128 AND IF 1 MSPIKES C! THEN EXIT THEN   \ a skeleton has none under his spikes either
  GTMP C@ 32 =  GTMP C@ 56 = OR IF EXIT THEN                 \ taken away, or she leaves by the door: no death
  GTMP C@ 45 15 MANY? IF 3 0 FX_BLEED EXIT THEN              \ oDamsel 111. Her place is her middle
  GTMP C@ 62 U< IF 3 8 FX_BLEED EXIT THEN                    \ objects/oSnake.gml, oBat, oSpider, oCaveman 58, oShopkeeper 84
  GTMP C@ 62 = IF KILLED? IF 1 0 FX_BLEED THEN EXIT THEN
  GTMP C@ 64 6 MANY? IF 4 16 FX_BLEED THEN ;                 \ oGiantSpider 93

FAST: FX_LANDS \ GTMP = the new list of slot X, CPIC the old one: blood where a stunned man first comes down, oCaveman.gml 190, oShopkeeper 517, oYeti 199, oHawkman 201. Both stay
  MODE C@ 1 AND IF EXIT THEN
  GTMP C@ 12 4 MANY?  GTMP C@ 25 4 MANY? OR IF               \ killed at one blow he comes down as a body
    CPIC C@ 9 3 MANY?  CPIC C@ 16 2 MANY? OR IF 1 8 FX_BLEED THEN EXIT THEN
  GTMP C@ 37 4 MANY?  GTMP C@ 43 = OR IF  CPIC C@ 41 2 MANY? IF 3 8 FX_BLEED THEN EXIT THEN
  CPIC C@ FX_FLIES 2 MANY?  GTMP C@ 75 6 MANY? GTMP C@ FX_FLIES 2 + = OR  AND IF   \ after that he is held
    IT_YETI IT? IT_HAWKMAN IT? OR IF 1 8 FX_BLEED THEN THEN ;
FAST: FX_STOMPED \ he has landed with spike shoes on the creature in slot MSPIKES - $80, see MSTOMP: a drop under his feet. X stays
  KEEP-X  MSPIKES C@ 63 AND LOOK-AT  1 MSPIKES C!
  T_SKELETON IT?  IT_VAMPIRE IT? OR  IT_MONKEY IT? OR  IT_TOMBLORD IT? OR 0= IF  FX_AT_HIM  8 FX_SINK  FX_BLOOD THEN
  SAME-X ;
FAST: FX_DRINK
  KAPALA_BLOOD C@ 1+ KAPALA_BLOOD C!
  KAPALA_BLOOD C@ 9 U< 0= IF
    H_HP @ 99 U< IF 1 H_HP +! THEN  FX_HIT_HP C@ 1+ FX_HIT_HP C!   \ same limit as a kiss in the shops
    FX_AT_HIM  8 FX_RAISE  4 FX_KIND C! FX_ICON
    0 KAPALA_BLOOD C!
  THEN
  KAPALA_BLOOD C@ CUP! ;

CODE FX_CATCHES \ every drop of blood that has flown for five steps and touches him: he drinks it. X stays
  txa
  pha
  ldx #7
scan: lda EFF_T,x
  and #$FE
  cmp #16
  bne next
  lda EFF_A,x
  cmp #5               \ the drop must have been in the air for five steps
  bcc next
  lsr a
  tay
  lda EFF_T,x          \ EFF_X stores x+8. Add the signed drift and test a 16-pixel interval.
  lsr a
  bcs right
  sty FX_ORIGIN
  lda EFF_XL,x
  sec
  sbc FX_ORIGIN
  sta FX_ORIGIN
  lda EFF_XH,x
  sbc #0
  jmp dx
right: tya
  clc
  adc EFF_XL,x
  sta FX_ORIGIN
  lda EFF_XH,x
  adc #0
dx: and #$0F           \ above it the drops less 1
  tay
  lda FX_ORIGIN
  sec
  sbc H_X
  sta FX_ORIGIN+1
  tya
  sbc H_X+1
  bne next
  lda FX_ORIGIN+1
  cmp #16
  bcs next
  lda EFF_A,x
  lsr a
  tay
  lda rise,y
  clc
  adc EFF_YL,x
  sta FX_ORIGIN+2
  lda EFF_YH,x
  adc #0
  sta FX_ORIGIN+3
  lda FX_ORIGIN+2
  sec
  sbc H_Y
  sta FX_ORIGIN
  lda FX_ORIGIN+3
  sbc H_Y+1
  bne next
  lda FX_ORIGIN
  cmp #16
  bcs next
  lda EFF_XH,x
  lsr a
  lsr a
  lsr a
  lsr a
  pha
  jsr sparkle
drink: jsr FX_DRINK
  pla
  sec
  sbc #1
  bcc next
  pha
  bcs drink
next: dex
  cpx #4
  bcs scan
  pla
  tax
  rts
sparkle:
  \ Replace the drop in place with the pickup spark, at its drawn coordinates.
  lda FX_ORIGIN+1
  clc
  adc H_X
  sta EFF_XL,x
  lda H_X+1
  adc #0
  sta EFF_XH,x
  lda FX_ORIGIN+2
  sec
  sbc #8
  sta EFF_YL,x
  lda FX_ORIGIN+3
  sbc #0
  sta EFF_YH,x
  lda #0
  sta EFF_A,x
  lda #23
  sta EFF_T,x
  rts
rise: .byte 8 5 3 3 5 8 8 8   \ 8 minus the height of the drawn drop, see EFFECTS_FROM
END-CODE
FAST: FX_KAPALA \ oBlood.gml (alarm 2), oPlayer1.gml (collision with blood)
  MSPIKES C@ 128 AND IF FX_STOMPED THEN
  H_DEAD C@ IF $FC $9C DOOR THEN                            \ FX_HERO_RED
  H_GEAR_HI C@ HG_KAPALA AND 0= IF EXIT THEN
  EFF_ANY C@ 0<>  MODE C@ H_DEAD C@ OR 0= AND  H_HP @ 0< 0= AND  H_HP @ 0<> AND IF
    0 FX_HIT_HP C!  FX_CATCHES                               \ the hit hook uses this only during its own call
    FX_HIT_HP C@ IF 22 CUE THEN                              \ kiss cue, compiler/sound-catalog.js
  THEN ;

\ The extra last-priority kinds live in bank 124. They keep the four existing
\ slots, and can always be replaced by the existing blood allocator.
CODE FX_SCENE_PART \ A = kind 32-35. Add a fixed spread to FX_ORIGIN.
  pha
  ldy #4                \ older effects take slots from the other end
find: lda EFF_T,y
  beq free
  iny
  cpy #8
  bne find
  pla
  rts
free: pla
  sta EFF_T,y
  cmp #34
  beq burn
  lda #0
  beq age
burn: lda #$FF         \ the source first offers a burn on the step after contact
age: sta EFF_A,y
  lda FX_ORIGIN
  clc
  adc spread-4,y        \ includes the eight-pixel storage offset
  sta EFF_XL,y
  lda FX_ORIGIN+1
  adc #0
  sta EFF_XH,y
  lda FX_ORIGIN+2
  sta EFF_YL,y
  lda FX_ORIGIN+3
  sta EFF_YH,y
  lda EFF_ANY
  bne queued
  lda #$80
  sta EFF_ANY
  lda EFF_A,y
  bmi done
  lda EFF_SEEN
  ora #1
  sta EFF_SEEN
queued: lda EFF_A,y
  bmi done
  lda EFF_SEEN
  ora #$82
  sta EFF_SEEN
done: rts
spread: .byte 14 3 12 8
END-CODE

FAST: FX_SCENE_SEND ( kind in A ) \ X stays. Ask only when the last step had time to spare.
  TOLD  7 ROOM? IF FX_KIND C@ FX_SCENE_PART THEN ;
FAST: FX_SCENE \ X = leaf or drip at a Jungle cell. Water destruction creates three drips.
  AREA_NUMBER C@ 1 = IF
    IN-X 33 = IF  33 FX_SCENE_SEND 33 FX_SCENE_SEND 33 FX_SCENE_SEND
    ELSE GEN_FLAGS C@ 2 AND 0= IF IN-X FX_SCENE_SEND IN-X FX_SCENE_SEND THEN THEN   \ dead foliage has no loose leaves
  THEN ;

FAST: FX_CELL_MIDDLE IG_COL C@ FX_ORIGIN CENTRE!  IG_ROW C@ FX_DOWN CENTRE! ;
CODE FX_CELL \ A = kind, IG_COL and IG_ROW of a cell destroyed by a blast. X stays.
  sta FX_KIND
  txa
  pha
  ldx FX_KIND
  jsr FX_CELL_MIDDLE
  jsr FX_SCENE
  pla
  tax
  rts
END-CODE

CODE FX_SCENE_POINT \ A = x offset from the actor, at its current y.
  ldy #0
  .fast POINT particles.fth rts
END-CODE
FAST: LEAF 32 FX_SCENE_SEND ;
FAST: FX_MANTRAP \ oManTrap.gml 261 and 283: a single leaf from a whip-family hit.
  HIT_BY C@ 3 U< IF 8 FX_SCENE_POINT LEAF THEN ;
FAST: FX_MANTRAP_END 8 FX_SCENE_POINT LEAF LEAF LEAF ;      \ oManTrap.gml 65, 72 and 153: removal, including releasing a keeper.
FAST: FX_HERO_BURN \ Lethal contact can also change the camera and HUD in this step.
  OLDHP C@ 0<>  OLDHP C@ 128 U< AND  SPARE C@ 13 U< 0= AND IF 34 FX_SCENE_SEND THEN ;
FAST: FX_LAVA_ACTOR \ Existing sinking and detonation paths, oDamsel 122-141, oEnemy 118-135, oItem 225-237.
  IT_BOMB IT? IF 0 FX_SCENE_POINT 35 FX_SCENE_SEND 35 FX_SCENE_SEND EXIT THEN
  OTIMERH C@ 128 AND 0= IF                                   \ GB_LAVA_BODY marks the first contact
    T_DAMSEL IT? IF 0 FX_SCENE_POINT ELSE 8 FX_SCENE_POINT THEN  34 FX_SCENE_SEND
  THEN ;

FAST: BLEEDS OLDHP C@ H_HP C@ = 0=  OLDHP C@ H_HP C@ - 255 AND 99 U< AND IF FX_BLOOD THEN ;   \ not at the large damage of spikes and the ghost
FAST: FX_HERO \ after movement and hits. The fall-damage branch sets FX_DUST.
  FX_AT_HIM
  FX_IN_LAVA C@ 3 AND 2 = IF $FC $B4 DOOR THEN                 \ FX_HERO_BURN, only on the first lethal step
  FX_DUST C@ IF
    0 FX_DUST C!  6 FX_SINK  14 FX_EMIT 15 FX_EMIT
    H_DEAD C@ IF FX_AT_HIM BLEEDS THEN
  ELSE BLEEDS THEN
  AREA_NUMBER C@ 0<> ASWIM C@ 0<> AND FX_SWAM C@ 0= AND IF   \ into the water
    FX_AT_HIM  8 FX_RAISE  20 FX_EMIT
    40 CUE                                                   \ oPlayer1.gml:449-455, even with all particle slots full
  THEN ;

FAST: FX_FLARE \ called by TURN for a nearby or held flare, after pickups
  LTIME @ IF  OFACE C@ 1 AND 0= IF  21 FLYING? 0= IF  FX_AT_IT  3 FX_RAISE  21 FX_EMIT  THEN THEN THEN ;
CODE FX_WET \ carry set: the cell at FX_ORIGIN, FX_DOWN is water. X and PTR stay
  lda PTR
  pha
  lda PTR+1
  pha
  lda FX_DOWN+1
  sta PTR
  lda FX_DOWN
  .rep 4
  lsr PTR
  ror a
  .end
  tay
  lda FX_ORIGIN+1
  sta PTR
  lda FX_ORIGIN
  .rep 4
  lsr PTR
  ror a
  .end
  jsr CELL_PTR
  ldy #0
  bcc out
  lda (PTR),y
  tay
out: pla
  sta PTR+1
  pla
  sta PTR
  cpy #FX_WATER
  beq wet
  cpy #FX_WATERTOP
  beq wet
  clc
wet: rts               \ equal: the carry is set
END-CODE

CODE FX_SWIMMER \ A = type: X = the first one that is drawn and in the water. Carry clear: none
  sta FX_KIND
  ldy #0
loop: cpy SHOWN
  bcs none
  lda 0,y
  iny
  and #63
  tax
  lda OTYPE,x
  cmp FX_KIND
  bne loop
  lda OFL,x
  lsr a
  bcc loop
  rts
none: clc
  rts
END-CODE
FAST: BUBBLE 24 FX_NEW ;
FAST: FX_SWIM_FRAME \ once per eight steps, alternate the hero and visible swimmers
  LTIME C@ 8 AND 0= IF
    ASWIM C@ 0<> H_DEAD C@ 0= AND IF  FX_AT_HIM  4 FX_RAISE  BUBBLE THEN EXIT THEN
  KEEP-X
  LTIME C@ 16 AND IF  IT_JAWS FX_SWIMMER IF  8 16 AT FX_WET IF -8 FX_SHIFT_X BUBBLE THEN THEN
  ELSE IT_PIRANHA FX_SWIMMER IF  8 8 AT FX_WET IF FX_AT_IT BUBBLE THEN THEN THEN
  SAME-X ;

CODE FX_ICE_DRIP \ one visible cell every four steps. Walk across columns before advancing a row.
  lda GIVEN
  beq done
  lda SPARE
  cmp #9
  bcc done
  lda CAMX+1
  sta PTR
  lda CAMX
  .rep 4
  lsr PTR
  ror a
  .end
  sta FX_ORIGIN
  lda LTIME
  lsr a
  lsr a
  and #15
  clc
  adc FX_ORIGIN
  sta FX_ORIGIN
  lda BASEY+1
  sta PTR
  lda BASEY
  .rep 4
  lsr PTR
  ror a
  .end
  sta FX_ORIGIN+2
  lda LTIME+1
  and #3
  asl a
  asl a
  sta PTR
  lda LTIME
  .rep 6
  lsr a
  .end
  ora PTR
  cmp #14
  bcs done
  clc
  adc FX_ORIGIN+2
  sta FX_ORIGIN+2
  tay
  lda FX_ORIGIN
  jsr CELL_PTR
  bcc done
  ldy #0
  lda (PTR),y
  cmp #IK_ICEBOTTOM
  beq lip
  cmp #IK_THINICE
  beq thin
  cmp #IK_ICE
  bne done
  ldy FX_ORIGIN+2
  iny
  lda FX_ORIGIN
  jsr CELL_PTR
  bcc done
  ldy #0
  lda (PTR),y
  bne done
  lda #15
  bne place
lip: lda #4
  bne place
thin: lda #9
place: pha
  lda FX_ORIGIN+2
  jsr origin
  sty FX_ORIGIN+3
  sta FX_ORIGIN+2
  pla
  ora FX_ORIGIN+2
  sta FX_ORIGIN+2
  lda FX_ORIGIN
  jsr origin
  sty FX_ORIGIN+1
  sta FX_ORIGIN
  txa
  pha
  ldx #25
  jsr FX_AREA
  pla
  tax
  rts
origin: pha
  .rep 4
  lsr a
  .end
  tay
  pla
  .rep 4
  asl a
  .end
  rts
done: rts
END-CODE

FAST: FX_GIFT \ the first equipment gift, above the right half of the altar
  ALTARCOL C@ FX_ORIGIN CENTRE!  8 FX_SHIFT_X  FX_DOWN ALTAR-Y!  30 FX_NEW 29 FX_NEW ;

CODE FX_LAVA_KEEPER \ shallow lava caught a keeper outside STUNNED. Pay once before marking the sinking body.
  lda OTYPE,x
  cmp #T_SHOPKEEPER
  bne done
  lda #0
  sta OVXL,x
  sta OVXH,x
  lda #$97
  ldy #$AB
  jsr IG_FAR           \ MCOMES, MHERE, MKDIES in bank 23
  ldy #3
save: lda $1C,y        \ MRX of mobs.fth, after the drops and disarm
  sta MRANDOM,y
  dey
  bpl save
done: rts
END-CODE
FAST: FX_BOMB_WATER \ X = armed fire frog bomb. OANIM bit 7 latches its last water contact.
  AREA_NUMBER C@ 1 = IF
    FX_AT_IT  FX_WET IF
      OANIM C@ 128 AND 0= IF  OANIM C@ 128 OR OANIM C!  40 OLDNOISE C!  20 FX_NEW THEN
    ELSE OANIM C@ 127 AND OANIM C! THEN
  THEN ;

CODE FX_CREATURE_HIT \ standard item, whip, projectile and blast entry. X and the hit's carry stay.
  lda OTYPE,x
  cmp #T_BONES
  beq ordinary
  cmp #T_SKELETON
  beq ordinary
  cmp #T_GHOST
  beq ordinary
  cmp #IT_VAMPIRE
  beq blow
  cmp #IT_MANTRAP      \ oManTrap.gml 4_576: only a leaf
  beq plant
  cmp #IT_TOMBLORD     \ `bloodless` too
  beq blow
  lda $7213            \ nor does a blast shed blood, only the death after it: oExplosion.gml 4_358
  cmp #6
  beq blow
  lda OHP,x            \ a dead body bleeds as well when it loses more
  sta FX_HIT_HP
  jsr sounds
  jsr CREATURE_HIT_BODY
  php
  lda OTYPE,x
  beq origin
  lda OHP,x
  cmp FX_HIT_HP
  beq done
  tay
  bpl origin
  cpy #$F4              \ a dead body has only so much, `bloodLeft`
  bcc done
origin: lda OTYPE,x
  ldy #8
  cmp #T_DAMSEL
  bne n1
  ldy #0
n1: cmp #T_GIANT
  bne n2
  ldy #16
n2: tya
  jsr FX_ACTOR_POINT
  jsr FX_BLOOD
done: plp
  rts
plant: lda OHP,x
  sta FX_HIT_HP
  jsr sounds
  jsr CREATURE_HIT_BODY
  php
  lda OHP,x
  cmp FX_HIT_HP
  beq done
  lda #$FC
  ldy #$C6             \ FX_MANTRAP
  jsr IG_FAR
  jmp done
blow: jsr sounds
ordinary: jmp CREATURE_HIT_BODY
sounds: lda $7213      \ whip, machete, mattock: sndHit. Who throws a thing hears it in game-hits.fth
  cmp #4
  bcs quiet
  lda OLDNOISE
  bne quiet
  lda #8
  sta OLDNOISE
quiet: rts
END-CODE

FAST: FX_ITEMS_GET ( slot -- slot ) \ oItemsGet: the item's position before it is removed
  FROM-STACK  0 FX_SCENE_POINT  14 FX_DOWN -!  6 FX_KIND C!
  IT_BOMBBAG IT? IT_BOMBBOX IT? OR IF 7 FX_KIND C! THEN
  IT_ROPEPILE IT? IF 1 FX_DOWN -! 8 FX_KIND C! THEN
  $FB $D2 DOOR                                               \ FX_ICON in bank 123
  BACK ;
