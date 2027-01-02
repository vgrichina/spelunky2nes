\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-rare.fth: what is seldom seen: pictures of the giant spider and the ghost, poofs, hearts, yells, rubble, the boulder's turning. In bank 28, behind the
\ weapons. Its doors are RARE_LIST, RARE_SHOW, RARE_STEP and IDOL_OUT; game-draw.fth draws what these keep at HEADS_F ff.
HEX
GTMP CONSTANT RARE_PICTURE
CODE RARE_LIST \ X = slot of a giant spider or a ghost: RARE_PICTURE = the picture list, by objects/oGiantSpider.gml and oGhost.gml. X stays
  .fast RARE-LIST rarelist.fth rts   \ the rule: forth/stitch/rarelist.fth
END-CODE
CODE RARE_SHOW \ keep the bank 28 entry at $DFEE
  lda #$FC
  ldy #$B1             \ RARE_SHOW_BODY in bank 124
  jmp IG_FAR
END-CODE
CODE PUFF_OUT \ A = kind, X = slot, stays; a place may be free for it
  sta GTMP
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
CODE RARE_SHOW_BODY \ X = slot, stays: a poof out of a crate, two out of the locked chest, a heart or a cry for help over the damsel
  .fast OVERHEAD overhead.fth rts   \ the rule: forth/stitch/overhead.fth
END-CODE
CODE BOULDER_TURNS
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
  rts
END-CODE
CODE GHOST_COMES
  ldx XSAVE
  lda #$9D             \ GHOST-COMES in item-altar.fth
  ldy #$E7
  jmp IG_FAR
END-CODE
CODE RARE_TIMES
  .fast RARE-TIMES rare.fth rts   \ the rule: forth/stitch/rare.fth
END-CODE
FAST-WORDS gameb-rare.fth
EFF_T 4 + CONSTANT lowSlot4
EFF_T 5 + CONSTANT lowSlot5
EFF_T 6 + CONSTANT lowSlot6
EFF_T 7 + CONSTANT lowSlot7
CODE RARE_STEP \ once a step, before the hero moves
  stx XSAVE
  .fast AGE-EFFECTS r3-game-rare.fth ldx XSAVE
  rts
high_slots: ldx #3
  rts
low_slots: ldx #7
  rts
more_high: dex
  cpx #$FF
  rts
more_low: dex
  cpx #4
  rts
rubble_blocked: lda EFF_YH,x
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
  bcc blocked
  ldy #0
  lda (PTR),y
  tay
  lda IG_KIND_FLAGS,y
  lsr a
  rts
blocked: sec
  rts
fxLife: .byte 16 16 16 16 24 24 12 6 6 6 12 8 16 16 16 16 16 13 23 10 15 FROG_FLAME_LIFE 13 12
sceneLife: .byte 15 8 23 9
life: .byte 15 15 15 30 40 40 40 40
falls: .byte 0 1 1 2 2 3 4 4 5 5 6 7 7 8 8 9 10 10 11 11 12 13
END-CODE
IG_R CONSTANT KEY_DX_L  IG_R 1 + CONSTANT KEY_DX_H  IG_TMP CONSTANT KEY_DY_L  IG_TMP 1 + CONSTANT KEY_DY_H
IG_R CONSTANT KEY_X_LOW
IG_R 1 + CONSTANT KEY_X_HIGH
IG_TMP CONSTANT KEY_Y_LOW
IG_TMP 1 + CONSTANT KEY_Y_HIGH
OXL CONSTANT ITEM_X_LOW
OXH CONSTANT ITEM_X_HIGH
OYL CONSTANT ITEM_Y_LOW
OYH CONSTANT ITEM_Y_HIGH
FAST-WORDS keyfits.fth
CODE KEY_FITS \ check the first living locked chest in reverse item order
  stx XSAVE
  .fast CHECK-LOCKS r3-game-rare.fth rts
item_slot: tay
  ldx IG_ORDER,y
  rts
open_chest: stx IG_R
  ldx XSAVE
  lda #$94
  ldy #$F6
  jmp IG_FAR
no_chest: ldx XSAVE
  rts
END-CODE

LIST: IDOL_OUT \ an idol sold as he leaves is excluded from this level's gains
  BEGIN IDOLOUT C@ WHILE
    GAINED @ 1388 U< IF GAINED 2 + DUP C@ 1- SWAP C! THEN
    -1388 GAINED +!
    IDOLOUT C@ 1- IDOLOUT C!
    IDOLOUT C@ 80 AND IF EXIT THEN
  REPEAT ;
HEX
A_ROPEDOWN 1 - CONSTANT A_ROPE
CODE LOOT_GEMS
  txa
  pha
  ldx #$FF              \ give a diamond its slot when one has opened up
  jsr GHOST_GEMS
  pla
  tax
  rts
END-CODE
CODE ON_ROPE \ carry set: it is a rope he climbs, not a ladder
  stx XSAVE
  ldx #3
l: lda H_X,x
  sta BOX,x
  lda one,x
  sta BOXSIZE,x
  dex
  bpl l
  inx
  stx H_HIT
  jsr H_ROPE_HIT
  ldx XSAVE
  lda H_HIT
  cmp #1
  rts
one: .byte 1 0 1 0
END-CODE
CODE CLIMBS
  .fast CLIMB climb.fth rts   \ the rule: forth/stitch/climb.fth
END-CODE
