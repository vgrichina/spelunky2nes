DECIMAL
: IG-TRY-NEW ( type x y vx vy -- slot|-1 )
  IG_ALLOC_NATIVE DUP -1 = 0= IF DUP IG-REGISTER THEN ;
: IG-NEW ( type x y vx vy -- slot|-1 )
  IG-TRY-NEW DUP -1 = IF 1 IG_FAILED C! THEN ;
CODE IG-CENTRE ( cell -- pixel )
  lda 0,x
  ldy #0
  sty 1,x
  .rep 4
  asl a
  rol 1,x
  .end
  ora #8
  sta 0,x
  rts
END-CODE
CODE IG-FIXED ( pixels -- 8.8 )
  lda 0,x
  sta 1,x
  lda #0
  sta 0,x
  rts
END-CODE
LIST: IG-REMEMBER-BLOCKS
  0 BEGIN DUP H_BLOCKCOUNT C@ 28 MIN U< WHILE
    DUP 4 * H_BLOCKS + C@ OVER IG_OLDX + C!
    DUP 4 * H_BLOCKS + 2 + C@ OVER IG_OLDY + C!
    1+
  REPEAT DROP ;
: IG_KNOW_BLOCKS IG-REMEMBER-BLOCKS ;
: IG-STATIC? ( type -- f ) DUP IT_ROPE = OVER IT_ROPETOP = OR SWAP IT_EXPLOSION = OR ;
LIST: IG-WAKE-ITEM ( slot -- slot )
  DUP OFL + C@ 4 AND IF DUP IG-WAKE-OVERLAY 0= IF 1 IG_FAILED C! THEN THEN
  DUP OSTATUS + DUP C@ 234 AND 2 OR SWAP C! ;
: HERO-HELD? IG_HELD @ -1 = 0= ;
LIST: IG-DROP ( vx vy -- )
  IG_VY ! IG_VX !
  HERO-HELD? IF
    IG_HELD @ OFL + C@ 2 AND IF \ a creature: its own code moves it
      IG_VX @ IG_HELD @ IG-VX! IG_VY @ IG_HELD @ IG-VY! -1 IG_HELD ! EXIT THEN
    IG_HELD @ IG-BIRTH@ IG_AGE !
    IG_HELD @ IG_VX @ IG_VY @ IG-LAUNCH IF
      IG_HELD @ IG-WAKE-ITEM DROP IG_AGE @ IG_HELD @ IG-BIRTH! -1 IG_HELD !
    THEN
  THEN ;
0 CONSTANT IG_GEM     \ 0,x: the type on the data stack, for the rule
CODE HUNDREDS \ A = how many: the top of the data stack becomes 100 times that
  tay
  lda #0
  sta 0,x
  sta 1,x
  cpy #0
  beq done
more: lda 0,x
  clc
  adc #100
  sta 0,x
  bcc same
  inc 1,x
same: dey
  bne more
done: rts
END-CODE
CODE IG-VALUE ( type -- value )
  .fast WORTH worth.fth rts   \ the rule: forth/stitch/worth.fth
END-CODE
LIST: IG_CREDIT
  IG_COLLECT_COUNTER C@ DUP IF 1- IG_COLLECT_COUNTER C! EXIT THEN DROP
  IG_PENDING_HI @ 0= IG_PENDING @ 100 U< AND IF IG_PENDING C@ ELSE 100 THEN
  DUP IG_PENDING @ SWAP U< IF -1 IG_PENDING_HI +! THEN
  DUP NEGATE IG_PENDING +!
  DUP IG_MONEY +!
  IG_MONEY @ SWAP U< IF 1 IG_MONEY_HI +! THEN ;
LIST: IG-ADD-PENDING ( value -- )
  DUP IG_PENDING +!
  IG_PENDING @ SWAP U< IF 1 IG_PENDING_HI +! THEN ;
CODE IG_ABSREG \ A,Y signed velocity -> magnitude A,Y
  cpy #0
  bpl done
  sta IG_TMP
  sty IG_TMP+1
  lda #0
  sec
  sbc IG_TMP
  pha
  lda #0
  sbc IG_TMP+1
  tay
  pla
done: rts
END-CODE
CODE IG_ROCK_NEAR \ exact near test after movement, X=slot
  lda OXL,x
  sec
  sbc H_X
  sta IG_R
  lda OXH,x
  sbc H_X+1
  tay
  lda IG_R
  clc
  adc #9
  sta IG_R
  tya
  adc #0
  bne no
  lda IG_R
  cmp #19
  bcs no
  lda OYL,x
  sec
  sbc H_Y
  sta IG_R
  lda OYH,x
  sbc H_Y+1
  tay
  lda IG_R
  clc
  adc #8
  sta IG_R
  tya
  adc #0
  bne no
  lda IG_R
  cmp #17
  bcs no
  lda #1
  rts
