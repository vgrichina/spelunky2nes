\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-rare.fth: what is seldom seen: pictures of the giant spider and the ghost, poofs, hearts, yells, rubble, the boulder's turning. In bank 28, behind the
\ weapons. Its doors are RARE_LIST, RARE_SHOW, RARE_STEP and IDOL_OUT; game-draw.fth draws what these keep at HEADS_F ff.
HEX
CODE RARE_LIST \ X = slot of a giant spider or a ghost: Y = the picture list, by objects/oGiantSpider.gml and oGhost.gml. X stays
  lda OTYPE,x
  ldy #64
  cmp #T_GIANTHANG
  beq have
  cmp #$E3
  beq ghost
  lda CPIC,x
  and #$7F
  sta GTMP
  lda OXF,x
  ldy #69              \ it spits
  cmp #5
  beq have
  dey                  \ creeps
  cmp #3
  beq have
  cmp #1
  bne calm
  dey                  \ in the air; the steps in which it leaves the ground or stands show it sitting
  lda OVYL,x
  bne have
  lda OVYH,x
  beq idle
  bpl have
  lda #18
  sta OLDNOISE
  bne idle
calm: lda GTMP
  beq flip
  cmp #64
  beq drop
  cmp #65
  beq flip
idle: ldy #66
have: rts
drop: lda #19
  sta OLDNOISE
flip: ldy #65
  rts
ghost: lda OXF,x
  beq fades
  lda CPIC,x
  bpl old
  lda #29
  sta OLDNOISE
  lda CPIC,x
old: and #$7F
  tay
  cpy #72              \ it turns
  beq have
  cpy #73
  beq have
  cpy #70
  bne right
  lda OFACE,x
  beq have
  ldy #73
  rts
right: ldy #71
  lda OFACE,x
  bne have
  iny
  rts
fades: ldy #74
  tya
  cmp CPIC,x
  beq have
  lda #29
  sta OLDNOISE
  rts
END-CODE
CODE RARE_SHOW \ keep the bank 28 entry at $DFEE
  lda #$FC
  ldy #$B1             \ RARE_SHOW_BODY in bank 124
  jmp IG_FAR
END-CODE
CODE RARE_SHOW_BODY \ X = slot, stays: a poof out of a crate, two out of the locked chest, a heart or a cry for help over the damsel
  ldy #8
  sty GPX
  ldy #0
  sty GI
  iny                  \ poofs: 1 stays, 2, 3 to the sides; hearts are 4, a yell 5
  lda OTYPE,x
  cmp #T_DAMSEL
  beq lady
  cmp #IT_LOCKEDCHEST
  bne put
  iny
  jsr put
  ldy #3
  bne put
lady: lda CPIC,x
  and #$7F
  ldy #16
  cmp #56
  bcc yell
  beq no
  cmp #57
  bne east
  ldy #0
east: sty GPX
  lda #8
  sta GI
  ldy #4
  bne put
yell: sty GI
  ldy #5
put: sty GTMP
  ldy #3
f: lda EFF_T,y
  beq free
  dey
  bpl f
no: rts
free: lda GTMP
  sta EFF_T,y
  lda #1
  sta EFF_ANY
  lda #0
  sta EFF_A,y
  lda OXL,x
  clc
  adc GPX              \ 8 too many: DRAW-RARE knows
  sta EFF_XL,y
  lda OXH,x
  adc #0
  sta EFF_XH,y
  lda OYL,x
  sec
  sbc GI
  sta EFF_YL,y
  lda OYH,x
  sbc #0
  sta EFF_YH,y
  rts
END-CODE
CODE RARE_STEP \ once a step, before the hero moves; not in a pause
  stx XSAVE
  lda ASWIM
  sta FX_SWAM
  ldy #0
  lda EFF_ANY
  bne some
  sty EFF_SEEN
  jmp dollar
some: sty EFF_ANY
  lda LATE             \ does rubble fit in? It takes 2 or 3 pieces of SPARE: 5 must be left for new one, 1 while it is drawn
  cmp LASTLATE
  bne fits
  lda EFF_SEEN
  lsr a
  lda SPARE
  bcs one
  cmp #5
  bcc fits
one: cmp #1
  bcc fits
  iny
fits: sty EFF_SEEN
  ldx #3
