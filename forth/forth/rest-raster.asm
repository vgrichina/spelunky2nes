\ Stationary mine graphics. The map and the object pool remain authoritative.
\ REST_RASTER: 0 empty, 1 installing/displayed, 2 restore the background.
entry:
  txa
  pha
  lda MODE
  cmp #1
  beq release
  lda WISH
  ora L_ENABLED
  bne release
  lda REST_RASTER
  cmp #1
  beq active
  bne find
release:
  lda REST_RASTER
  cmp #1
  bne done
  lda #2
  sta REST_RASTER
  lda PAUSED
  bne frozen
  lda MODE
  cmp #1
  bne done
frozen:
  jsr restore_sprite
done:
  pla
  tax
  rts

active:
  lda BOOMS
  ora ROPESEEN
  bne release
  ldx REST_TILE_SLOT
  jsr listed
  bcc release
  lda OTYPE,x
  cmp REST_TILE_TYPE
  bne release
  jsr resting
  bcc release
  jsr position
  bcc release
  lda CELLX
  asl a
  cmp REST_TILE_COL
  bne release
  lda CELLY
  asl a
  ora #1
  cmp REST_TILE_ROW
  bne release
  lda REST_TILE_READY
  beq done
  lda QREADY
  ora REST_CACHE_WARM
  bne hide
  jsr warm
hide:
  \ Preserve the order of the other actors. Lists below 14 are unrotated.
  ldy REST_LIST_INDEX
shift:
  iny
  cpy SHOWN
  bcs removed
  tya
  tax
  dex
  lda 0,y
  sta 0,x
  jmp shift
removed:
  dec SHOWN
  jmp done

find:
  lda REST_RASTER
  ora LOADING
  ora PAUSED
  ora BOOMS
  ora QCOUNT
  ora ROPESEEN
  bne done
  lda H_TIME
  and #7
  bne done
  jsr candidate
  bcc done
  jsr position
  bcc done
  ldy #0
  lda HFLAGS+1
  bne shop
  lda HFLAGS
  and #8
  beq palette
  ldy #8
  bne palette
shop: ldy #4
palette:
  ldx REST_TILE_CANDIDATE
  lda OTYPE,x
  sta REST_TILE_TYPE
  cmp #IT_JAR
  beq jar_art
  tya
  clc
  adc #12
  tay
  lda #SPIDER_ATTR
  bne artwork
jar_art:
  lda #JAR_ATTR
artwork:
  sta REST_TILE_ATTR
  lda actor_tiles,y
  cmp #255
  beq done
  ldx #0
tiles:
  lda actor_tiles,y
  sta REST_TILE_IDS,x
  iny
  inx
  cpx #4
  bcc tiles
  lda CELLX
  asl a
  sta REST_TILE_COL
  lda CELLY
  asl a
  ora #1
  sta REST_TILE_ROW
  lda REST_TILE_CANDIDATE
  sta REST_TILE_SLOT
  lda #0
  sta REST_TILE_READY
  sta REST_CACHE_WARM
  lda PTR
  sta REST_LOOK_PTR
  lda PTR+1
  sta REST_LOOK_PTR+1
  lda #1
  sta REST_RASTER
  jsr QUEUE_CELL
  jmp done

candidate:
  lda EFF_ANY
  bne invalid
  ldy SHOWN
  beq invalid
  cpy #14
  bcs invalid
search:
  dey
  bmi invalid
  lda 0,y
  and #63
  tax
  jsr resting
  bcc search
  rts

listed:
  ldy SHOWN
  cpy #14
  bcs invalid
  txa
  sta REST_TILE_CANDIDATE
repeat:
  dey
  bmi invalid
  lda 0,y
  and #63
  cmp REST_TILE_CANDIDATE
  bne repeat
  sty REST_LIST_INDEX
  sec
  rts

restore_sprite:
  \ A pause or exit can reuse a sprite list with the actor removed.
  lda REST_TILE_READY
  beq retained
  ldx REST_TILE_SLOT
  jsr listed
  bcs retained
  ldy SHOWN
  cpy #14
  bcs retained
make_room:
  cpy REST_LIST_INDEX
  bcc put_back
  beq put_back
  dey
  lda 0,y
  sta 1,y
  jmp make_room
put_back:
  lda REST_TILE_SLOT
  sta 0,y
  inc SHOWN
retained:
  rts

resting:
  lda OTYPE,x
  cmp #IT_JAR
  beq jar
  cmp #IT_SPIDERHANG
  bne invalid
  lda OFRAME,x
  cmp #SPIDER_FRAME
  bne invalid
  lda 0,y
  bmi invalid
  cpx HELD
  bne hanging
  lda HELD+1
  beq invalid
hanging:
  lda OXL,x
  ora OYL,x
  and #15
  bne invalid
  beq exact
jar:
  lda OFL,x
  and #$26
  bne invalid
  cpx HELD
  bne floor
  lda HELD+1
  beq invalid
floor:
  lda OSTATUS,x
  and #5
  cmp #1
  bne invalid
  lda OVXL,x
  ora OVXH,x
  ora OVYL,x
  ora OVYH,x
  ora OFACE,x
  bne invalid
  lda OXL,x
  and #15
  cmp #8
  bne invalid
  lda OYL,x
  and #15
  cmp #10
  bne invalid
exact:
  stx REST_TILE_CANDIDATE
  sec
  rts
invalid: clc
  rts

position:
  lda OXL,x
  ldy OXH,x
  jsr PIXEL_CELL
  sta CELLX
  asl a
  sec
  sbc CTILE
  cmp #3
  bcc invalid
  cmp #28
  bcs invalid
  lda OYL,x
  ldy OYH,x
  jsr PIXEL_CELL
  sta CELLY
  asl a
  sec
  sbc RTILE
  cmp #2
  bcc invalid
  cmp #24
  bcs invalid
  lda CELLX
  ldy CELLY
  jsr CELL_PTR
  bcc invalid
  ldx REST_TILE_CANDIDATE
  lda OTYPE,x
  cmp #IT_SPIDERHANG
  beq backdrop
  ldy #0
  lda (PTR),y
  cmp #IK_LADDER
  bne invalid
  jsr LOOK_PTR
  lda (PTR),y
  cmp #LADDER_LOOK
  bne invalid
  beq underlay
backdrop:
  ldy #0
  lda (PTR),y
  cmp #IK_EMPTY
  bne invalid
  jsr LOOK_PTR
  lda (PTR),y
  cmp #BACKDROP_FIRST
  bcc invalid
  cmp #BACKDROP_END
  bcs invalid
underlay:
  sta REST_UNDER+16
  ldx REST_TILE_CANDIDATE
  sec
  rts
warm:
  ldy #15
copy:
  lda REST_UNDER,y
  sta DIRTY,y
  dey
  bpl copy
  lda #1
  sta REST_CACHE_WARM
  rts
actor_tiles:
  .byte JAR_TILES
  .byte SPIDER_TILES