no: lda #0
  rts
END-CODE
CODE IG_FAST_SPEED \ A = threshold in whole pixels; check saved 8.8 velocities
  sta IG_SPEED+1
  lda IG_VX
  ldy IG_VX+1
  jsr IG_ABSREG
  cpy IG_SPEED+1
  bcc yspeed
  bne fast
  cmp #0
  bne fast
yspeed: lda IG_VY
  ldy IG_VY+1
  jsr IG_ABSREG
  cpy IG_SPEED+1
  bcc slow
  bne fast
  cmp #0
  bne fast
slow: lda #0
  rts
fast: lda #1
  rts
END-CODE
CODE IG_BURIED_CHECK \ X slot, A=nonzero while still enclosed
  txa
  pha
  ldy IG_NEW_SLOT
  .rep 4
  dey
  .end
  lda OXL,x
  sta 2,y
  lda OXH,x
  sta 3,y
  lda OYL,x
  sta 0,y
  lda OYH,x
  sta 1,y
  tya
  tax
  ldy H_BLOCKCOUNT
  lda IG_LEVEL
  cmp #13
  bcc terrain
  cmp #16
  bcs terrain
  ldy LOOSE
terrain: jsr IG_POINT_FROM
  ldy 0,x
  pla
  tax
  tya
  beq free
  lda OEXTRA,x
  bne still
  lda OSTATUS,x
  ora #1
  sta OSTATUS,x
still: lda #1
  rts
free:
  lda OFL,x
  and #223
  sta OFL,x
  lda #0
done: rts
END-CODE
\ Identical treasure motions in one unchanged map share an exact result.
\ This matters when a chest or gold brick releases overlapping pieces.
CODE IG_PIXELS ( velocity -- pixels of this step )
  lda 0,x
  ldy 1,x
  jsr ITEM_PIXELS
  ldy #0
  sta 0,x
  cmp #0
  bpl plus
  dey
plus: sty 1,x
  rts
END-CODE
CODE IG_MOVE_NATIVE \ X = slot, A = contact bits; all of it is in this bank
  jmp ITEM_MOTION
END-CODE
CODE IG_MOVE \ X = slot, A = contact bits. Check for solid when OSTATUS says it may be in a wall, has woken, or had its centre in solid.
  lda OSTATUS,x
  and #50
  beq free
  lda IG_LEVEL
  cmp #16
  bne sunk
  lda #$93
  ldy #$F3
  jsr IG_FAR
  bcc sunk
  lda #7
  rts
sunk: ldx IG_NEW_SLOT
  lda #$9A
  ldy #$F9
  jsr IG_FAR
  ldx IG_SLOT
  lda IG_CONTACT
  bmi free
  rts
free: jsr IG_MOVE_NATIVE
  pha
  lda #0
  sta DYN_NEAR_COUNT
  pla
  rts
END-CODE
HEX
ITEM_GRAVITY 1 + CONSTANT ITEM_GRAVITY_HI
CODE BALL_STEP \ X = slot
  .fast MOVE-BALL gamea-ball.fth jmp BALL_TUG
END-CODE
DECIMAL
CODE IG_TREASURE_MOTION
  ldy IG_SIDE+1
  cpy #64
  bcs compute
  lda OTYPE,x
  cmp OTYPE,y
  bne compute
  .rep 8
  lda OXL+I*64,x
  cmp IG_X+I
  bne compute
  .end
  .rep 8
  lda OXL+I*64,y
  sta OXL+I*64,x
  .end
  lda IG_CONTACT
  rts
compute:
  stx IG_SIDE+1
  .rep 8
  lda OXL+I*64,x
  sta IG_X+I
  .end
  lda OWIDTH,x
  lsr a
  eor #255
  clc
  adc #1
  sta ITEM_OFFSET
  lda OHEIGHT,x
  lsr a
  eor #255
  clc
  adc #1
  sta ITEM_OFFSET+1
  lda #0
  sta ITEM_BOUNCE_RATIO
  jsr IG_MOVE
  sta IG_CONTACT
  rts
END-CODE
FAST-WORDS item-kind.fth
CODE IG_FAST_TREASURE \ No held, rope, weapon or bomb event dispatch.
  .fast TREASURE-STEP item-treasure.fth ldx IG_NEW_SLOT
  lda #0
  rts
