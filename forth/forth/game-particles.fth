\ Low-priority effects share the four rubble slots at the end of OAM.
HEX
CODE FX_EMIT \ A = kind, FX_ORIGIN = x,y. X stays. Drop the effect if the four slots are occupied.
  pha
  ldy #7
find: lda EFF_T,y
  beq free
  dey
  cpy #3
  bne find
  pla
  rts
free: pla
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
  lda EFF_ANY
  bne active
  lda #$80
  sta EFF_ANY
active: lda EFF_SEEN
  ora #$80
  sta EFF_SEEN
  rts
END-CODE

CODE FX_BLOOD \ break up the directions without using the game's random stream
  lda LTIME
  and #1
  ora #16
  jmp FX_EMIT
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
  jmp FX_EMIT
no: rts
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
  beq ordinary
  cmp #IT_UFO
  beq ordinary
  lda OHP,x
  beq ordinary
  bmi ordinary
  sta FX_HIT_HP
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
ordinary: jmp CREATURE_HIT_BODY
END-CODE
DECIMAL
