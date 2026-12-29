\ Low-priority effects share the four rubble slots at the end of OAM.
HEX
51 CONSTANT FX_FLIES     \ 81, list of sYetiDieLL and sHawkDieLL, the next is ..DieLR: compiler/area-beasts.js checks it
70DF CONSTANT MSPIKES   \ of mobs.fth: not 0, he wears spike shoes; bit 7: MSTOMP has just put the slot of a creature there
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

CODE FX_BREAK \ Y = actor slot; A = jar 0, skull 1 or bullet 2. X stays.
  pha
  lda GIVEN
  beq quiet
  lda SPARE
  cmp #7               \ leave more room than for a single ordinary particle
  bcc quiet
  lda LATE
  cmp LASTLATE
  bne quiet
  lda EFF_SEEN
  ora #2
  sta EFF_SEEN
  lda EFF_ANY
  bne origin
  lda EFF_SEEN         \ there is no other picture waiting; show this birth picture
  ora #1
  sta EFF_SEEN
origin:
  lda OXL,y
  sta FX_ORIGIN
  lda OXH,y
  sta FX_ORIGIN+1
  lda OYL,y
  sta FX_ORIGIN+2
  lda OYH,y
  sta FX_ORIGIN+3
  lda #$3C             \ kind 28, variant 1: sSmokePuff
  jsr FX_EMIT
  pla
  cmp #2
  beq done
  pha
  lda #254
  jsr FX_SHIFT_X
  lda FX_ORIGIN+2
  sec
  sbc #2
  sta FX_ORIGIN+2
  bcs pieces
  dec FX_ORIGIN+3
pieces: pla
  bne bones
  lda #$5C             \ variants 2-4: sRubbleSmall, left, right, middle
  jsr FX_EMIT
  lda #$7C
  jsr FX_EMIT
  lda #$9C
  jmp FX_EMIT
bones: lda #$BC        \ variants 5 and 6: skull pieces moving left and right
  jsr FX_EMIT
  lda #$DC
  jmp FX_EMIT
quiet: pla
done: rts
END-CODE

CODE FX-JAR ( slot -- ) \ oJar.gml:15-24,234-239. Smoke, then three brown shards.
  ldy 0,x
  inx
  inx
  lda #0
  jmp FX_BREAK
END-CODE

CODE FX_IMPACT \ X = the skull being removed, or the bullet hitting a solid.
  txa
  tay
  lda OTYPE,x
  cmp #T_SKULL
  beq skull
  lda #2               \ oBullet.gml:103-106
  bne emit
skull: lda #1          \ oSkull.gml:14-28
emit: jmp FX_BREAK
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

CODE FX_AREA_KIND \ 26 two bones, 32 those of the mega mouth, 33 a fire frog's bomb goes off. The blood of the dead: FX_SPILL
  cmp #26
  beq bones
  cmp #32
  beq jaws
  cmp #33
  beq bomb
  bcs others
one: jmp FX_NEW
others: cmp #35
  bcc puff
  beq flash
  cmp #37
  beq burns
  lda #$F2             \ 36: from 30 to the left of the boss's middle to it
  jsr FX_SHIFT_X
  lda #127
  bne one
puff: lda #28          \ 34: smoke at the place of a creature, not at its middle
  bne one
flash: lda #95         \ 35: where a ray ends
  bne one
burns: ldy DOLLARTIME  \ 37, asked for in each step: every third one a flame at x + 0-15, y + 0-15, oUFOCrash.gml
  lda third,y
  beq quiet
  lda LTIME
  asl a
  asl a
  asl a
  eor LTIME
  eor FX_ORIGIN+2
  pha
  and #15
  jsr FX_SHIFT_X
  pla
  pha
  .rep 4
  lsr a
  .end
  clc
  adc FX_ORIGIN+2
  sta FX_ORIGIN+2
  bcc high
  inc FX_ORIGIN+3
high: pla
  and #$20
  ora #31
  bne one
quiet: rts
third: .byte 1 0 0 1 0 0 1 0 0 0
jaws: lda #8           \ scatter from the body, around x+24, y+16
  jsr FX_SHIFT_X