END-CODE
CODE IG_CARRY \ X = the item in his hands. Keeps X
  .fast CARRIED item-carry.fth rts
END-CODE
IG_DO_ACTION 1 + CONSTANT IG_ITEM_HANDLED
CODE IG_ITEM_TICKS
decay: lda IG_TYPE
  cmp #IT_FROGBOMB
  bne ticks
  lda #$FB
  ldy #$B7            \ FX_BOMB_WATER
  jsr IG_FAR
ticks:
  .fast ITEM-TICKS item-ticks.fth rts
END-CODE
CODE IG_ITEM_CARRY
  lda #$FC
  ldy #$99             \ IG_CARRY
  jsr IG_FAR
  rts
END-CODE
CODE IG_ITEM_MOTION
  lda #0
  sta IG_ITEM_HANDLED
  ldx IG_SLOT
  lda IG_TYPE
  cmp #IT_BALL
  bne profile
  jsr BALL_STEP
  jmp handled
profile: jsr IG_PROFILE_OFFSET
  lda #1
  sta ITEM_BOUNCE_RATIO
  lda OFL,x
  bpl ordinarymotion
  lda #26
  sta ITEM_GRAVITY
  jsr IG_MOVE
  sta IG_CONTACT
  lda #154
  sta ITEM_GRAVITY
  lda IG_CONTACT
  beq moved
  lda OFL,x
  and #127
  sta OFL,x
  rts
ordinarymotion:
  jsr IG_MOVE
  sta IG_CONTACT
moved: rts
handled: lda #1
  sta IG_ITEM_HANDLED
  rts
END-CODE
CODE IG_ITEM_RESULT
  lda IG_SPEED
  ldx IG_NEW_SLOT
  rts
END-CODE
FAST-WORDS item-ticks.fth
FAST-WORDS item-move.fth
FAST-WORDS item-rest.fth
FAST-WORDS item-hits.fth
CODE IG_FAST_ITEM
  ldx IG_SLOT
  .fast ITEM-STEP-RULE r3-items-step.fth jmp IG_ITEM_RESULT
END-CODE
CODE IG_STICK_ARROW \ The surviving arrow stops at the wall. Keeps X.
  txa
  pha
  ldx IG_SLOT
  .fast STICK-ARROW items-motion.fth pla
  tax
  rts
END-CODE
CODE HIT_FX
  .byte 4 2 2 0 4 2 0 2 8 4 4 4 4 4 4 4
  .byte 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4 4
  .byte 3 2 2 0 4 8 5 4
END-CODE
CODE HIT_FY
  .byte 16 16 14 16 16 16 12 16 20 16 16 16 16 16 16 16
  .byte 16 16 16 16 16 16 16 16 16 16 16 16 16 16 16 16
  .byte 11 0 16 16 16 20 17 16
END-CODE
CODE HIT_FW
  .byte 15 11 11 7 31 11 7 11 7 0 0 0 0 0 0 0
  .byte 0 0 0 0 0 15 0 0 0 0 0 0 0 0 0 0
  .byte 13 27 11 7 0 7 1 0
END-CODE
CODE HIT_FH
  .byte 15 15 11 11 15 15 7 15 11 0 0 0 0 0 0 0
  .byte 0 0 0 0 0 15 0 0 0 0 0 0 0 0 0 0
  .byte 10 15 15 15 0 7 1 0
END-CODE
\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-hits.fth: a thing that flies faster than two pixels a step hits the first creature it touches, by the rule in stepObject of
\ reference/world.js. In bank 18, called by IG_LOOP of item-rules.fth; compiler/game-link.js puts this before IG_LOOP, and the calls into it.
HEX
CODE WHO_FLIES \ X = slot
  .fast WHO-FLIES flies.fth rts   \ the rule: forth/stitch/flies.fth
END-CODE
CODE HIT_BEFORE \ IG_SLOT is about to move: FLIES = 1 if fast. Keeps X
\ What lies outside does not move and hits nobody (oItem.gml 54-55 holds the whole event, the hit too). IG_FAST_ITEM marks that in
\ OSTATUS only when all its counters are 0: a bomb that burns there is not marked. So HIT_AFTER looks: a thing that has moved was inside,
\ and one that has not is still where it was.
  ldx IG_SLOT
  jsr WHO_FLIES
  ldx IG_NEW_SLOT      \ IG_LOOP keeps the data stack there
  rts
