\ gen-way.fth: how a level of 5-16 begins: its size, its border and the way through it, for all areas (scrInitLevel
\ 78-166, scrLevelGen). In bank 32, with tables of its own (AREA way of compiler/gen-areas-tables.js): the numbers
\ 80 and 81, a wall and one that nothing breaks, are the same in all areas.
HEX
CODE BORDER \ in the order of the original, column by column; the 43rd has two blocks. The ice has no floor
  stx SAVEX
  ldx AREANR
  lda BORDERLOOK,x
  sta CC
  lda HFLAGS3
  and #2
  beq dim
  lda BORDERLOOK+4   \ City of Gold
  sta CC
dim: lda BOTTOM
  cpx #1
  bne floor
  lda #0
floor: sta CR
  lda #0
  sta COL
c: lda #0
  sta ROW
r: jsr AIM
  lda #0
  jsr ENTRY
  ldy #SELF
  lda #Q_lushB
  sta (KB),y
  lda CC
  sta (LB),y
  jsr ROLL           \ gold in it? The look stays all the same
  lda COL
  beq all
  cmp #41
  beq all
  lda ROW
  bne next
  lda CR
  beq next
  bne to
all: lda ROW
  cmp BOTTOM
  beq next
  adc #1             \ carry is clear
to: sta ROW
  bne r
next: inc COL
  lda COL
  cmp #43
  bne c
  ldx SAVEX
  rts
END-CODE
CODE SIZED \ which area, and its height. A lake? That is the first roll of a level
  lda LEVEL
  sec
  sbc #5
  lsr a
  lsr a
  sta AREANR
  asl a
  asl a
  asl a
  asl a
  sta AOFF
  ldy #38
  lda AREANR
  cmp #1
  beq dry
  ldy #34
  bcs dry
  lda HSTATE2
  and #2
  bne dry
  ldy #LAKES
  jsr CHANCE
  ldy #34
  bcs dry
  inc LAKE
  lda #1
  sta HFLAGS2
  ldy #42
dry: sty HROWS
  dey
  sty BOTTOM
  rts
END-CODE
CODE MARKET? ( -- f )
  dex
  dex
  sec
  lda HSTATE
  and #8
  bne no
  lda HSTATE2
  and #2
  beq no
  clc
no: jmp FLAG
END-CODE
CODE MARKET-WAY
  ldy #15
l: lda MARKETWAY,y
  sta PATH,y
  dey
  bpl l
  lda #0
  sta STARTX
  lda #3
  sta ENDX
  inc MKT
  lda HSTATE
  ora #8
  sta HSTATE
  lda HFLAGS2
  ora #4
  sta HFLAGS2
  rts
END-CODE
CODE SHORES \ under the last row of rooms: the lake's upper and lower half
  ldy #3
l: lda #8
  sta PATH+12,y
  lda #7
  sta PATH5,y
  dey
  bpl l
  rts
END-CODE
: LAKE-ROOMS
  SHORES
  0 3 RAND BEGIN DUP ENDX C@ = WHILE DROP 0 3 RAND REPEAT  9 SWAP PATH5 + C! ;
CODE GRAVEYARD?
  ldy #CEMETERIES
  jsr CHANCE
  bcs no
  inc CEM
  lda HFLAGS2
  ora #2
  sta HFLAGS2
no: rts
END-CODE
CODE ABYSS \ the ice: its side walls go on below the map, a row of blocks lies at y = 640, the last two rows are black
  stx SAVEX
  lda #36
  sta ROW
  lda #0
  sta COL
  jsr AIM
  ldx #0
r: ldy #SELF
c: lda VOIDLOOK,x
  sta (LB),y
  iny
  cpy #SELF+42
  bne c
  jsr DOWN
  ldx #1
  lda ROW
  cmp #38
  bcc r
  inc BOTTOM
  ldx SAVEX
  rts
END-CODE
CODE DEEPROW
  lda #40
  sta ROW
  lda #0
  sta COL
c: jsr AIM
  lda #0
  jsr ENTRY
  ldy #SELF
  lda #Q_lush
  sta (KB),y
  jsr ROLL
  inc COL
  lda COL
  cmp #43
  bne c
  dec BOTTOM
  rts
