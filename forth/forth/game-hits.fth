\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-hits.fth: a thing that flies faster than two pixels a step hits the first creature it touches, by the rule in stepObject of
\ reference/world.js. In bank 18, called by IG_LOOP of item-rules.fth; compiler/game-link.js puts this before IG_LOOP, and the calls into it.
HEX
CODE HIT_BEFORE \ IG_SLOT is about to move: FLIES = 1 if fast. Keeps X
\ What lies outside does not move and hits nobody (oItem.gml 54-55 holds the whole event, the hit too). IG_FAST_ITEM marks that in
\ OSTATUS only when all its counters are 0: a bomb that burns there is not marked. So HIT_AFTER looks: a thing that has moved was inside,
\ and one that has not is still where it was.
  ldy #0
  sty FLIES
  ldy IG_SLOT
  cpy IG_HELD
  beq no
  lda OTYPE,y
  cmp #IT_ROPETHROW
  beq no
  cmp #IT_ARROW
  bne speed
  lda OANIM,y          \ just shot: it moves from the next step on
  cmp #1
  beq no
speed: lda OVXH,y
  bmi left
  cmp #2
  bcc vertical
  bne fast
  lda OVXL,y
  bne fast
  beq vertical
left: cmp #$FE
  bcc fast
vertical: lda OVYH,y
  bmi up
  cmp #2
  bcc no
  bne fast
  lda OVYL,y
  bne fast
no: rts
up: cmp #$FE
  bcs no
fast: lda OTYPE,y      \ gold and gems hurt nobody: oTreasure.gml has nothing of that, oItem.gml 311 has. The idol is an item
  cmp #IT_GOLDBAR
  bcc item
  cmp #IT_RUBYBIG+1
  bcc no
  cmp #IT_EMERALD
  bcc others
  cmp #IT_DIAMOND+1
  bcc no
  bcs item
others: cmp #IT_GOLDCHUNK
  beq no
  cmp #IT_GOLDNUGGET
  beq no
item: lda OXL,y        \ to tell later whether it was inside: HIT_AFTER
  sta FLEWX
  lda OYL,y
  sta FLEWY
  lda #1
  sta FLIES
  rts
END-CODE
CODE HIT_AFTER \ A = what IG_FAST_ITEM says, passed on with its zero flag; 0 if an arrow ends here. Keeps X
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
known: clc             \ what MBOXES of mobs-shop.fth makes of its box, the low bytes. ITEM_OFFSET is still that of its move
  lda OXL,x
  adc ITEM_OFFSET
  clc
  adc OWIDTH,x
  sec
  sbc #5
  sta $7210
  clc
  lda OYL,x
  adc ITEM_OFFSET+1
  clc
  adc OHEIGHT,x
  sec
  sbc #17
  sta $7212
  lda OWIDTH,x
  sta $7214
  lda OHEIGHT,x
  sta $7215
  lda AREA_NUMBER
  beq l
  lda $7215
  \ The common later-area box uses entry zero of the four HIT_F tables.
  \ Bias the low-byte origin and extent once for this flying item.
  clc
  adc #15
  sta GTMP
  lda $7214
  clc
  adc #15
  sta TEMP
  lda $7210
  clc
  adc #4
  sta $7211
  lda $7212
  clc
  adc #16
  sta $7213
l: ldy FLIES           \ does one of the creatures touch it? The low bytes tell in nearly all cases; CREATURE_FIND knows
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
later: lda $7211
  sec
  sbc OXL,x
  cmp TEMP
  bcs far
  lda $7213
  sec
  sbc OYL,x
  cmp GTMP
  bcc near
  bcs far
mines: and #$3F
t: tay
  sec
  lda $7210
  sbc OXL,x
  clc
  adc HIT_FX,y
  sta IG_R
  lda HIT_FW,y
  clc
  adc $7214
  cmp IG_R
  bcc far
  beq far
  sec
  lda $7212
  sbc OYL,x
  clc
  adc HIT_FY,y
  sta IG_R
  lda HIT_FH,y
  clc
  adc $7215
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
hit: ldy MI_X
  lda OXL,y
  sta $7210
  lda OXH,y
  sta $7211
  lda OVXL,y           \ its speed: only creatures of levels 5-15 ask
  sta $7214
  lda OVXH,y
  sta $7215
  lda #1
  sta $7212
  lda #4
  sta $7213
  jsr CREATURE_HIT
  jsr HIT_GONE
  jsr MI_BACK
  lda #8
  sta OLDNOISE
  lda #$FF             \ IG_TREASURE_MOTION may no longer copy this one
  sta IG_SIDE+1
  lda OTYPE,x
  cmp #IT_ARROW
  beq arrow
  cmp #IT_FISHBONE     \ it breaks
  beq arrow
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
  jmp over
arrow: lda OSTATUS,x
  ora #$80
  sta OSTATUS,x
  lda #1
  sta IG_REMOVED
  pla
  tax
  pla
  lda #0
  rts
END-CODE
DECIMAL