bones: lda #26
  jsr FX_NEW
  lda #27
  bne one
bomb: lda #$F8         \ FX_AREA_ACTOR has gone to the middle of a creature
  jsr FX_SHIFT_X
  lda #3               \ oFireFrogBomb.gml 15
  jsr FX_DROPS
  lda AREA_NUMBER
  cmp #1
  bne spark
  lda #159             \ effect 31, variant 4: flame and its trail
  bne one
spark: lda #21         \ the fire frog outside the jungle keeps its spark
  bne one
END-CODE

CODE FX_ACTOR_POINT \ X = actor slot, A and Y = x and y offsets
  clc
  adc OXL,x
  sta FX_ORIGIN
  lda OXH,x
  adc #0
  sta FX_ORIGIN+1
  tya
  clc
  adc OYL,x
  sta FX_ORIGIN+2
  lda OYH,x
  adc #0
  sta FX_ORIGIN+3
  rts
END-CODE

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
CODE FX_AREA_ACTOR \ X = actor slot, FX_ORIGIN holds kind and vertical offset on entry
  lda FX_ORIGIN
  bmi trail
  cmp #16              \ the flag of what is lethal: AWIDER of area-base.fth has met spikes
  bne effect
  lda #$FC             \ FX_BLOODY in bank 124
  ldy #$9F
  jmp IG_FAR
effect: pha
  ldy FX_ORIGIN+1
  cmp #34
  lda #0
  bcs small            \ at its place
  lda AREA_NUMBER      \ the tomb lord is twice as wide
  cmp #3
  lda #8
  bcc small
  asl a
small: jsr FX_ACTOR_POINT
  pla
  jmp FX_AREA_KIND
trail: lda #0
  tay
  jsr FX_ACTOR_POINT
  lda #$BF
  jmp FX_NEW
END-CODE

CODE FX_ROPE_FIRE \ X = rope slot, at its newly exposed end
  lda #0
  tay
  jsr FX_ACTOR_POINT
  lda #$DF
  jmp FX_NEW
END-CODE

CODE FX_AREA \ X = kind at the point supplied by the ice cell scan.
  txa
  jmp FX_AREA_KIND
END-CODE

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

CODE FX_MIDDLE \ X = slot, A = how far its middle is right of and below its place: FX_ORIGIN. A, X stay
  pha
  clc
  adc OXL,x
  sta FX_ORIGIN
  lda OXH,x
  adc #0
  sta FX_ORIGIN+1
  pla
  pha
  clc
  adc OYL,x
  sta FX_ORIGIN+2
  lda OYH,x
  adc #0
  sta FX_ORIGIN+3
  pla
  rts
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
CODE FX_SPILL \ GTMP = the list of pictures that the creature had which has just left slot X, or $80 + drops, + $40 from the middle of a wide one. X stays
  lda MODE             \ on the way out nobody dies
  lsr a
  bcs no
  lda GTMP
  bmi told
  tay
  lda OFL,x            \ GONE of game-gone.fth: a thing's price
  and #16
  bne no
  lda #3               \ objects/oSnake.gml, oBat, oSpider, oCaveman 58, oShopkeeper 84, oDamsel 111: 3; oGiantSpider 93: 4
  cpy #18
  bcc small
  cpy #25
  bcc bones
  cpy #32              \ taken away: no death
  beq no
  cpy #56              \ she leaves by the door
  beq no
  cpy #45              \ her place is her middle
  bcc small
  cpy #60
  bcc lady
  cpy #62
  bcc small
  beq bullet
  cpy #64
  bcc no
  cpy #70
  bcs no
  lda #4
  ldy #16
  bne put
bones: lda MSPIKES     \ a skeleton has none under his spikes either
  bpl no
  lda #1
  sta MSPIKES
no: rts
bullet: lda OSTATUS,x  \ whom it hit, and what that one had left: MBULLET of mobs-shop.fth
  beq no
  cmp #T_BONES
  beq no
  cmp #T_SKELETON
  beq no
  lda OHP,x
  bpl one
  cmp #$F4
  bcc no