e: ldy EFF_T,x
  beq n
  lda #1
  sta EFF_ANY
  inc EFF_A,x
  lda EFF_A,x
  cmp life-1,y
  bcc n
  lda #0
  sta EFF_T,x
n: dex
  bpl e
  lda EFF_SEEN
  bne fall
  lda EFF_T+4          \ decorative particles wait at most 15 steps
  ora EFF_T+5
  ora EFF_T+6
  ora EFF_T+7
  beq dollar
  inc EFF_WAIT
  ldx #7
wait: lda EFF_T,x
  beq waited
  and #$FE
  cmp #16
  beq drop
  lda EFF_WAIT
  cmp #16
  bcc invisible
  bcs expire
drop: inc EFF_A,x       \ a blood drop can be taken even if there is no time to draw it
  lda EFF_A,x
  cmp #16
  bcc invisible
expire: lda #0
  sta EFF_T,x
  beq waited
invisible: lda EFF_ANY
  bne waited
  lda #$80
  sta EFF_ANY
waited: dex
  cpx #3
  bne wait
  lda EFF_WAIT
  cmp #16
  bcc dollar
  lda #0
  sta EFF_WAIT
  beq dollar
fall: lda #0
  sta EFF_WAIT
  ldx #7           \ rubble falls faster and faster until it is in a wall: objects/oRubblePiece.gml
r: lda EFF_T,x
  beq rn
  cmp #14
  bcs particle
  ldy EFF_A,x
  inc EFF_A,x
  lda EFF_YL,x
  sta GTMP
  clc
  adc falls,y
  sta EFF_YL,x
  bcc fell
  inc EFF_YH,x
fell: cpy #21
  bcs gone
  eor GTMP             \ only in a new row, and at first, it looks for a wall
  and #$F0
  bne look
  tya
  bne stays
look: lda EFF_YH,x
  sta GTMP
  lda EFF_YL,x
  .rep 4
  lsr GTMP
  ror a
  .end
  tay
  lda EFF_XH,x
  sta GTMP
  lda EFF_XL,x         \ kept 8 too far to the right
  sec
  sbc #8
  bcs col
  dec GTMP
col:
  .rep 4
  lsr GTMP
  ror a
  .end
  jsr CELL_PTR
  bcc gone
  ldy #0
  lda (PTR),y
  tay
  lda IG_KIND_FLAGS,y
  lsr a
  bcc stays
gone: lda #0
  sta EFF_T,x
  beq rn
stays: lda #1
  sta EFF_ANY
rn: dex
  cpx #3
  bne r
  beq dollar
particle: cmp #32
  bcs scene
  cmp #31
  beq variant
  cmp #28
  bne kind
  ldy EFF_XH,x
  cpy #$10
  bcc kind
  inc EFF_A,x
  lda EFF_A,x
  cpy #$20
  bcs shard
  cmp #20
  bcc jarstays
  bcs gone
shard: cmp #9
  bcc jarstays
  bcs gone
jarstays: lda EFF_SEEN
  ora #2
  sta EFF_SEEN
  bne stays
variant:
  lda EFF_XH,x         \ ICE_FX of compiler/particles.js
  .rep 4
  lsr a
  .end
  adc #31
kind: tay
  inc EFF_A,x
  lda EFF_A,x
  cmp fxLife-14,y
  bcc stays
  bcs gone
fxLife: .byte 16 16 16 16 24 24 12 6 6 6 12 8 16 16 16 16 16 13 23 10 15 FROG_FLAME_LIFE 13 12
scene: tay
  inc EFF_A,x
  lda EFF_A,x
  cmp sceneLife-32,y
  bcc jarstays
  bcs gone
sceneLife: .byte 15 8 23 9
dollar: inc DOLLARTIME       \ cimg of objects/oItem.gml
  lda DOLLARTIME
  cmp #10
  bcc d
  lda #0
  sta DOLLARTIME
d: lda BL_ON
  beq ghost
  lda BL_STATE+4       \ image_speed of the boulder is a fifth of its speed
  ldy BL_STATE+5
  bpl fast
  sec
  lda #0
  sbc BL_STATE+4
  pha
  lda #0
  sbc BL_STATE+5
  tay
  pla
fast: sta $5205
  lda #51
  sta $5206
  lda $5206
  sty $5205
  clc
  adc $5205
  pha
  lda $5206
  adc #0
  tay
  pla
  clc
  adc BOULDERAT
  sta BOULDERAT
  tya
  adc BOULDERAT+1
  and #3
  sta BOULDERAT+1