END-CODE
IG_SIDE 1 + CONSTANT IG_SIDE_HI
CODE THING_SLOWS \ X = a thing, stays: 0.3 of its speed across
  lda OVXL,x
  sta ITEM_VALUE
  lda OVXH,x
  sta ITEM_VALUE+1
  lda #3
  ldy #$0A
  jsr ITEM_SCALE
  ldx IG_SLOT
  sta OVXL,x
  tya
  sta OVXH,x
  rts
END-CODE
CODE THING_HITS
  .fast THING-HITS thinghits.fth rts   \ the rule: forth/stitch/thinghits.fth
END-CODE
ITEM_OFFSET 1 + CONSTANT ITEM_OFFSET_Y
7210 CONSTANT FLIGHT_X
7211 CONSTANT FLIGHT_AREA_X
7212 CONSTANT FLIGHT_Y
7213 CONSTANT FLIGHT_AREA_Y
7214 CONSTANT FLIGHT_W
7215 CONSTANT FLIGHT_H
CODE HIT_AFTER \ Pass on IG_FAST_ITEM's result, with Z and N set; return 0 if an arrow is consumed. Keeps X
  ldy FLIES
  beq out
  cmp #1               \ an explosion or a rope; 4 a bomb goes off
  beq out
  cmp #4
  beq out
  cmp #7               \ a bomb with paste looks for what it sticks to
  beq out
  cmp #8               \ a die rolls on before it hits somebody and slows down
  bne search
  ldy #$EA             \ SHOP-DIE
  jsr IG_SHOP_CALL
  lda #$FF             \ as after IG_SPECIAL_NATIVE
  sta IG_SIDE+1
  lda #0
search: pha
  txa
  pha
  ldx IG_SLOT
  lda OSTATUS,x        \ gone, or outside
  and #$84
  bne over
  lda OFL,x            \ still inside a wall
  and #32
  bne over
  lda OTYPE,x
  cmp #IT_BOMB
  bne free
  lda OFL,x            \ so does one with paste that is lit
  and #64
  beq free
  lda OTIMERL,x
  ora OTIMERH,x
  bne over
free: ldy $70D8        \ MCOUNT
  beq over
  sty FLIES
  lda OTYPE,x
  cmp #IT_DICE         \ SHOP-DIE came between
  bne known
  jsr IG_PROFILE_OFFSET
known: \ The low bytes tell in nearly all cases; CREATURE_FIND knows
  .fast FLIGHT-BOX gamea-hits.fth l: ldy FLIES
  ldx $702F,y          \ MORDER - 1
  lda OTYPE,x
  beq far
  cmp #85
  bcc t
  cmp #97
  bcc common
  cmp #$E0
  bcc near
  cmp #$E4             \ looks, webs and bullets are no creatures
  bcs far
  bcc mines
common: cmp #93       \ jaws uses its own box
  beq near
  ldy AREA_NUMBER
  bne later
  lda #0
  beq t
later: lda FLIGHT_AREA_X
  sec
  sbc OXL,x
  cmp TEMP
  bcs far
  lda FLIGHT_AREA_Y
  sec
  sbc OYL,x
  cmp GTMP
  bcc near
  bcs far
mines: and #$3F
t: tay
  sec
  lda FLIGHT_X
  sbc OXL,x
  clc
  adc HIT_FX,y
  sta IG_R
  lda HIT_FW,y
  clc
  adc FLIGHT_W
  cmp IG_R
  bcc far
  beq far
  sec
  lda FLIGHT_Y
  sbc OYL,x
  clc
  adc HIT_FY,y
  sta IG_R
  lda HIT_FH,y
  clc
  adc FLIGHT_H
  cmp IG_R
  bcc far
  bne near
far: dec FLIES
  bne l
  ldx IG_SLOT
  jmp over
near: ldx IG_SLOT
  lda OXL,x
  cmp FLEWX
  bne inside
  lda OYL,x
  cmp FLEWY
  bne inside
  jsr OBJECT_VISIBLE
  cmp #0
  beq over
inside: jsr IG_PROFILE_OFFSET
  jsr ITEM_BOX
  ldy #3
b: lda BOX,y
  sta $7210,y
  dey
  bpl b
  jsr MI_AWAY
  lda OTYPE,x
  ldy #0
  jsr IG_CREATURE_FIND_PROJECTILE
  bcs hit
  jsr MI_BACK
over: pla
  tax
  pla
out: cmp #0
  rts
hit: txa
  pha
  ldx MI_X
  .fast FLIGHT-CONTACT gamea-hits.fth pla
  tax
  jsr CREATURE_HIT
  jsr HIT_GONE
  jsr MI_BACK
  lda #8
  sta OLDNOISE
  jsr THING_HITS
  lda GTMP
  beq gone
  jmp over
