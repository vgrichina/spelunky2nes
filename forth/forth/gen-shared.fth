\ gen-shared.fth: rules that two or more areas of levels 5-15 share, after gen-areas.fth and gen-rules.fth.
\ Which of them a bank holds, tools/cross.js finds out. FAST: words use gen-words.fth and gen-area-words.fth.
FAST-WORDS ../forth/gen-words.fth
FAST-WORDS ../forth/gen-area-words.fth
DECIMAL
BVAR WBUF  BVAR WBUF1  BVAR RBUF  BVAR RBUF1  BVAR DRY  BVAR RANK  BVAR IDOLS_LEFT  BVAR IDOLS_WIDE
\ --- rooms ---
FAST: PICTURE ( picture -- ) SPOT C!  SPOT C@ PIC ;
FAST: SPARED  BEGIN 1 SPOT C@ MARK  SPOT C@ 1+ SPOT C!  TK C@ 1- TK C!  TK C@ 0= UNTIL ;      \ TK cells from SPOT on carry nothing
PRIM SPARED -
FAST: IDOLMARKS ( n -- ) \ blocks near the idol here carry nothing. n = 0, or IDOL_MIDDLE if it stands in the middle of the cell
  PN C!  IDOLS C@ 1+ IDOLS C!  ROW C@ PY C!  ROW C@ IDOL_UP - ROW C!
  IDOL_ROWS TW C! BEGIN
    ROW C@ HROWS C@ U< 127 ROW C@ U< OR IF AIM  SELF PN C@ IDOLS_LEFT OF - SPOT C!  PN C@ IDOLS_WIDE OF TK C!  SPARED THEN
    ROW C@ 1+ ROW C!  PN C@ 1+ PN C!  TW C@ 1- TW C!  TW C@ 0= UNTIL
  PY C@ ROW C!  AIM ;
FAST: TOMBLORD  8 RIGHT MARK  8 BLW MARK  72 BLWR MARK  T_tombLord SELF BEAST ;  \ his lower right part is the only corner of a cell he covers
FAST: KEEPER ( extra -- ) EXTRA C!  T_shopkeeper SELF BEAST ;
FAST: GIANT  ( type -- ) 8 RIGHT MARK  8 BLW MARK  8 BLWR MARK  SELF BEAST ;    \ a creature of 2x2 cells
: BLOCK      ( look number dx dy -- ) AT-CELL SOLID! ;
: RELIC      ( type -- ) 1 0 AT-CELL 0 THING!  0 IDOLMARKS ;            \ the idol of a level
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

\ --- inhabitants ---
FAST: FACING  2 BELOW EXTRA C! ;                                     \ 0 left, 1 right
FAST: NEARDOOR \ 5x5 blocks around COL, ROW carry nothing
  ROW C@ 2 - ROW C!  AIM
  5 TW C! BEGIN  SELF 2 - SPOT C!  5 TK C!  SPARED  DOWN  TW C@ 1- TW C!  TW C@ 0= UNTIL
  ROW C@ 3 - ROW C!  AIM ;
PRIM NEARDOOR -
CODE SQUARES
  .byte 0 1 4 9 16
END-CODE
FAST: DOORMARKS
  HSTART C@ COL C!  HSTARTROW C@ ROW C!  NEARDOOR
  HEND C@ COL C!  HENDROW C@ ROW C!  NEARDOOR ;

\ --- the end ---
FAST: REPORT
  0 HFLAGS C!
  DARK C@   IF  1 HFLAGS C! THEN
  IDOLS C@  IF  4 HFLAGS C@ OR HFLAGS C! THEN
  ALTAR C@  IF  8 HFLAGS C@ OR HFLAGS C! THEN
  DAMSEL C@ IF 16 HFLAGS C@ OR HFLAGS C! THEN ;
FAST: SPECKS \ scrInitLevel 250-303: 20 pictures of 2x2 cells
  20 CELLNR C! BEGIN
    SPECKODDS CHANCE IF 14 ELSE 0 THEN FOUND C!  2 BELOW IF FOUND C@ 7 + FOUND C! THEN  42 BELOW 1+ COL C!  33 BELOW 1+ ROW C!
    AIM  FOUND C@ PIC  CELLNR C@ 1- CELLNR C!  CELLNR C@ 0= UNTIL
  KALIR C@ 128 U< IF KALIR C@ ROW C!  KALIC C@ COL C!  AIM  P_KALI PIC THEN ;      \ two cells of this one look like bare wall

\ What else is in a cell goes to the end of the list: hiddenCell. After KINDS
CODE MIXED \ carry set if a cell of this row has more than one thing
  ldy #SELF+41
l: lda (MB),y
  and #2
  bne yes
  dey
  cpy #SELF
  bcs l
  rts
yes: sec
  rts
END-CODE
PRIM MIXED -C  PRIM FLUSH -  PRIM FETCH -
MASKS 2 + CONSTANT MIXEDROW
BVAR MIXEDROW
PX CONSTANT FORMER   \ an entry in RBUF or WBUF
PY CONSTANT LATTER
CC CONSTANT HOWMANY
FAST: MIXED? ( -- f ) \ is there such a cell? MASKS tells the rows
  43 LATTER C! BEGIN 0 LATTER C@ MASKS OF!  LATTER C@ 1- LATTER C!  LATTER C@ 255 = UNTIL
  0 LATTER C!  0 ROW C!  0 COL C!  AIM
  BEGIN  MIXED IF 1 ROW C@ MIXEDROW OF!  1 LATTER C! THEN  DOWN  ROW C@ HROWS C@ = UNTIL  LATTER C@ ;
