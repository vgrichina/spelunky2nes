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

CODE FX_TREE \ a blast took out a tree: the branch beside its trunk sheds a leaf
  lda PTR
  pha
  lda PTR+1
  pha
  lda IG_ROW
  jsr FX_CENTRE
  sta FX_ORIGIN+2
  sty FX_ORIGIN+3
  lda IG_COL
  sec
  sbc #1
  jsr branch
  lda IG_COL
  clc
  adc #1
  jsr branch
  pla
  sta PTR+1
  pla
  sta PTR
  rts
branch: pha
  ldy IG_ROW
  jsr CELL_PTR
  bcc skip
  ldy #0
  lda (PTR),y
  cmp #FX_TREE_BRANCH
  bne skip
  pla
  jsr FX_CENTRE
  sta FX_ORIGIN
  sty FX_ORIGIN+1
  lsr a
  lsr a
  lsr a
  lsr a
  and #1
  ora #18
  jmp FX_EMIT
skip: pla
  rts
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