END-CODE
: MARK2    ( mark -- ) HFLAGS2 C@ OR HFLAGS2 C! ;
: MOAI?    ( -- f ) \ I1
  LEVEL C@ 9 = IF O_L215 ODDS? EXIT THEN
  LEVEL C@ A = IF O_L216 ODDS? EXIT THEN
  LEVEL C@ B = IF O_L217 ODDS? EXIT THEN -1 ;
: ICE-ROOMS \ scrLevelGen 212-237: moai, alien ship or yeti lair
  HSTATE2 C@ 4 AND 0 = IF
    MOAI? IF  HSTATE2 C@ 4 OR HSTATE2 C!  10 MARK2
      6  L220A L220Z RAND L220BA L220BZ RAND ROOMAT C! THEN EXIT THEN
  O_L222 ODDS? IF  20 MARK2
    L224A L224Z RAND L225A L225Z RAND ROOMAT  7 OVER C!  1 +
    BEGIN DUP 3 AND WHILE DUP 3 AND 3 = IF 9 ELSE 8 THEN OVER C! 1 + REPEAT DROP
    EXIT THEN
  O_L234 ODDS? IF 40 MARK2 1 MKT C! THEN ;
: PIT-ROOMS ( n -- n ) \ T1, scrLevelGen 71-88: the sacrifice pit takes a whole column, before the path is found
  PITS ODDS? IF
    BEGIN DUP STARTX C@ = WHILE DROP 0 3 RAND REPEAT
    7 OVER 0 ROOMAT C!  8 OVER 1 ROOMAT C!  8 OVER 2 ROOMAT C!  9 OVER 3 ROOMAT C!
    80 MARK2  1 IDOL C!  1 DAMSEL C! THEN ;
: TEMPLE-PATH \ MAKE-PATH of gen.fth, with the pit, and with Lady Xoc's room in the City of Gold
  0 3 RAND DUP STARTX C! PX C!  1 HERE-ROOM C!  0 3 RAND PIT-ROOMS DROP
  BEGIN PY C@ 4 U< WHILE
    PX C@ 0 = IF 3 5 ELSE PX C@ 3 = IF 5 7 ELSE 1 5 THEN THEN RAND PN C!
    PN C@ 5 = 0 = IF PN C@ 3 - 2 U< IF 1 ELSE -1 THEN SIDEWAYS THEN
    PN C@ 5 = IF
      PY C@ 3 U< IF 2 HERE-ROOM C!  PY C@ 1 + PY C!  3 HERE-ROOM C!
      ELSE PX C@ ENDX C!  4 PY C! THEN
    ELSE 1 HERE-ROOM C! THEN
  REPEAT
  HFLAGS3 C@ IF 6 0 3 RAND 2 ROOMAT C! THEN ;
: OLMEC-WAY \ O2: planned as in every level, but for the numbers of its rooms and the rolls it is all in vain
  MAKE-PATH  HSTATE2 C@ 8 AND IF 6 0 3 RAND 2 ROOMAT C! THEN  MAKE-SHOP ;
: PHASE-WAY
  HLEVEL C@ 10 = IF OLMEC-WAY EXIT THEN
  HLEVEL C@ 3 AND 1 = IF HSTATE C@ FD AND HSTATE C! THEN
  SEEDED SIZED PLANES
  AREANR C@ 2 = IF
    HSTATE2 C@ 8 AND IF 2 HFLAGS3 C! THEN
    BORDER TEMPLE-PATH MAKE-SHOP  0 RMX C! 0 RMY C! EXIT THEN
  AREANR C@ 1 = IF ABYSS BORDER DEEPROW MAKE-PATH ICE-ROOMS MAKE-SHOP
  ELSE
    BORDER
    MARKET? IF 0 3 RAND DROP 0 3 RAND DROP MARKET-WAY
    ELSE MAKE-PATH  LAKE C@ IF LAKE-ROOMS THEN  MAKE-SHOP THEN
    GRAVEYARD?
  THEN  0 RMX C! 0 RMY C! ;
DECIMAL
