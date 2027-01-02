\ Ordinary hero contacts, after creature motion and before clearing dead slots.
HEX
DRAW_BOUNDS CONSTANT CONTACT_HEAD   \ slot + 1, zero when empty; second byte is the incoming rank. Drawing runs after contacts.
10 CONSTANT CONTACT_DX
11 CONSTANT CONTACT_SIDE
12 CONSTANT CONTACT_Y_LOW
13 CONSTANT CONTACT_DY
14 CONSTANT CONTACT_KIND
15 CONSTANT CONTACT_DAMAGE
702E CONSTANT CONTACT_MFLY
E1 CONSTANT CONTACT_GIANT
E2 CONSTANT CONTACT_SKELETON
E3 CONSTANT CONTACT_GHOST

7025 CONSTANT CONTACT_GONE
7210 CONSTANT CONTACT_HIT_X
7212 CONSTANT CONTACT_STOMP_DAMAGE
7213 CONSTANT CONTACT_HIT_KIND
H_INVINCIBLE CONSTANT H_INVINCIBLE_LOW
H_VX CONSTANT H_VX_LOW
H_VX 1 + CONSTANT H_VX_HIGH
H_VY CONSTANT H_VY_LOW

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
ranks: .byte $FF 6 2 4 14 1 $FF 11       \ $00-$07: snake, bat, hanging spider, hanging giant, caveman, keeper
  .rep 77
  .byte $FF
  .end
  .byte 13 18 5 7 17 16                  \ $55-$5A: zombie, vampire, man trap, frog, fire frog, monkey
  .rep 5
  .byte $FF
  .end
  .byte 8                              \ yeti
  .rep 6
  .byte $FF
  .end
  .byte 9                              \ hawkman
  .rep 120
  .byte $FF
  .end
  .byte 3 15 10 12                        \ $E0-$E3: spider, giant spider, skeleton, ghost
  .rep 28
  .byte $FF
  .end
END-CODE

CODE CONTACT_FLUSH
  txa
  pha
  .fast FLUSH-CONTACTS r3-game-contact.fth jmp restore_stack
restore_stack: pla
  tax
  rts
take_contact: ldx CONTACT_HEAD
  dex
  lda REST_COL,x
  sta CONTACT_HEAD
  rts
contact_far: jmp IG_FAR
place:
  .rep 4
  lda OXL+I*64,x
  sta I
  .end
  rts
after_throw: lda #0
  sta CONTACT_HEAD
  ldy #0
look: cpy IG_CREATURES
  bcs looked
  ldx IG_CORDER,y
  tya
  pha
  .fast CHECK-THROWN-CONTACT r3-game-contact.fth pla
  tay
  iny
  bne look
looked: lda #1
  sta CONTACT_HEAD+1
  rts
offer_contact: jmp CONTACT_QUEUE
vertical_gap:
  lda H_Y
  sec
  sbc OYL,x
  lda H_Y+1
  sbc OYH,x
  rts
do_stomp: lda #$8F
  ldy #$ED             \ MSTOMP, damage in CONTACT_DAMAGE
  jmp IG_FAR
stomped:
  .fast MARK-STOMPED gameb-contact.fth rts
loot_stomp:
  .fast STOMP-LOOT gameb-contact.fth jmp CREATURE_HIT_BODY
human:
  .fast STOMP-CAVEMAN gameb-contact.fth rts
knock:
  .fast BUMP-BODY gameb-contact.fth rts
lift: lda CONTACT_KIND
  cmp #1
  bne out
  lda CONTACT_DY
  bpl out
thrown_up:
  .fast THROW-HERO-UP gameb-contact.fth rts
out: rts
END-CODE
DECIMAL
