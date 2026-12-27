\ Ordinary hero contacts, after creature motion and before clearing dead slots.
HEX
DRAW_BOUNDS CONSTANT CONTACT_HEAD   \ slot + 1, zero when empty; second byte is the incoming rank. Drawing runs after contacts.
10 CONSTANT CONTACT_DX
11 CONSTANT CONTACT_SIDE
13 CONSTANT CONTACT_DY
14 CONSTANT CONTACT_KIND
15 CONSTANT CONTACT_DAMAGE
E2 CONSTANT CONTACT_SKELETON
E3 CONSTANT CONTACT_GHOST

CODE CONTACT_QUEUE \ X = slot. REST_COL links creature slots, which have no resting tile.
  lda OTYPE,x
  cmp #IT_SHOPKEEPER
  bne queue
  lda CONTACT_SIDE   \ MDXH from the keeper's motion
  bne away
  lda CONTACT_DX
  cmp #17
  bcs away
queue: txa
  pha
  lda CONTACT_HEAD
  beq first
  lda OTYPE,x
  jsr rank
  sta CONTACT_HEAD+1
  ldx #$FF
  lda CONTACT_HEAD
walk: pha
  tay
  lda OTYPE-1,y
  jsr rank
  cmp CONTACT_HEAD+1
  bcc pass
  beq pass
  pla
  jmp insert
pass: pla
  tax             \ equal types keep creation order
  lda REST_COL-1,x
  bne walk
insert: tay
  pla
  pha
  clc
  adc #1
  cpx #$FF
  beq head
  sta REST_COL-1,x
  bne link
first: tay
  pla
  pha
  clc
  adc #1
head: sta CONTACT_HEAD
link: pla
  tax
  tya
  sta REST_COL,x
away: rts
rank: tay
  lda ranks,y
  rts
\ Rank by original object number. Index by the ROM's stored type.
ranks: .byte $FF 5 2 4 $FF 1 $FF 8       \ $00-$07: snake, bat, hanging spider, caveman, keeper
  .rep 77
  .byte $FF
  .end
  .byte 10 $FF $FF 6 11                  \ $55-$59: zombie, frog, fire frog
  .rep 134
  .byte $FF
  .end
  .byte 3 $FF 7 9                        \ $E0-$E3: spider, skeleton, ghost
  .rep 28
  .byte $FF
  .end
END-CODE

CODE CONTACT_FLUSH
  txa
  pha
  lda #0
  sta CONTACT_HEAD+1  \ now that the list is sorted, this byte records a keeper's throw
next: ldx CONTACT_HEAD
  beq done
  dex
  lda REST_COL,x
  sta CONTACT_HEAD
  lda OTYPE,x
  beq next
  cmp #$FF
  beq next
  cmp #IT_SHOPKEEPER
  beq keeper
  cmp #CONTACT_GHOST
  beq ghost
  lda CONTACT_HEAD+1
  beq apply
  \ Only the zombie and fire frog reach this recheck after a keeper throw.
  jsr place
  lda #$A8
  ldy #$E3            \ AMEETS compares the hopper's picture to the hero's current box
  jsr IG_FAR
  bcc next
apply: jsr contact
  jmp next
keeper: lda H_STUN
  bne next
  lda #$98
  ldy #$F3           \ MKCONTACT_LOAD: refresh the motion bank's scratch from the slot
  jsr IG_FAR
  lda #$97
  ldy #$B4           \ MKTOUCH: test the current overlap before hitting or throwing
  jsr IG_FAR
  lda H_STUN
  sta CONTACT_HEAD+1
  jmp next
ghost: jsr place
  lda #$91
  ldy #$F6           \ MGHOST_MEETS: test the current hero box in the ghost's native bank
  jsr IG_FAR
  bcc next
  lda #$98
  ldy #$F0           \ MGHOST_HIT
  jsr IG_FAR
  jmp next
place:
  .rep 4
  lda OXL+I*64,x
  sta I
  .end
  rts
done: pla
  tax
  rts
