\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-start.fth: a new level's altar, things and creatures, before its first picture. In bank 27.
HEX
CODE ALTAR-START \ a level has one altar at most
  lda #0
  sta PTR
  sta GX
  sta GY
  lda #>KIND
  sta PTR+1
  ldy #0
l: lda (PTR),y
  cmp #K_ALTAR
  beq found
  inc PTR
  bne same
  inc PTR+1
same: inc GX
  lda GX
  cmp #42
  bne l
  sty GX
  inc GY
  lda GY
  cmp ROWS
  bne l
  rts
found: lda GX
  sta ALTARCOL
  lda GY
  sta ALTARROW
  rts
END-CODE
CODE KNOWN-ONLY \ after POOL-INIT: things without rules here count as made already, they stay pictures of the background. A crystal skull is a
  \ gold idol, as oCrystalSkull in the original: in a graveyard picture, price and count are the skull's
  lda #<THINGS
  sta PTR
  lda #>THINGS
  sta PTR+1
  stx XSAVE
  ldx #0
l: ldy #0
  lda (PTR),y
  beq end
  cmp #IT_CRYSTALSKULL
  bne kept
  lda #IT_GOLDIDOL
  sta (PTR),y
kept: tay
  lda WAKES,y
  bne next
  lda #1
  sta CREATED,x
next: lda PTR
  clc
  adc #4
  sta PTR
  bcc n
  inc PTR+1
n: inx
  cpx #160
  bcc l
end: ldx XSAVE
  rts
END-CODE
CODE BAG-IN \ after IG-INIT
  .fast START-BAG gamea-start.fth rts
END-CODE
CODE SHOP-IN \ after MOBS-INIT and IG-INIT
  .fast START-SHOP gamea-start.fth ldy #0
  jsr axis
  iny
axis: lda #0
  sta TEMP
  lda HEND,y
  .rep 4
  asl a
  rol TEMP
  .end
  ora #8
  pha
  tya
  asl a
  tay
  pla
  sta MEXITX,y
  lda TEMP
  sta MEXITX+1,y
  tya
  lsr a
  tay
  rts
END-CODE
CODE GRASP ( slot -- ) \ into his hands
  ldy 0,x
  sty HELD
  sty HELDWAS
  lda #0
  sta HELD+1
  lda #1
  sta OHOLDER,y
  lda OTYPE,y
  cmp #IT_BOW          \ the arrows that came with it are taken
  bne m
  lda #1
  sta OFRAME,y
m: inx
  inx
  rts
END-CODE
LIST: CARRY-IN
  CARRY C@ DUP IF
    H_X @ H_Y @ 0 0 IG-TRY-NEW DUP -1 = IF DROP ELSE GRASP THEN
    0 CARRY C!
  ELSE DROP THEN
  0 BALLS C! KALI_SEEN C@ 1 > IF BALL-NEW THEN ; \ list the ball after what he holds
IG_END 1 + CONSTANT IG_END_HI
CODE LIE-STILL \ before the first picture: things that stand on a wall are at rest
  stx XSAVE
  ldx #63
l: lda OTYPE,x
  beq n
  lda OFL,x
  and #$12
  cmp #$10
  bne n
  lda OYL,x            \ the items' code starts all of them as buried in a wall, bit 5
  ldy OYH,x
  jsr under
  bcs n                \ and this one is
  lda OFL,x
  and #$DF
  sta OFL,x
  cpy #49              \ Y = kind of its cell: in lava nothing rests, GB_LAVAS of game-beasts.fth takes it
  bcs n
  lda OSTATUS,x
  and #2                 \ contact has to be checked before it can rest
  bne n
  jsr IG_PROFILE_OFFSET
  clc                  \ its lower edge
  lda OYL,x
  adc ITEM_OFFSET+1
  sta GTMP
  ldy OYH,x
  lda ITEM_OFFSET+1
  bpl p
  dey
p: bcc q
  iny
q: lda GTMP
  clc
  adc OHEIGHT,x
  bcc r
  iny
r: sta GTMP
  and #15
  bne n
  lda GTMP
  jsr under
  bcc n
  lda #17
  sta OSTATUS,x
n: dex
  bpl l
  ldx XSAVE
  .fast START-REST gamea-start.fth rts
under: jsr PIXEL_CELL  \ A, Y = y; carry set: solid there, at its x
  sta GTMP
  lda OXL,x
  ldy OXH,x
  jsr PIXEL_CELL
  ldy GTMP
  jsr CELLFLAGS
  lsr a
  rts
END-CODE
CODE NO-QUEUE
  .fast EMPTY-QUEUE gamea-start.fth rts
END-CODE
: SETTLE
  LIE-STILL
  BEGIN IG_REST_TODO C@ WHILE IG-REST-BACKGROUND NO-QUEUE REPEAT ;
DECIMAL