gone:
  pla
  tax
  pla
  lda #0
  rts
END-CODE
DECIMAL
CODE IG_LOOP \ all slots in creation order; new objects wait until next step.
  stx IG_NEW_SLOT
  lda #255
  sta IG_SIDE+1
  lda #0
  sta IG_AGE_PHASE
  sta IG_END+1
  lda IG_BLAST_STATE     \ fixed start-of-loop count; newborn blasts wait until next step
  sta IG_BLAST_BUDGET
  lda IG_COUNT
  sta IG_END
  ldy #0
loop: cpy IG_END
  bcs done
  ldx IG_ORDER,y
  lda OSTATUS,x
  and #13
  beq active
  iny
  bne loop
active: sty IG_I
  stx IG_SLOT
  ldx IG_NEW_SLOT
  lda IG_END+1
  bne tick
  jsr IG_UPDATE_VIEW
tick: inc IG_END+1
  lda #0
  sta IG_SLOT+1
  jsr HIT_BEFORE
  jsr IG_FAST_ITEM
  jsr HIT_AFTER
  beq next
  bpl event
  pha
  lda #$FC
  ldy #$B7             \ IG_STICK_ARROW
  jsr IG_FAR
  pla
  and #$7F
  beq next
event: dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  lda #255
  sta IG_SIDE+1
  jsr IG_SPECIAL_NATIVE
  lda #255
  sta IG_SIDE+1
next: ldy IG_I
  iny
  jmp loop
done: ldx IG_NEW_SLOT
  rts
END-CODE
CODE IG_VIEW_WAKE
  lda LOGICX
  cmp IG_VIEW_X
  bne changed
  lda LOGICX+1
  cmp IG_VIEW_X+1
  bne changed
  lda LOGICY
  cmp IG_VIEW_Y
  bne changed
  lda LOGICY+1
  cmp IG_VIEW_Y+1
  beq done
changed:
  .rep 2
  lda LOGICX+I
  sta IG_VIEW_X+I
  lda LOGICY+I
  sta IG_VIEW_Y+I
  .end
  stx IG_TMP
  ldy #0
loop: cpy IG_COUNT
  bcs restore
  ldx IG_ORDER,y
  lda OSTATUS,x
  and #251
  sta OSTATUS,x
  iny
  bne loop
restore: ldx IG_TMP
done: rts
END-CODE

HEX
CODE IG_PREPARE ( pad -- )
  lda 0,x
  sta IG_PAD
  .fast PREPARE-ITEMS items-step.fth inx
  inx
  rts
END-CODE
CODE IG_ACTION_TEST \ A=0 or 255
  lda H_WHIPPING
  ora H_WHIPTIMER      \ the whip is still out in the step in which he is free again
  bne yes
  lda H_STUN
  ora H_DEAD
  bne held
  lda IG_PRESSED
  and #$F0
  bne yes
  lda H_STATE
  cmp #H_FLIP
  bne no
held: lda IG_HELD+1
  bpl yes
no: lda #0
  rts
yes: lda #$FF
  rts
END-CODE
CODE IG_WAKE_ALL \ a cell or a push block has changed since the last look: the things next to it wake. IG_LOOK in item-wake.fth
  lda IG_DIRTY
  bne look
  lda GRID_EPOCH
  cmp IG_GRID_EPOCH
  bne look
  lda GRID_EPOCH+1
  cmp IG_GRID_EPOCH+1
  beq done
look: lda #$9A
  ldy #$FC
  jmp IG_FAR
done: rts
END-CODE
DECIMAL

\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial NES mod, not for sale. Terms in COPYING.txt.
DECIMAL
CODE OL_SCALE_CONTACT \ Far call to the scaler. X is the velocity axis.
  lda ITEM_SIGN
  ldy ITEM_DIVISOR
  jsr ITEM_SCALE
  sta ITEM_VALUE
  sty ITEM_VALUE+1
  rts
END-CODE

CODE OL_CONTACT_PIXELS \ The low bytes consumed by IG_OUT; ITEM_PIXELS keeps X.
  .rep 4
  dex
  .end
  ldy IG_SLOT
  lda OVXL,y
  pha
  lda OVXH,y
  tay
  pla
  jsr ITEM_PIXELS
  sta 2,x
  ldy IG_SLOT
  lda OVYL,y
  pha
  lda OVYH,y
  tay
  pla
  jsr ITEM_PIXELS
  sta 0,x
  rts
END-CODE