contact: sec
  lda H_X
  sbc OXL,x
  sta CONTACT_DX
  lda H_X+1
  sbc OXH,x
  sta CONTACT_SIDE
  sec
  lda H_Y
  sbc OYL,x
  tay
  lda H_Y+1
  sbc OYH,x
  sta CONTACT_DY
  lda #0
  sta CONTACT_KIND    \ 0 mine animal, 1 caveman, 2 frog or zombie
  lda OTYPE,x
  cmp #IT_CAVEMAN
  bne animal
  lda OXF,x
  cmp #98
  bcs ignored
  inc CONTACT_KIND
  bne air
ignored: rts
animal: cmp #IT_ZOMBIE
  bcc air
  cmp #$E0
  bcs air
  lda #2
  sta CONTACT_KIND
  lda $7F39           \ ASWIM: the jungle's ordinary enemies cannot be stomped while swimming
  bne side
air: lda H_DEAD
  bne side
  lda H_STATE
  cmp #15
  beq height
  cmp #16
  bne side
height: lda CONTACT_DY
  bmi stomp
  bne side
  lda CONTACT_KIND
  cmp #1
  beq human_height
  cpy #8
  bcc stomp
  bcs side
human_height: cpy #5
  bcs side
stomp: lda #$8F
  ldy #$ED           \ MSTOMP in bank 15; damage in CONTACT_DAMAGE
  jsr IG_FAR
  lda CONTACT_KIND
  cmp #1
  beq human
  cmp #2
  beq area
  lda OTYPE,x
  cmp #CONTACT_SKELETON
  beq skeleton
  lda OHP,x
  sec
  sbc CONTACT_DAMAGE
  sta OHP,x
  beq gone
  bcs out
gone: lda #0
  sta OFL,x
  sta OXF,x
  lda #$FF
  sta OTYPE,x
  sta $7025          \ MGONE; the existing sweep will release the slot
out: rts
skeleton: lda CONTACT_DAMAGE
  sta $7212
  lda #3
  sta $7213
  lda H_X
  sta $7210
  lda H_X+1
  sta $7211
  jmp CREATURE_HIT   \ a slain skeleton leaves its skull through the usual hit path
human: lda OSTATUS,x
  and #$BF
  sta OSTATUS,x
  lda #98
  sta OXF,x
  lda #200
  sta OTIMERL,x
  lda #0
  sta OVXL,x
  sta OVYL,x
  lda #$FA
  sta OVYH,x
  lda #2
  ldy CONTACT_DX
  cpy #8
  bcc push
  lda #$FE
push: sta OVXH,x
  lda OHP,x
  sec
  sbc CONTACT_DAMAGE
  sta OHP,x
  beq body
  bmi body
  lda #98
  sta $702E          \ MFLY; include the new stunned body in the existing body check
  rts
body: lda #99
  sta OXF,x
  rts
area: lda CONTACT_DAMAGE  \ ALESS: keep a negative result in range
  bmi high
  lda OHP,x
  sec
  sbc CONTACT_DAMAGE
  bvc store
  bvs least
high: lda OHP,x
  bmi least
  sec
  sbc CONTACT_DAMAGE
  bmi store
least: lda #$80
store: sta OHP,x
  rts
side: lda H_DEAD
  beq life
  lda CONTACT_KIND
  cmp #2
  bne out
  beq knock
life: lda H_HP+1
  bmi knock
  ora H_HP
  bne hurt             \ only a hero with life left loses a heart
knock: lda H_INVINCIBLE
  ora H_INVINCIBLE+1
  bne out
  lda #30
  sta H_INVINCIBLE
  sta BLINK           \ oEnemy and oCaveman start the blink even at zero hearts
  lda #0
  sta H_VX
  lda #6
  bit CONTACT_SIDE
  bpl corpse
  lda #$FA
corpse: sta H_VX+1
  jmp lift
hurt: lda #$8F
  ldy #$F0           \ MHURT in bank 15; its carry says who got the first bite
  jsr IG_FAR
  bcc out
lift: lda CONTACT_KIND
  cmp #1
  bne out
  lda CONTACT_DY
  bpl out
  lda #$FA
  sta H_VY+1
  lda #0
  sta H_VY
  rts
END-CODE
DECIMAL
