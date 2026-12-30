\ Cave fades. The authored palette lives in PRG-RAM bank 3; the playfield
\ uses its regular HUD and room raster throughout the fade.
HEX
HIDE
7E82 CONSTANT LEVEL_SHADE_AMOUNT \ unused water palette byte in the game
CODE HERO-COLOURS
  lda HHERO
  cmp #1
  beq damsel
  cmp #2
  bne done
  lda #3
  sta $5115
  ldy #2
ink: lda TUNNEL_INKS,y
  sta LEVEL_PALETTE+$11,y
  dey
  bpl ink
  lda AREA_NUMBER
  cmp #2
  bne restore
  lda #$2D
  sta LEVEL_PALETTE+$19      \ keep the saucer's blue at $3F1A
  bne restore
damsel:
  lda #3
  sta $5115
  lda #$06
  sta LEVEL_PALETTE+$1D
  lda #$28
  sta LEVEL_PALETTE+$1E
  lda #$38
  sta LEVEL_PALETTE+$1F
restore:
  lda #$81
  sta $5115
done: rts
END-CODE
CODE LEVEL_INKS \ what an altar or a graveyard changes. Before the first picture: altarTiles of game-blink.fth asks for the teal
  lda #3
  sta $5115
  lda AREA_NUMBER            \ a graveyard: teal skin and dark red clothes for the zombies,
  cmp #1                     \ ZOMBIE_INKS of compiler/art-area.js
  bne statue
  lda $7EE0                  \ HFLAGS2 of gen-areas.fth
  and #2
  beq statue
  lda #$1C
  sta LEVEL_PALETTE+$15
  lda #$06
  sta LEVEL_PALETTE+$1D
statue: lda HFLAGS         \ a level with an altar: the statue's head is a sprite and takes
  and #8                     \ the wall's teal. The Ice Caves and the City of Gold have blue walls
  beq done
  lda AREA_NUMBER
  cmp #2
  beq done
  lda LEVEL_PALETTE+9
  cmp #$17
  beq done
  lda #$0C
  sta LEVEL_PALETTE+$15
done: lda #$81
  sta $5115
  rts
END-CODE
CODE LEVEL_SHADE ( darkness -- ) \ prepare the colours, then send them during vblank
  lda 0,x
  inx
  inx
  asl a
  asl a
  asl a
  asl a
  sta TEMP
  pha
  lda #3
  sta $5115
  ldy #31
shade:
  lda LEVEL_PALETTE,y
  jsr PALETTE_SHADE
  sta LEVEL_PALETTE+32,y
  dey
  bpl shade
  lda #$81
  sta $5115
  lda TICKS
vblank:
  cmp TICKS
  beq vblank
  pla
  sta LEVEL_SHADE_AMOUNT
  lda #3
  sta $5115
  lda #$3F
  sta $2006
  lda #0
  sta $2006
  .rep 32
  lda LEVEL_PALETTE+32+I
  sta $2007
  .end
  lda #$81
  sta $5115
  lda #$3F                   \ leave palette space through $3F00
  sta $2006
  lda #0
  sta $2006
  sta $2006
  sta $2006
  sta $2005
  sta $2005
  rts
END-CODE
: LEVEL-FADE-OUT
  1 LEVEL_SHADE WAIT-TICK 2 LEVEL_SHADE
  WAIT-TICK 3 LEVEL_SHADE WAIT-TICK 4 LEVEL_SHADE ;
: LEVEL-PUBLISH ( wish -- )
  1 = DUP IF 3 ELSE 0 THEN LEVEL_SHADE
  SEND 0 LOADING ! WAIT-READY 1 ATOMIC !
  IF
    FRAMES C@ LATE C@
    WAIT-TICK 2 LEVEL_SHADE WAIT-TICK 1 LEVEL_SHADE WAIT-TICK 0 LEVEL_SHADE
    LATE C! FRAMES C!
  THEN ;
DECIMAL