one: lda #1
lady: ldy #0
  beq put
small: ldy #8
put: pha
  tya
drip: jsr FX_MIDDLE
  pla
  jmp FX_DROPS
told: and #$0F
  pha
  bit GTMP
  bvs wide
  lda #8
  bne drip
wide: lda #16
  bne drip
END-CODE

CODE FX_LANDS \ GTMP = the new list of slot X, CPIC the old one: blood where a stunned man first comes down, oCaveman.gml 190, oShopkeeper 517, oYeti 199, oHawkman 201. Both stay
  lda GTMP
  pha
  tay
  lda CPIC,x
  cpy #12
  bcc no
  cpy #16
  bcc man
  cpy #25              \ killed at one blow he comes down as a body
  bcc no
  cpy #29
  bcc man
  cpy #37
  bcc no
  cpy #41
  bcc keeper
  cpy #43
  beq keeper
  cpy #75
  bcc no
  cmp #FX_FLIES
  beq flew
  cmp #FX_FLIES+1
  bne no
flew: cpy #FX_FLIES
  beq no
  cpy #FX_FLIES+1
  beq no
  cpy #FX_FLIES+3      \ held
  bcs no
  lda OTYPE,x
  cmp #IT_YETI
  beq one
  cmp #IT_HAWKMAN
  beq one
no: pla
  sta GTMP
  rts
keeper: cmp #41
  beq three
  cmp #42
  bne no
three: lda #$83
  bne drip
man: cmp #9
  bcc no
  cmp #12
  bcc one
  cmp #16
  beq one
  cmp #17
  bne no
one: lda #$81
drip: sta GTMP
  jsr FX_SPILL
  jmp no
END-CODE

CODE FX_STOMPED \ he has landed with spike shoes on the creature in slot MSPIKES - $80, see MSTOMP: a drop under his feet. X stays
  txa
  pha
  lda MSPIKES
  and #$3F
  tax
  lda #1
  sta MSPIKES
  lda OTYPE,x
  cmp #T_SKELETON
  beq none
  cmp #IT_VAMPIRE
  beq none
  cmp #IT_MONKEY
  beq none
  cmp #IT_TOMBLORD
  beq none
  lda H_X
  sta FX_ORIGIN
  lda H_X+1
  sta FX_ORIGIN+1
  lda H_Y
  clc
  adc #8
  sta FX_ORIGIN+2
  lda H_Y+1
  adc #0
  sta FX_ORIGIN+3
  jsr FX_BLOOD
none: pla
  tax
  rts
END-CODE

CODE FX_DRINK
  inc KAPALA_BLOOD
  lda KAPALA_BLOOD
  cmp #9
  bcc fill
  lda H_HP+1
  bne heart
  lda H_HP
  cmp #99               \ same limit as a kiss in the shops
  bcs heart
  inc H_HP
heart: inc FX_HIT_HP
  ldy #3
find: lda EFF_T,y
  beq show
  dey
  bpl find
  bmi empty
show: lda H_X
  sta FX_ORIGIN
  lda H_X+1
  sta FX_ORIGIN+1
  lda H_Y
  sec
  sbc #8
  sta FX_ORIGIN+2
  lda H_Y+1
  sbc #0
  sta FX_ORIGIN+3
  lda #4
  jsr FX_STORE
  lda #1
  sta EFF_ANY
empty: lda #0
  sta KAPALA_BLOOD
  beq icon
fill: adc #1
  lsr a
  asl a
  asl a
  asl a
  asl a
icon: eor HUD_RELICS
  and #$70
  eor HUD_RELICS
  sta HUD_RELICS
  rts
END-CODE

CODE FX_KAPALA \ oBlood.gml (alarm 2), oPlayer1.gml (collision with blood)
  bit MSPIKES
  bpl calm
  jsr FX_STOMPED
calm: lda H_DEAD
  beq lives
  lda #$FC             \ FX_HERO_RED in bank 124
  ldy #$9C
  jsr IG_FAR
