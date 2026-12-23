\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-draw.fth: the sprites of a step. In bank 5, beside their frames.
HEX
\ WINDOW_DRAW_FRAME of draw.fth: A = number of a frame of the bank at C000; SPRX, SPRY, FACING are set. Carry set when OAM is full.
\ It leaves out a picture whose tiles have no place any more beside those already there.
\ --- sprites: the whip and what he holds, the hero, then the blocks that move, then creatures and things ---
CODE DRAW_FRAME \ WINDOW_DRAW_FRAME, quicker where the whole picture is to be seen and OAM has room for it
  cmp FRAME_DATA
  bcs empty
  tay
  lda #0
  sta SAFEPIECE
  lda $DD00,y
  and #$40
  beq record
  jsr WINDOW_PREP
record: jsr GET_FRAME
  lda PIECES
  beq empty
  lda SPRX+1
  ora SPRY+1
  bne slow
  lda SPRX
  sec
  sbc #SAFE_LEFT
  cmp #SAFE_WIDE
  bcs slow
  lda SPRY
  sec
  sbc #SAFE_TOP
  cmp #SAFE_HIGH
  bcs slow
  lda PIECES
  asl a
  asl a
  adc OAMNEXT
  bcs slow
  ldx OAMNEXT
  sta OAMNEXT
  ldy #1
  lda FACING
  bne turned
plain: lda (FRAMEPTR),y
  clc
  adc SPRY
  sta OAM,x
  iny
  lda (FRAMEPTR),y
  sta OAM+1,x
  iny
  lda (FRAMEPTR),y
  sta OAM+2,x
  iny
  lda (FRAMEPTR),y
  clc
  adc SPRX
  sta OAM+3,x
  iny
  inx
  inx
  inx
  inx
  dec PIECES
  bne plain
empty: clc
finish: lda WINDOW_PENDING
  beq done
  jmp WINDOW_FINISH
done: rts
slow: jsr PUT_PIECE
  bcs finish
  dec PIECES
  bne slow
  beq empty
turned: lda (FRAMEPTR),y
  clc
  adc SPRY
  sta OAM,x
  iny
  lda (FRAMEPTR),y
  sta OAM+1,x
  iny
  lda (FRAMEPTR),y
  eor #$40
  sta OAM+2,x
  iny
  lda (FRAMEPTR),y
  eor #$FF
  sec
  sbc #7
  clc
  adc SPRX
  sta OAM+3,x
  iny
  inx
  inx
  inx
  inx
  dec PIECES
  bne turned
  beq empty
END-CODE
CODE AT_SLOT \ X = slot, GPX = pixels to the right -> SPRX, SPRY
  lda OXL,x
  sec
  sbc CAMX
  sta SPRX
  lda OXH,x
  sbc CAMX+1
  sta SPRX+1
  lda SPRX
  clc
  adc GPX
  sta SPRX
  bcc below
  inc SPRX+1
below: lda OYL,x
  sec
  sbc BASEY
  sta SPRY
  lda OYH,x
  sbc BASEY+1
  sta SPRY+1
  rts
END-CODE
CODE PUT_SLOT \ and FACING is set, A = frame or FF. Carry set when OAM is full
  cmp #$FF
  beq none
  pha
  jsr AT_SLOT
  pla
  jmp DRAW_FRAME
none: clc
  rts
END-CODE
CODE PUT_ROPE \ X = slot of a rope: its end, the hook at the top, and what is between, two pieces in a sprite
  lda #0
  sta GPX
  jsr AT_SLOT
  lda OFRAME,x
  sta GPX              \ pieces between
  lda OTYPE,x
  cmp #$EB
  bne body
  lda #F_ROPEEND       \ it still comes down
  jsr DRAW_FRAME
  bcs out
body: lsr GPX
  bcc pairs
  lda #F_ROPE
  jsr DRAW_FRAME
  bcs out
  jsr up
pairs: lda GPX
  beq hook
  jsr up
  lda #F_ROPE2
  jsr DRAW_FRAME
  bcs out
  jsr up
  dec GPX
  bpl pairs
hook: lda #F_ROPETOP
  jmp DRAW_FRAME
up: lda SPRY
  sec
  sbc #8
  sta SPRY
  bcs out
  dec SPRY+1
out: rts
END-CODE
CODE PUT_ITEM \ X = slot of a thing
  lda OTYPE,x
  and #$7F
  tay
  lda #0
  sta GPX              \ mirrored about its middle, where its place is
  cpy #$68
  beq bomb
  lda ITEM_FRAMES,y
  jmp PUT_SLOT
bomb: lda OTIMERH,x
  bne slow
  lda OTIMERL,x
  beq dark             \ not lit yet
  cmp #41
  bcs slow
  and #1
  bpl which
slow: lda OTIMERL,x    \ 120 at most
ten: sec
  sbc #10
  bcs ten
  adc #10
  beq dark
  cmp #6
  lda #0
  bcs which
  lda #1
which: beq dark
  lda #F_ARMED
  jmp PUT_SLOT
dark: lda ITEM_FRAMES+$68
  jmp PUT_SLOT
END-CODE
CODE HERO_AT \ his place and side
  lda H_X
  sec
  sbc CAMX
  sta SPRX
  lda H_X+1
  sbc CAMX+1
  sta SPRX+1
  lda H_Y
  sec
  sbc BASEY
  sta SPRY
  lda H_Y+1
  sbc BASEY+1
  sta SPRY+1
  lda H_FACE+1         \ the pictures look to the left
  eor #$FF
  and #$80
  lsr a
  sta FACING
  rts
