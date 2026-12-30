\ gen-plan.fth: what is in a room of levels 5-15: which template (scrRoomGen2, Market, 3, Yeti, 4) and the patches in
\ it. In bank 34, with the templates of all areas; the bank of the area makes the room out of BUF and comes back here
\ for the next one. A rule (AREA plan of compiler/gen-areas-tables.js) is a set of templates, the lowest number and
\ how many there are; 0 is no roll.
FAST-WORDS ../forth/gen-words.fth
HEX
A7 CONSTANT ASET     \ 0 jungle, 1 market, 2 ice, 3 yeti lair, 4 temple
BC CONSTANT SETNR
BD CONSTANT NR
GENM CONSTANT YKING  \ the lair has its king: set in bank 35
BVAR PATCH_COUNT  BVAR RULES  BVAR TYPERULES  BVAR BITS
CODE SPREAD \ TL cells from SRCP to BUF+Y, in rows of TW; SRCP moves on. A byte: how many less 1, and a code
  stx SAVEX
  tya
  tax
  lda TW
  sta PN
l: jsr byte
  tay
  lsr a
  lsr a
  lsr a
  lsr a
  lsr a
  sta T
  tya
  and #$1F
  cmp #$1F
  bne r
  jsr byte
r: sta BUF,x
  inx
  dec PN
  bne same
  pha                \ the next row
  lda TW
  sta PN
  eor #$FF
  sec
  adc #10
  stx TK
  clc
  adc TK
  tax
  pla
same: dec TL
  beq out
  dec T
  bpl r
  bmi l
out: ldx SAVEX
  rts
byte: ldy #0
  lda (SRCP),y
  inc SRCP
  bne a1
  inc SRCP+1
a1: rts
END-CODE
CODE WHOLE \ the 80 cells of a room
  lda #80
  sta TL
  lda #10
  sta TW
  ldy #0
  jmp SPREAD
END-CODE
CODE UNPACK \ template NR of SETNR. Carry set if it has two versions: the first is there now
  ldy SETNR
  clc
  lda SETBASE,y
  adc NR
  tay
  lda ROOMS,y
  sta SRCP
  lda ROOMS+ROOMSHIGH,y
  cmp #$C0
  php
  bcs one
  adc #$20
one: sta SRCP+1
  jsr WHOLE
  plp
  bcs single
  sec
  rts
single: clc
  rts
END-CODE
CODE PATCH \ A = which one of mark TK, from cell CELLNR on
  ldy TK
  clc
  adc PATCH_FIRST,y
  tay
  lda ROOMS+PATCH_LOW,y
  sta SRCP
  lda ROOMS+PATCH_HIGH,y
  sta SRCP+1
  ldy TK
  lda PATCH_WIDE,y
  sta TW
  lda PATCH_CELLS,y
  sta TL
  ldy CELLNR
  jmp SPREAD
END-CODE
PRIM WHOLE -  PRIM UNPACK -C  PRIM PATCH A-
DECIMAL
FAST: PATCHES \ 5, 6, 8 and one more mark become smaller templates, maybe over cells yet to be looked at
  0 CELLNR C! BEGIN
    CELLNR C@ BUF OF MARKCODE U< 0= IF
      ASET C@ DUP + DUP + CELLNR C@ BUF OF 3 AND + TK C!
      TK C@ 0= TK C@ 4 = OR IF O_rare5 CHANCE ELSE 0 THEN         \ 5 has rare ones in the jungle, they come after the others
      IF RARE5N BELOW MARK5N + ELSE TK C@ PATCH_COUNT OF BELOW THEN PATCH THEN
    CELLNR C@ 1+ CELLNR C!  CELLNR C@ 80 = UNTIL ;
FAST: ROLL   \ NR becomes one of the templates of rule TK
  TK C@ DUP DUP + + TK C!  TK C@ RULES OF SETNR C!  TK C@ 1+ RULES OF NR C!
  TK C@ 2 + RULES OF TK C!  TK C@ IF TK C@ BELOW NR C@ + NR C! THEN ;
PRIM ROLL -
FAST: RULE   ( rule -- ) TK C!  ROLL ;
FAST: PLAIN  \ by the sort of room: 128 one more if the way does not come from above
  ASET C@ DUP DUP + DUP + + DUP + PTYPE C@ + TYPERULES OF
  DUP 128 U< 0= IF 127 AND  ABOVE C@ 2 = 0= IF 1+ THEN THEN  RULE ;
FAST: LOOK-AROUND
  AREANR C@ DUP + MKT C@ OR ASET C!  TYPEABOVE ABOVE C!  Q_exit DOORK C! ;
FAST: START? ( -- f ) RMY C@ 0= RMX C@ STARTX C@ = AND ;
FAST: END?   ( -- f ) RMY C@ 3 = RMX C@ ENDX C@ = AND ;
: OF-AREA    ( f rule -- rule ) \ each area has two of these, one next to the other: f chooses the first
  ASET C@ DUP + + SWAP 0 = IF 1 + THEN ;