lives:
  lda H_GEAR_HI
  and #HG_KAPALA
  beq done
  lda EFF_ANY
  beq done
  lda MODE
  ora H_DEAD
  bne done
  lda H_HP+1
  bmi done
  ora H_HP
  bne start
done: rts
start: lda #0
  sta FX_HIT_HP          \ the hit hook uses this only during its own call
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
  lda FX_HIT_HP
  beq quiet
  dex
  dex
  lda #22              \ kiss cue, compiler/sound-catalog.js
  sta 0,x
  lda #0
  sta 1,x
  jmp EFFECT
quiet: rts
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

CODE FX_SCENE_SEND \ A = kind, X stays. Ask only when the last step had time to spare.
  tay
  lda GIVEN
  beq no
  lda SPARE
  cmp #7
  bcc no
  lda LATE
  cmp LASTLATE
  bne no
  tya
  jmp FX_SCENE_PART
no: rts
END-CODE

CODE FX_SCENE \ X = leaf or drip at a Jungle cell. Water destruction creates three drips.
  lda AREA_NUMBER
  cmp #1
  bne no
  cpx #33
  beq drip
  lda GEN_FLAGS        \ dead foliage has no loose leaves
  and #2
  bne no
  beq pair
drip: txa
  jsr FX_SCENE_SEND
pair: txa
  jsr FX_SCENE_SEND
  txa
  jmp FX_SCENE_SEND
no: rts
END-CODE

CODE FX_CELL_CENTRE \ A = a tile coordinate; A, Y = pixel centre
  pha
  .rep 4
  lsr a
  .end
  tay
  pla
  .rep 4
  asl a
  .end
  ora #8
  rts
END-CODE
CODE FX_CELL \ A = kind, IG_COL and IG_ROW of a cell destroyed by a blast. X stays.
  pha
  lda IG_COL
  jsr FX_CELL_CENTRE
  sta FX_ORIGIN
  sty FX_ORIGIN+1
  lda IG_ROW
  jsr FX_CELL_CENTRE
  sta FX_ORIGIN+2
  sty FX_ORIGIN+3
  txa
  tay
  pla
  tax
  tya
  pha
  jsr FX_SCENE
  pla
  tax
  rts
END-CODE

CODE FX_SCENE_POINT \ A = x offset from the actor, at its current y.
  clc
  adc OXL,x
  sta FX_ORIGIN
  lda OXH,x
  adc #0
  sta FX_ORIGIN+1
  lda OYL,x
  sta FX_ORIGIN+2
  lda OYH,x
  sta FX_ORIGIN+3
  rts
END-CODE
CODE FX_MANTRAP_LEAF \ A leaf at the centre of the mantrap. X stays.
  lda #8
  jsr FX_SCENE_POINT
  lda #32
  jmp FX_SCENE_SEND
END-CODE
CODE FX_MANTRAP \ oManTrap.gml 261 and 283: a single leaf from a whip-family hit.
  lda $7213
  cmp #3
  bcc FX_MANTRAP_LEAF
  rts
END-CODE
CODE FX_MANTRAP_END \ oManTrap.gml 65, 72 and 153: removal, including releasing a keeper.
  jsr FX_MANTRAP_LEAF
  lda #32
  jsr FX_SCENE_SEND
  lda #32
  jmp FX_SCENE_SEND
END-CODE
CODE FX_HERO_BURN \ Lethal contact can also change the camera and HUD in this step.
  lda OLDHP
  beq done
  bmi done
  lda SPARE
  cmp #13
  bcc done
  lda #34
  jmp FX_SCENE_SEND
done: rts
END-CODE
CODE FX_LAVA_ACTOR \ Existing sinking and detonation paths, oDamsel 122-141, oEnemy 118-135, oItem 225-237.
  lda OTYPE,x
  cmp #IT_BOMB
  beq bomb
  lda OTIMERH,x         \ GB_LAVA_BODY marks the first contact
  bmi done
  lda #8
  ldy OTYPE,x
  cpy #T_DAMSEL
  bne point
  lda #0
point: jsr FX_SCENE_POINT
  lda #34
  jmp FX_SCENE_SEND