END-CODE
CODE PUT_WHIP \ behind him at first, then before him
  lda IG_ATTACK
  beq whip
  lda H_WHIPPING
  beq no
  lda #10
  sec
  sbc H_WHIPTIMER
  cmp #2
  bcc back
  cmp #5
  bcc no
  jsr HERO_AT
  lda #F_WHIP
  sta GTMP
  lda FACING
  bpl beside
back: jsr HERO_AT
  lda #F_WHIPPRE
  sta GTMP
  lda FACING
  eor #$40
beside: beq left
  lda SPRX
  clc
  adc #16
  sta SPRX
  bcc put
  inc SPRX+1
  bcs put
left: lda SPRX
  sec
  sbc #16
  sta SPRX
  bcs put
  dec SPRX+1
put: lda GTMP
  jmp DRAW_FRAME
no: rts
whip: lda H_WHIPTIMER    \ steps 2-4 behind him, 6-12 before him, on the side where it came
  beq no
  cmp #12
  bcs no
  cmp #8
  beq no
  lda #F_WHIPPRE
  bcs which
  lda #F_WHIP
which: sta GTMP
  php
  jsr HERO_AT
  plp
  lda FACING
  pha
  lda IG_ATTACK+1
  eor #$FF
  and #$40
  sta FACING           \ the picture is turned as he was when it came
  bcc side
  eor #$40
  sta FACING
  eor #$40
side: cmp #0
  jsr beside
  pla
  sta FACING
  rts
END-CODE
CODE DRAW-SPRITES
  stx XSAVE
  lda #0
  sta OAMNEXT
  sta SAFEPIECE
  lda CAMY
  sec
  sbc #23
  sta BASEY
  lda CAMY+1
  sbc #0
  sta BASEY+1
  jsr WINDOW_BEGIN
  jsr PUT_WHIP
  lda HELD+1
  bmi hero
  jsr HERO_AT
  ldx HELD
  jsr PUT_ITEM
hero: lda BLINK        \ every other step, objects/oPlayer1.gml 2202
  and #1
  bne blocks
seen: jsr HERO_AT
  lda FRAMENO
  jsr DRAW_FRAME
  bcs full
blocks: lda #0
  sta FACING
  sta GI
loop: ldy GI
  cpy H_BLOCKCOUNT
  bcs creatures
  lda BSTAT,y
  lsr a
  bcc next
  tya
  asl a
  asl a
  tay
  lda H_BLOCKS,y
  sec
  sbc CAMX
  sta SPRX
  lda H_BLOCKS+1,y
  sbc CAMX+1
  sta SPRX+1
  lda H_BLOCKS+2,y
  sec
  sbc BASEY
  sta SPRY
  lda H_BLOCKS+3,y
  sbc BASEY+1
  sta SPRY+1
  lda #F_BLOCK
  jsr DRAW_FRAME
  bcs full
next: inc GI
  bne loop
creatures: lda BOOMS   \ explosions first, ropes last
  beq others
  lda #0
  sta GI
boom: ldx GI
  cpx SHOWN
  bcs others
  lda 0,x
  and #63              \ bit 7: a creature that looks to the right
  tax
  lda OTYPE,x
  cmp #$E9
  bne noboom
  lda #0
  sta GPX
  lda OFRAME,x
  clc
  adc #F_EXPLOSION
  jsr PUT_SLOT
  bcs far
noboom: inc GI
  bne boom
far: jmp full
others: lda #0
  sta GI
mob: ldy GI
  cpy SHOWN
  bcs ropes
  lda 0,y
  asl a
  lda #0
  bcc left
  lda #$40
left: sta FACING
  lsr a                \ mirrored about the middle of its 16 pixels
  lsr a
  sta GPX
  lda 0,y
  and #63
  tax
  lda OFL,x
  and #2
  beq thing
  lda OFRAME,x
  jsr PUT_SLOT
  bcs full
  bcc drawn
ropes: lda ROPESEEN
  beq end
  lda #0
  sta GI
  sta FACING
rope: ldx GI
  cpx SHOWN
  bcs end
  lda 0,x
  and #63
  tax
  lda OTYPE,x
  cmp #$EB
  beq pull
  cmp #$ED
  bne norope
pull: jsr PUT_ROPE
  bcs full
norope: inc GI
  bne rope
thing: jsr PUT_ITEM
  bcs full
drawn: inc GI
  bne mob
end: ldx OAMNEXT
hide: txa              \ the others out of sight: one at a time to a multiple of eight, then eight at once
  and #$1F
  beq many
  lda #$F8
  sta OAM,x
  inx
  inx
  inx
  inx
  bne hide
  beq full
many: lda OAMNEXT
  beq all
  txa
  beq full
all: lda #$F8
  .rep 8
  sta OAM+I*4,x
  .end
  txa
  clc
  adc #$20
  tax
  bne all
full: lda #1
  sta OAMREADY
  ldx XSAVE
  rts
END-CODE
CODE TALLY-SPRITES ( n -- ) \ the pictures TFRAMES of the creatures killed, over the still picture; FF = none
  lda 0,x
  stx XSAVE
  sta TSHOWN
  lda #0
  sta OAMNEXT
  sta SAFEPIECE
  sta FACING
  sta GI
  jsr WINDOW_BEGIN
loop: ldy GI
  cpy TSHOWN
  bcs end
  tya
  asl a
  asl a
  asl a
  asl a
  asl a
  adc #88
  sta SPRX
  lda #0
  sta SPRX+1
  sta SPRY+1
  lda #95
  sta SPRY
  lda TFRAMES,y
  cmp #$FF
  beq next
  jsr DRAW_FRAME
next: inc GI
  bne loop
end: ldx OAMNEXT
  lda #$F8
hide: sta OAM,x
  inx
  inx
  inx
  inx
  bne hide
  lda #1
  sta OAMREADY
  ldx XSAVE
  inx
  inx
  rts
END-CODE
DECIMAL