: CITY?      ( -- f ) HFLAGS3 C@ 2 AND ;                             \ is this the City of Gold?
: ALTAR?     ( odds -- f ) ALTAR C@ IF DROP 0 EXIT THEN  ODDS? DUP IF 1 ALTAR C! THEN ;     \ one in a level
: IDOLROOM   ( rule n -- ) SWAP RULE  NR C@ = IF 1 IDOL C! THEN ;    \ template n has the idol
: JUNGLE
  PTYPE C@ IF PLAIN EXIT THEN
  O_J79 ODDS? 0 = IF PLAIN EXIT THEN
  O_J81 ALTAR? IF R_jaltar RULE EXIT THEN
  IDOL C@ IF R_jsideless RULE ELSE R_jside 9 IDOLROOM THEN ;
FAST: TAKESHOP \ from kind NR on the first that the market has not yet; the last one free is a general store, J4
  NR C@ TK C!
  BEGIN
    TK C@ BITS OF SHOPSET C@ AND 0= DUP IF
      TK C@ BITS OF SHOPSET C@ OR SHOPSET C!  TK C@ SHOPT C! THEN
    TK C@ 1+ TK C!  TK C@ 6 = IF 1 TK C! THEN
    TK C@ NR C@ = IF DROP 1 SHOPT C! -1 THEN
  UNTIL ;
: MARKET
  PTYPE C@ 4 = 0 = IF PTYPE C@ 5 = IF 6 SHOPT C! THEN PLAIN EXIT THEN
  RMX C@ 3 = IF 9 SHOPT C! R_mankh RULE EXIT THEN
  R_mshop RULE TAKESHOP 0 NR C! ;
: ICE
  PTYPE C@ 0 = IF O_G68 ODDS? IF
    O_G70 ALTAR? IF R_ialtar RULE EXIT THEN
    IDOL C@ IF R_isideless RULE ELSE R_iside 9 IDOLROOM THEN EXIT THEN THEN
  PTYPE C@ 3 U< IF O_G104 ODDS? IF R_imain RULE EXIT THEN THEN
  PLAIN ;
: KING?      ( -- f ) \ I5
  RMY C@ 0 = IF 0 EXIT THEN  RMY C@ 3 = IF -1 EXIT THEN
  RMY C@ 2 = IF O_Y107 ODDS? IF -1 EXIT THEN THEN  O_Y108 ODDS? ;
: YETIS
  PTYPE C@ 0 = IF O_Y80 ODDS? IF
    RMY C@ 3 = IDOL C@ OR IF R_ysideless ELSE R_yside THEN RULE EXIT THEN THEN
  PTYPE C@ 2 U< 0 = IF PLAIN EXIT THEN
  YKING C@ IF R_ycalm RULE ELSE R_ymain RULE  KING? IF 10 NR C! THEN THEN ;
: TEMPLE
  PTYPE C@ 4 = IF R_tshopL DAMSEL C@ 0 = - RULE EXIT THEN            \ two rules: no damsel for sale if the level has one
  PTYPE C@ 5 = IF R_tshopR DAMSEL C@ 0 = - RULE EXIT THEN
  PTYPE C@ 2 U< 0 = IF PLAIN EXIT THEN
  PTYPE C@ 0 = IF O_NOSIDE ODDS? 0 = IF
    CITY? IF R_tcityside RULE  NR C@ 12 = IF 15 NR C! THEN EXIT THEN \ neither altar nor idol
    O_T75 ALTAR? IF R_taltar RULE EXIT THEN
    IDOL C@ IF R_tsideless RULE ELSE R_tside 12 IDOLROOM THEN EXIT THEN THEN
  CITY? IF R_tcitymain ELSE R_tmain THEN RULE ;
: CHOOSE
  LOOK-AROUND
  START? IF Q_entrance DOORK C!  PTYPE C@ 2 = R_start OF-AREA RULE EXIT THEN  \ does the way go down from here?
  END? IF LAKE C@ IF R_lakeend ELSE ABOVE C@ 2 = R_end OF-AREA THEN RULE EXIT THEN
  ASET C@ 0 = IF JUNGLE EXIT THEN
  ASET C@ 1 = IF MARKET EXIT THEN
  ASET C@ 2 = IF ICE EXIT THEN
  ASET C@ 3 = IF YETIS ELSE TEMPLE THEN ;
FAST: SHOPROOM \ the numbers 1-5 share the plain shop, 6 and 7 have rooms of their own. The market has done this already
  ASET C@ 1 = PTYPE C@ 4 - 255 AND 2 U< 0= OR IF EXIT THEN
  NR C@ SHOPT C!  NR C@ HSHOP C!  NR C@ 7 = IF 1 DAMSEL C! THEN
  NR C@ 5 U< IF 0 ELSE NR C@ 5 - THEN NR C! ;
FAST: SECOND? ( -- f ) \ of two versions. In the jungle the sides of a graveyard have the first, the others the second
  ASET C@ PTYPE C@ OR 0= SETNR C@ S_side = AND IF CEM C@ 0= ELSE O_version CHANCE 0= THEN ;
FAST: MAKE-ROOM  SHOPROOM  UNPACK IF SECOND? IF WHOLE THEN THEN  PATCHES ;
: PHASE-PLAN OPENROOM CHOOSE MAKE-ROOM ;