bomb: lda #0
  jsr FX_SCENE_POINT
  lda #35
  jsr FX_SCENE_SEND
  lda #35
  jmp FX_SCENE_SEND
done: rts
END-CODE

CODE FX_HERO \ after movement and hits. The fall-damage branch sets FX_DUST.
  ldy #3
origin: lda H_X,y
  sta FX_ORIGIN,y
  dey
  bpl origin
  lda $7F79            \ HL_LAVA, only lava contact and only on the first lethal step
  and #3
  cmp #2
  bne fall
  lda #$FC
  ldy #$B4             \ FX_HERO_BURN uses the existing cold-bank doorway
  jsr IG_FAR
fall:
  lda FX_DUST
  beq hurt
  lda #0
  sta FX_DUST
  lda FX_ORIGIN+2
  clc
  adc #6
  sta FX_ORIGIN+2
  bcc dust
  inc FX_ORIGIN+3
dust: lda #14
  jsr FX_EMIT
  lda #15
  jsr FX_EMIT
  lda H_DEAD
  beq water
  lda H_Y
  sta FX_ORIGIN+2
  lda H_Y+1
  sta FX_ORIGIN+3
hurt: lda OLDHP
  sec
  sbc H_HP
  beq water
  cmp #99                \ skip the large damage sentinel used by spikes and the ghost
  bcs water
  jsr FX_BLOOD
water: lda AREA_NUMBER
  beq no
  lda ASWIM
  beq no
  lda FX_SWAM
  bne no
  lda H_Y
  sec
  sbc #8
  sta FX_ORIGIN+2
  lda H_Y+1
  sbc #0
  sta FX_ORIGIN+3
  lda #20
  jsr FX_EMIT
  dex
  dex
  lda #40              \ oPlayer1.gml:449-455, even with all particle slots full
  sta 0,x
  lda #0
  sta 1,x
  jmp EFFECT
no: rts
END-CODE

CODE FX_FLARE \ called by TURN for a nearby or held flare, after pickups
  lda LTIME
  ora LTIME+1
  beq out
  lda OFACE,x
  lsr a
  bcs out
  ldy #7
find: lda EFF_T,y
  cmp #21
  beq out
  dey
  cpy #3
  bne find
  lda OXL,x
  sta FX_ORIGIN
  lda OXH,x
  sta FX_ORIGIN+1
  lda OYL,x
  sec
  sbc #3
  sta FX_ORIGIN+2
  lda OYH,x
  sbc #0
  sta FX_ORIGIN+3
  lda #21
  jmp FX_EMIT
out: rts
END-CODE

CODE FX_WATER_AT \ FX_ORIGIN = point, returns Z set for water. X stays.
  lda FX_ORIGIN+1
  sta PTR
  lda FX_ORIGIN
  .rep 4
  lsr PTR
  ror a
  .end
  pha
  lda FX_ORIGIN+3
  sta PTR
  lda FX_ORIGIN+2
  .rep 4
  lsr PTR
  ror a
  .end
  tay
  pla
  jsr CELL_PTR
  bcc no
  ldy #0
  lda (PTR),y
  cmp #FX_WATER
  beq done
  cmp #FX_WATERTOP
done: rts
no: lda #1
  rts
END-CODE

CODE FX_SWIM_FRAME \ once per eight steps, alternate the hero and visible swimmers
  lda LTIME
  and #8
  bne fish
  lda ASWIM
  beq done
  lda H_DEAD
  bne done
  lda H_X
  sta FX_ORIGIN
  lda H_X+1
  sta FX_ORIGIN+1
  lda H_Y
  sec
  sbc #4
  sta FX_ORIGIN+2
  lda H_Y+1
  sbc #0
  sta FX_ORIGIN+3
  lda #24
  jmp FX_NEW
fish: txa
  pha
  lda LTIME
  and #16
  bne boss
  lda #IT_PIRANHA
  bne find
boss: lda #IT_JAWS
find: sta FX_ORIGIN
  ldy #0