FAST: COLLECT \ entry FORMER to WBUF, if it is in such a cell. HOWMANY = how much there is
  FORMER C@ RBUF1 OF 63 AND TW C!  TW C@ MASKS OF 0= IF EXIT THEN
  FORMER C@ RBUF OF FORMER C@ RBUF1 OF AND 191 SWAP U< IF EXIT THEN      \ gone
  FORMER C@ RBUF OF 63 AND COL C!  TW C@ 2 - ROW C!  AIM
  SELF MARKS 2 AND 0<> HOWMANY C@ 64 U< AND IF
    FORMER C@ RBUF OF HOWMANY C@ WBUF OF!  FORMER C@ RBUF1 OF HOWMANY C@ WBUF1 OF!  HOWMANY C@ 2 + HOWMANY C! THEN ;
FAST: COLLECT-ALL
  FLUSH  0 HOWMANY C!  0 RBLK C! BEGIN
    FETCH  RBLK C@ WBLK C@ = IF WX C@ ELSE 64 THEN CR C!
    0 FORMER C! BEGIN FORMER C@ CR C@ = 0= WHILE COLLECT  FORMER C@ 2 + FORMER C! REPEAT
    RBLK C@ 1+ RBLK C!  WBLK C@ RBLK C@ U< UNTIL ;
FAST: SAME? ( -- f ) \ are entries FORMER and LATTER in one cell?
  FORMER C@ WBUF OF LATTER C@ WBUF OF XOR 63 AND IF 0 EXIT THEN
  FORMER C@ WBUF1 OF LATTER C@ WBUF1 OF XOR 63 AND 0= ;
FAST: CLASS ( -- class ) FORMER C@ WBUF1 OF TOP2BITS DUP + DUP +  FORMER C@ WBUF OF TOP2BITS + ;
FAST: NEARER? ( -- f ) \ does TL hide TK? A solid wins, 255 as TK
  TK C@ 255 = IF 0 EXIT THEN  TL C@ 0= IF -1 EXIT THEN  TL C@ RANK OF TK C@ RANK OF U< ;
FAST: SEEN   TL C@ DUP 0= IF DROP 255 THEN TK C! ;
FAST: LAID   EXTRA C@ SELF KIND = IF 0 EXTRA C! ELSE T_hiddenCell PUT THEN ;
PRIM LAID -
FAST: HIDE \ entry FORMER of class TL is never seen. Nor is a solid behind a solid, then there is nothing to tell
  TL C@ 0= IF EXIT THEN
  FORMER C@ WBUF OF 63 AND COL C!  FORMER C@ WBUF1 OF 63 AND 2 - ROW C!
  COL C@ 42 U< ROW C@ 128 U< AND 0= IF EXIT THEN  AIM
  TL C@ Q_water = 0= IF TL C@ DRY OF EXTRA C! LAID EXIT THEN
  SELF KIND K_water - 255 AND WETKINDS U< IF EXIT THEN                \ water behind water or behind a wet kind is known
  SELF MARKS 112 AND 16 = IF SELF MARKS SPURT AND IF K_lavaSpurt ELSE K_waterTop THEN ELSE K_water THEN EXTRA C!  LAID ;
PRIM HIDE -
FAST: SHARED
  MIXED? 0= IF EXIT THEN  COLLECT-ALL
  0 LATTER C! BEGIN LATTER C@ HOWMANY C@ U< WHILE                             \ each joins those before it in its cell, TK is the one seen so far
    0 TK C!  0 FORMER C! BEGIN
      SAME? IF
        CLASS TL C!
        TK C@ IF
          NEARER? IF TK C@ TW C!  SEEN  TW C@ TL C! THEN
          FORMER C@ LATTER C@ = IF HIDE THEN
        ELSE SEEN THEN THEN
      FORMER C@ 2 + FORMER C!  LATTER C@ FORMER C@ U< UNTIL
    LATTER C@ 2 + LATTER C! REPEAT ;

CODE COPYROW \ 42 bytes from SRCP to VEC
  ldy #41
l: lda (SRCP),y
  sta (VEC),y
  dey
  bpl l
  rts
END-CODE
PRIM COPYROW -
FAST: PLACED \ the finished level to where the contract wants it: planes 42 wide. KIND goes down, LOOK up, so its last row is first
  LISTP @ SRCP !  0 0 ITEM!  0 1 ITEM!  0 2 ITEM!  0 3 ITEM!           \ the end of the list
  KPLANE SRCP !  $6000 VEC !
  0 ROW C! BEGIN COPYROW  SRCP @ 44 + SRCP !  VEC @ 42 + VEC !  ROW C@ 1+ ROW C!  ROW C@ HROWS C@ = UNTIL
  SRCP @ $7D4 + SRCP !  VEC @ $8E6 + VEC !
  BEGIN COPYROW  SRCP @ 44 - SRCP !  VEC @ 42 - VEC !  ROW C@ 1- ROW C!  ROW C@ 0= UNTIL
  GLIST SRCP !  $7220 VEC !
  BEGIN COPYROW  SRCP @ 42 + SRCP !  VEC @ 42 + VEC !  ROW C@ 1+ ROW C!  ROW C@ 14 = UNTIL ;
