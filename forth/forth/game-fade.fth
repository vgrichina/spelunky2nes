\ Cave fades. The authored palette lives in PRG-RAM bank 3; the playfield
\ uses its regular HUD and room raster throughout the fade.
HEX
HIDE
7E82 CONSTANT LEVEL_SHADE_AMOUNT \ unused water palette byte in the game
5115 CONSTANT HERO_PALETTE_BANK
LEVEL_PALETTE 19 + CONSTANT TUNNEL_BLUE
LEVEL_PALETTE 1D + CONSTANT DAMSEL_DARK
LEVEL_PALETTE 1E + CONSTANT DAMSEL_MID
LEVEL_PALETTE 1F + CONSTANT DAMSEL_LIGHT
CODE HERO-COLOURS
  .fast SET-HERO-INKS gameb-fade.fth rts
tunnel_inks: ldy #2
ink: lda TUNNEL_INKS,y
  sta LEVEL_PALETTE+$11,y
  dey
  bpl ink
  rts
END-CODE
7EE0 CONSTANT FADE_AREA_FLAGS
LEVEL_PALETTE 9 + CONSTANT WALL_INK
LEVEL_PALETTE 15 + CONSTANT STATUE_INK
LEVEL_PALETTE 1D + CONSTANT ZOMBIE_CLOTHES
CODE LEVEL_INKS \ before the first picture
  lda #3
  sta $5115
  .fast LEVEL-INKS gameb-fade.fth lda #$81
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
LIST: LEVEL-FADE-OUT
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
