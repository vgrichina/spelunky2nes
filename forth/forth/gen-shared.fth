\ gen-shared.fth: rules that two or more areas of levels 5-15 share, after gen-areas.fth and gen-rules.fth.
\ Which of them a bank holds, tools/cross.js finds out. FAST: words use gen-words.fth and gen-area-words.fth.
FAST-WORDS ../forth/gen-words.fth
FAST-WORDS ../forth/gen-area-words.fth
HEX
\ --- rooms ---
CODE SOLID! ( look number -- )
  lda 2,x
  sta P0
  lda 0,x
  inx
  inx
  inx
  inx
  jmp SOLIDPUT
END-CODE
CODE PICTURE ( picture -- )
  stx SAVEX
  ldy 0,x
  jsr PIC
  ldx SAVEX
  inx
  inx
  rts
END-CODE
CODE IDOLMARKS ( n -- ) \ blocks near the idol here carry nothing. n = 0, or IDOL_MIDDLE if it stands in the middle of the cell
  lda 0,x
  inx
  inx
  stx SAVEX
  pha
  inc IDOLS
  lda COL
  sta PX
  sec
  lda ROW
  sta PY
  sbc #IDOL_UP
  sta ROW
  lda #IDOL_ROWS
  sta TL
  pla
  tax
l: sec
  lda PX
  sbc IDOLS_LEFT,x
  sta COL
  lda IDOLS_WIDE,x
  sta TK
  lda ROW
  bmi c1
  cmp HROWS
  bcs next
c1: lda COL
  bmi c2
  cmp #43
  bcs c2
  jsr AIM
  ldy #SELF
  lda (MB),y
  ora #1
  sta (MB),y
c2: inc COL
  dec TK
  bne c1
next: inc ROW
  inx
  dec TL
  bne l
  lda PX
  sta COL
  lda PY
  sta ROW
  jsr AIM
  ldx SAVEX
  rts
END-CODE
DECIMAL
FAST: KEEPER ( extra -- ) EXTRA C!  T_shopkeeper SELF BEAST ;
FAST: GIANT  ( type -- ) 8 RIGHT MARK  8 BLW MARK  8 BLWR MARK  SELF BEAST ;    \ a creature of 2x2 cells
: BLOCK      ( look number dx dy -- ) AT-CELL SOLID! ;
FAST: LASTROOM? ( -- f ) \ on to the next room: then the two phases once more
  RMX C@ 1+ RMX C!  RMX C@ 4 U< IF 0 EXIT THEN
  0 RMX C!  RMY C@ 1+ RMY C!  RMY C@ LAKE C@ 4 + = ;
FAST: ANOTHER  PHASEN C@ 2 - PHASEN C! ;          \ the two phases once more
: SACRIFICE  ( -- ) \ the altar of Kali
  L_sSacAltarLeft Q_sacAltarLeft 0 0 BLOCK  L_sSacAltarRight Q_sacAltarRight 1 0 BLOCK
  -1 -3 AT-CELL COL C@ KALIC C! ROW C@ KALIR C! P_KALI PICTURE
  1 -4 AT-CELL T_kaliHead 1 3 RAND THING! ;
: POSTER ( -- picture ) HHERO C@ DUP 0 = IF DROP P_WANTED0 ELSE 1 = IF P_WANTED1 ELSE P_WANTED2 THEN THEN ;
: FURNITURE \ what the shops of all areas have
  C_i_ IS? IF SHOP-ITEM 1 THING! EXIT THEN
  C_K IS? IF SHOPT C@ KEEPER EXIT THEN
  C_k_ IS? IF SHOPT C@ SHOPLOOK Q_sign SOLID! EXIT THEN
  C_W IS? IF HSTATE C@ 48 AND IF POSTER PICTURE THEN EXIT THEN
  C_Q IS? IF SHOPT C@ 6 = IF P_DICE PICTURE THEN EXIT THEN
  C_q_ IS? IF PRIZEA PRIZEZ RAND DROP PRIZE? 2 THING! EXIT THEN
  C_ice IS? IF L_sIceBlock Q_shopSolid SOLID! EXIT THEN
  C_D IS? IF T_damsel 1 THING! THEN ;

HEX
\ --- inhabitants ---
CODE SEAM \ carry set in the columns where two rooms meet
  lda COL
  cmp #10
  beq yes
  cmp #11
  beq yes
  cmp #20
  beq yes
  cmp #21
  beq yes
  cmp #30
  beq yes
  cmp #31
  beq yes
  clc
yes: rts
END-CODE
CODE NEARDOOR \ 5x5 blocks around COL, ROW carry nothing. COL and ROW stay
  lda ROW
  pha
  sec
  sbc #2
  sta ROW
  jsr AIM
  lda #5
  sta TK
r: ldy #SELF-2
c: lda (MB),y
  ora #1
  sta (MB),y
  iny
  cpy #SELF+3
  bne c
  jsr DOWN
  dec TK
  bne r
  pla
  sta ROW
  jmp AIM
END-CODE
CODE SQUARES
  .byte 0 1 4 9 16
END-CODE
CODE AWAY \ carry set if more than 64 pixels from the entrance
  sec
  lda COL
  sbc HSTART
  jsr abs
  bcs far
  lda SQUARES,y
  sta T
  sec
  lda ROW
  sbc HSTART+1
  jsr abs
  bcs far
  lda SQUARES,y
  adc T              \ carry is clear
  cmp #17
far: rts
abs: bpl a1
  eor #$FF
  clc
  adc #1
a1: tay
  cpy #5
  rts
END-CODE
DECIMAL
FAST: DOORMARKS
  HSTART C@ COL C!  HSTARTROW C@ ROW C!  NEARDOOR
  HEND C@ COL C!  HENDROW C@ ROW C!  NEARDOOR ;
HEX
CODE WALLPUT \ A = number, Y = 0 or 3: the first or second sort of wall, for assembly
  sty WALLTYPE
  ldx WALL_LOOK,y
  jsr SOLIDX
  jmp INSIDE
END-CODE
CODE CHAIN \ X = first of the chain, for assembly
  stx LINK
  jmp LINKS
END-CODE
CODE UP2 \ A = number two cells up; above the sky is nothing
  lda ROW
  bmi sky
  ldy #ABV2
  lda (KB),y
  rts
sky: lda #0
  rts
END-CODE
DECIMAL

\ --- the end ---
FAST: REPORT
  0 HFLAGS C!
  DARK C@   IF  1 HFLAGS C! THEN
  IDOLS C@  IF  4 HFLAGS C@ OR HFLAGS C! THEN
  ALTAR C@  IF  8 HFLAGS C@ OR HFLAGS C! THEN
  DAMSEL C@ IF 16 HFLAGS C@ OR HFLAGS C! THEN ;