loop: cpy SHOWN
  bcs back
  lda 0,y
  iny
  and #63
  tax
  lda OTYPE,x
  cmp FX_ORIGIN
  bne loop
  lda OFL,x
  lsr a
  bcc loop
  lda OTYPE,x
  cmp #IT_JAWS
  beq mouth
  lda #8
  tay
  jsr FX_ACTOR_POINT
  jsr FX_WATER_AT
  bne back
  lda #0
  tay
  jsr FX_ACTOR_POINT
  jmp make
mouth: lda #8
  ldy #16
  jsr FX_ACTOR_POINT
  jsr FX_WATER_AT
  bne back
  lda #0
  ldy #16
  jsr FX_ACTOR_POINT
make: lda #24
  jsr FX_NEW
back: pla
  tax
done: rts
END-CODE

CODE FX_CENTRE \ A = cell coordinate, returns A/Y = low/high of its centre
  pha
  .rep 4
  lsr a
  .end
  tay
  pla
  .rep 4
  asl a
  .end
  ora #8
  rts
END-CODE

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

CODE FX_GIFT \ the first equipment gift, above the right half of the altar
  lda ALTARCOL
  clc
  adc #1
  jsr FX_CENTRE
  sec
  sbc #8
  sta FX_ORIGIN
  tya
  sbc #0
  sta FX_ORIGIN+1
  lda IG_Y
  sta FX_ORIGIN+2
  lda IG_Y+1
  sta FX_ORIGIN+3
  lda #30
  jsr FX_NEW
  lda #29
  jmp FX_NEW
END-CODE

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
CODE FX_BOMB_WATER \ X = armed fire frog bomb. OANIM bit 7 latches its last water contact.
  lda AREA_NUMBER
  cmp #1
  bne quiet
  lda PTR
  pha
  lda PTR+1
  pha
  lda OXH,x
  sta FX_ORIGIN
  lda OXL,x
  .rep 4
  lsr FX_ORIGIN
  ror a
  .end
  pha
  lda OYH,x
  sta FX_ORIGIN
  lda OYL,x
  .rep 4
  lsr FX_ORIGIN
  ror a
  .end
  tay
  pla
  jsr CELL_PTR
  ldy #0
  bcc kind
  lda (PTR),y
  tay
kind: pla
  sta PTR+1
  pla
  sta PTR
  cpy #FX_WATER
  beq wet
  cpy #FX_WATERTOP
  beq wet
  lda OANIM,x
  and #$7F
  sta OANIM,x
quiet: rts
wet: lda OANIM,x
  bmi quiet
  ora #$80
  sta OANIM,x
  lda #40
  sta OLDNOISE
  lda OXL,x
  sta FX_ORIGIN
  lda OXH,x
  sta FX_ORIGIN+1
  lda OYL,x
  sta FX_ORIGIN+2
  lda OYH,x
  sta FX_ORIGIN+3
  lda #20
  jmp FX_NEW
END-CODE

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
  jsr FX_MIDDLE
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
DECIMAL

CODE FX_ITEMS_GET ( slot -- slot ) \ oItemsGet: the item's position before it is removed
  ldy #3
find: lda EFF_T,y
  beq free
  dey
  bpl find
  rts
free: stx GPX
  lda 0,x
  tax
  lda OTYPE,x
  cmp #IT_ROPEPILE
  beq rope
  cmp #IT_BOMBBAG
  beq bombs
  cmp #IT_BOMBBOX
  beq bombs
  lda #6
  bne kind
bombs: lda #7
  bne kind
rope: lda #8
kind: sta EFF_T,y
  cmp #8
  beq taller
  lda #14
  bne height
taller: lda #15
height: sta GTMP
  lda OYL,x
  sec
  sbc GTMP
  sta EFF_YL,y
  lda OYH,x
  sbc #0
  sta EFF_YH,y
  lda OXL,x
  clc
  adc #8
  sta EFF_XL,y
  lda OXH,x
  adc #0
  sta EFF_XH,y
  lda #0
  sta EFF_A,y
  lda #1
  sta EFF_ANY
  ldx GPX
  rts
END-CODE