ghost: lda LTIME       \ two and a half minutes in a level: objects/oGame.gml
  cmp #$95
  bne out
  lda LTIME+1
  cmp #$11
  bne out
  lda MODE
  bne out
  lda HLEVEL
  cmp #2
  bcc out
  cmp #16              \ not to Olmec
  beq out
  lda H_GEAR_HI        \ nor to who wears the Hedjet
  and #32
  bne out
  ldx XSAVE
  lda #$9D             \ GHOST-COMES in item-altar.fth
  ldy #$E7
  jmp IG_FAR
out: ldx XSAVE
  rts
life: .byte 15 15 15 30 40 40 40 40
falls: .byte 0 1 1 2 2 3 4 4 5 5 6 7 7 8 8 9 10 10 11 11 12 13
END-CODE
CODE KEY_FITS \ does the key in his hands touch a locked chest? Then KEY-WORK of game-open.fth
  stx XSAVE
  ldy IG_COUNT
l: dey
  bmi none
  ldx IG_ORDER,y
  lda OTYPE,x
  cmp #IT_LOCKEDCHEST
  bne l
  lda OSTATUS,x
  bmi l
  ldy IG_HELD
  sec
  lda OXL,y
  sbc OXL,x
  sta IG_R
  lda OXH,y
  sbc OXH,x
  sta IG_R+1
  lda IG_R             \ less than 10 to either side
  clc
  adc #9
  tay
  lda IG_R+1
  adc #0
  bne none
  cpy #19
  bcs none
  ldy IG_HELD
  sec
  lda OYL,y
  sbc OYL,x
  sta IG_R
  lda OYH,y
  sbc OYH,x
  sta IG_R+1
  lda IG_R             \ less than 6 above, 12 below its place
  clc
  adc #5
  tay
  lda IG_R+1
  adc #0
  bne none
  cpy #17
  bcs none
  stx IG_R
  ldx XSAVE
  lda #$94             \ KEY-WORK
  ldy #$F6
  jmp IG_FAR
none: ldx XSAVE
  rts
END-CODE
DECIMAL
CODE IDOL_OUT \ an idol that was sold in the step in which he leaves is no money of this level: oPlayer1.gml 1042-1053, before 2222
again: lda IDOLOUT
  beq none
  sec
  lda GAINED
  sbc #<5000
  sta GAINED
  lda GAINED+1
  sbc #>5000
  sta GAINED+1
  lda GAINED+2
  sbc #0
  sta GAINED+2
  dec IDOLOUT
  bpl again
none: rts
END-CODE
HEX
CODE CLIMBS \ scripts/characterSprite.gml 185-191: his picture on a rope is another one, with Down a third: ANIM, for POSE
  lda FX_DUST
  bne effects
  lda OLDHP
  sec
  sbc H_HP
  beq wet
  cmp #99
  bcc effects
wet: lda ASWIM
  cmp FX_SWAM
  beq bubbles
effects: jsr FX_HERO
  jmp pose
bubbles: lda LTIME
  and #3
  bne pose
  lda AREA_NUMBER
  cmp #2
  bne swim
  jsr FX_ICE_DRIP
  jmp pose
swim: cmp #1
  bne pose
  lda LTIME
  and #7
  bne pose
  lda GIVEN
  beq pose
  jsr FX_SWIM_FRAME
pose: jsr FX_KAPALA
  lda GHOST_LOOT_WAITING
  beq rope
  txa
  pha
  ldx #$FF              \ give a diamond its slot when one has opened up
  jsr GHOST_GEMS
  pla
  tax
rope: lda H_STATE
  cmp #14
  bne no
  stx XSAVE
  lda H_ROPECOUNT
  beq ladder
  ldx #3
l: lda H_X,x
  sta BOX,x
  lda one,x
  sta BOXSIZE,x
  dex
  bpl l
  stx H_HIT
  inc H_HIT
  jsr H_ROPE_HIT
  lda H_HIT
  beq ladder
  ldy #A_ROPEDOWN
  lda IN
  and #4
  bne down
  dey
  bne down
ladder: ldy #A_CLIMB
down: sty ANIM
  ldx XSAVE
no: rts
one: .byte 1 0 1 0
END-CODE
