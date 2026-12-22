\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-draw.fth: sprites and sounds of a step.
HEX
\ --- sprites: the whip and what he holds, the hero, then the blocks that move, then creatures and things ---
CODE PUT_FRAME \ A = number of a frame of the bank at C000; SPRX, SPRY, FACING are set. Carry set when OAM is full
  asl a
  tay
  bcs upper
  lda $C001,y
  sta FRAMEPTR
  lda $C002,y
  bcc have
upper: lda $C101,y
  sta FRAMEPTR
  lda $C102,y
have: clc
  adc #$C0
  sta FRAMEPTR+1
  ldy #0
  lda (FRAMEPTR),y
  sta PIECES
  lda #1
  sta OFFSET
piece: lda PIECES
  beq done
  jsr PUT_PIECE
  bcs done
  dec PIECES
  bpl piece
done: rts
END-CODE
CODE PUT_SLOT \ X = slot, FACING set, GPX = pixels to the right, A = frame or FF. Carry set when OAM is full
  sta GTMP
  cmp #$FF
  beq none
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
  lda GTMP
  jmp PUT_FRAME
none: clc
  rts
END-CODE
CODE PUT_ITEM \ X = slot of a thing
  lda OTYPE,x
  and #$7F
  tay
  lda #0
  sta GPX              \ mirrored about its middle, where its place is
  lda ITEM_FRAMES,y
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
  jmp PUT_FRAME
no: rts
END-CODE
CODE DRAW-SPRITES
  stx XSAVE
  lda SOUND_BANK_SHADOW \ the NMI goes back to this bank
  pha
  lda #HERO_FRAMES
  sta SOUND_BANK_SHADOW
  sta $5116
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
  jsr PUT_FRAME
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
  jsr PUT_FRAME
  bcs full
next: inc GI
  bne loop
creatures: lda #0
  sta GI
mob: ldy GI
  cpy SHOWN
  bcs end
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
thing: jsr PUT_ITEM
  bcs full
drawn: inc GI
  bne mob
end: ldx OAMNEXT
  lda #$F8
hide: sta OAM,x
  inx
  inx
  inx
  inx
  bne hide
full: lda #1
  sta OAMREADY
  pla
  sta SOUND_BANK_SHADOW
  sta $5116
  ldx XSAVE
  rts
END-CODE
CODE TALLY-SPRITES ( n -- ) \ the pictures TFRAMES of the creatures killed, over the still picture; FF = none
  lda 0,x
  stx XSAVE
  sta TSHOWN
  lda SOUND_BANK_SHADOW
  pha
  lda #HERO_FRAMES
  sta SOUND_BANK_SHADOW
  sta $5116
  lda #0
  sta OAMNEXT
  sta SAFEPIECE
  sta FACING
  sta GI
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
  jsr PUT_FRAME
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
  pla                  \ this is called from two banks
  sta SOUND_BANK_SHADOW
  sta $5116
  rts
END-CODE
DECIMAL
