\ Low-priority effects share the four rubble slots at the end of OAM.
HEX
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

CODE FX_EMIT \ A = kind, FX_ORIGIN = x,y. X stays. Drop the effect if the four slots are occupied.
  pha
  ldy #7
find: lda EFF_T,y
  beq free
  dey
  cpy #3
  bne find
  pla
  cmp #16
  beq replace
  cmp #17
  bne full
replace: pha          \ a collectible drop can take a slot from the new cosmetic effects
  ldy #7
cosmetic:
  lda EFF_T,y
  cmp #22
  bcs free
  dey
  cpy #3
  bne cosmetic
  pla
full: rts
free: pla
  jsr FX_STORE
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
  lda AREA_NUMBER       \ bubble, drip and bone frames live on the Jungle page
  cmp #1
  bne done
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

CODE FX_AREA_KIND \ burst events: 31 frog or monkey, 32 Mega Mouth, 33 fire frog bomb
  cmp #26
  beq bones
  cmp #31
  bcc one
  ldy AREA_NUMBER
  cpy #1
  bne done
  cmp #32
  beq jaws
  cmp #33
  beq bomb
  lda #$F8              \ FX_STORE adds eight pixels to the actor point
  jsr FX_SHIFT_X
  jmp drops
jaws: lda #8          \ scatter from the body, around x+24, y+16
  jsr FX_SHIFT_X
  jsr blood
bones: lda #26
  jsr FX_NEW
  lda #27
one: jmp FX_NEW
bomb: lda #$F0        \ the bomb's origin is already its centre
  jsr FX_SHIFT_X
  jsr drops
  lda #21              \ one warm spark, lowest priority for the four slots
  bne one
drops: jsr blood
  lda #4
  jsr FX_SHIFT_X
  lda #16
  bne one
blood: lda #16
  jsr FX_NEW
  lda #17
  bne one
done: rts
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

CODE FX_AREA_ACTOR \ X = actor slot, FX_ORIGIN holds kind and vertical offset on entry
  lda FX_ORIGIN
  pha
  ldy FX_ORIGIN+1
  lda #8
  jsr FX_ACTOR_POINT
  pla
  jmp FX_AREA_KIND
END-CODE

CODE FX_AREA \ X = kind at the point supplied by the area cell code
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

CODE FX_BLOOD \ break up the directions without using the game's random stream
  lda LTIME
  and #1
  ora #16
  jmp FX_EMIT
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
dx: tay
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
  jsr sparkle
  jsr FX_DRINK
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

CODE FX_HERO \ after movement and hits. The fall-damage branch sets FX_DUST.
  ldy #3
origin: lda H_X,y
  sta FX_ORIGIN,y
  dey
  bpl origin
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

CODE FX_CELL \ A = cosmetic kind, the breaking cell is IG_COL, IG_ROW.
  pha
  lda IG_COL
  jsr FX_CENTRE
  sta FX_ORIGIN
  sty FX_ORIGIN+1
  lda IG_ROW
  jsr FX_CENTRE
  sta FX_ORIGIN+2
  sty FX_ORIGIN+3
  pla
  jmp FX_NEW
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
  cmp #IT_UFO
  beq blow
  lda OHP,x
  beq ordinary
  bmi ordinary
  sta FX_HIT_HP
  jsr sounds
  jsr CREATURE_HIT_BODY
  php
  lda OTYPE,x
  beq origin
  lda OHP,x
  bmi origin
  cmp FX_HIT_HP
  bcs done
origin: lda OXL,x
  sta FX_ORIGIN
  lda OXH,x
  sta FX_ORIGIN+1
  lda OYL,x
  sta FX_ORIGIN+2
  lda OYH,x
  sta FX_ORIGIN+3
  jsr FX_BLOOD
done: plp
  rts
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
