\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ pause.fth: the page that START shows in a level, after oScreen.gml 155-190. A bank of its own, 54: forth/title.sh.
\ PAUSE-MAIN ( -- why ), door at DFFD: 0 back, 2 a new cave, 3 he dies, 4 to the title. The caller has called CURTAIN, and draws the level again.
\ The page is the name table of the status bar, 1, without the split: lines 0-3 are the bar as it stands, 4-29 are used by nothing else.
HEX
HIDE
5FC0 CONSTANT PG_KEEP    \ ExRAM behind the cells: HUDBUF, whose letters may still wait for the NMI, HUDN, GMIN
30 CONSTANT PG_LAST      \ the pad a picture ago; zero page as DIGITS uses it
31 CONSTANT PG_NEW
32 CONSTANT PG_ALONE     \ SELECT went down here: 1, and nothing with it yet, 2
33 CONSTANT PG_HELD      \ pictures for which B or A is down with it
34 CONSTANT PG_WHICH
: PG-HUD-COPY ( src dst -- )
  19 FOR
    R@ 1- >R OVER R@ + C@ OVER R> + C!
  NEXT 2DROP ;
CODE PG_BLANK
  stx XSAVE
  lda #$20
  sta $2006
  lda #$80
  sta $2006
  ldx #4
  ldy #64              \ and 3 * 256 cells
  lda #32
c: sta $2007
  dey
  bne c
  dex
  bne c
  lda #$23
  sta $2006
  lda #$C8
  sta $2006
  lda #$AA
  ldy #56
inks: sta $2007
  dey
  bne inks
  sty $2003
  lda AREA_NUMBER
  ora TALKPOS
  bne none
h: lda OAM,y
  sta $2004
  iny
  cpy #8
  bne h
none: lda #$F8
s: sta $2004
  iny
  bne s
  ldx XSAVE
  rts
END-CODE
: PG_BEGIN
  2 5104 C! HUDBUF PG_KEEP PG-HUD-COPY
  HUDN C@ PG_KEEP 19 + C! GMIN @ PG_KEEP 1A + ! GMIN 2 + @ PG_KEEP 1C + !
  0 HUDN C! 0 OAMREADY C! 55 5105 C! SPRITE_WINDOW C@ 512B C!
  PG_BLANK ;
CODE PG_AT ( place -- ) \ in the name table
  lda 1,x
  ora #$20
  sta $2006
  lda 0,x
  sta $2006
  inx
  inx
  rts
END-CODE
CODE PG_TEXT ( a n -- )
  lda 2,x
  sta PTR
  lda 3,x
  sta PTR+1
  ldy #0
l: tya
  cmp 0,x
  beq end
  lda (PTR),y
  sta $2007
  iny
  bne l
end: inx
  inx
  inx
  inx
  rts
END-CODE
: PG_FLUSH  HUDBUF HUDN C@ PG_TEXT 0 HUDN C! ;
: PG_DEPTH \ hundredths of a foot, with two digits after the point
  H_Y @ 8 + DUP + 11 UM*
  HLEVEL C@ 1- FF AND 4448 UM* ROT + >R
  OVER + DUP ROT U< R> SWAP -
  N0 2 + C! N0 ! PUT_DIGITS
  HUDN C@ HUDBUF +
  DUP 1- C@ OVER C!
  DUP 2 - C@ OVER 1- C!
  2E SWAP 2 - C! HUDN C@ 1+ HUDN C! ;
: PG_KILLS ( -- n )  READ-KILLS ;
: PG-HEX ( nibble -- )  DUP A U< IF 30 ELSE 37 THEN + PUTC ;
: PG_SEED
  4 FOR
    R@ 1- HEAD + C@ DUP 1000 UM* NIP PG-HEX F AND PG-HEX
  NEXT ;
: PG_SHOW
  0 DUP 2006 C! DUP 2006 C! DUP 2005 C! DUP 2005 C! 5104 C!
  18 LOADMASK C! ;
CODE PG_KEYS
  .fast PAUSE-KEYS pglook.fth rts
END-CODE
: PG-READ-PAD
  PADS PG_LAST C@ INVERT PAD C@ AND PG_NEW C!
  PAD C@ DUP PG_LAST C! EF AND DUP IN C! DUP IG_PREV C!
  DUP 20 AND IF C0 ELSE 0 THEN BARRED C@ OR
  OVER AND C0 AND DUP BARRED C! XOR H_PAD C! ;
: PG_LOOK ( -- why )
  PADS PAD C@ PG_LAST C! 0 PG_ALONE C! 0 PG_HELD C!
  BEGIN WAIT-TICK PG-READ-PAD PG_KEYS GTMP C@ DUP FF = WHILE DROP REPEAT ;
: PG_END
  2 5104 C! PG_KEEP HUDBUF PG-HUD-COPY
  PG_KEEP 19 + C@ HUDN C! PG_KEEP 1A + @ GMIN ! PG_KEEP 1C + @ GMIN 2 + !
  10 PADPRESSED C! 0 PADRELEASED C! 0 PADREPEATED C! ;
: PG_DIE \ thrown up the way he looks, and without life
  0 PADPRESSED C! 0 PAUSED C! 0 M_PAUSE C!
  0 H_VX C! 0 H_VY C! 0 H_DEAD 1+ C! 0 H_STUN 1+ C!
  1 H_DEAD C! 1 H_STUN C! FA H_VY 1+ C!
  H_FACE @ 0< IF FD ELSE 3 THEN H_VX 1+ C!
  -63 H_HP ! ;
SHOW
: PG-PAGE
  AD PG_AT S" PAUSED" PG_TEXT
  105 PG_AT S" LEVEL " PG_TEXT HLEVEL C@ PUT16 PG_FLUSH
  145 PG_AT S" DEPTH: " PG_TEXT PG_DEPTH PG_FLUSH S"  FEET" PG_TEXT
  185 PG_AT S" MONEY: " PG_TEXT MONEY PUTNUM PG_FLUSH
  1C5 PG_AT S" KILLS: " PG_TEXT PG_KILLS PUT16 PG_FLUSH ;
: PG-MORE
  205 PG_AT S" TIME:  " PG_TEXT CLOCK LMIN PUTTIME PG_FLUSH S"  / " PG_TEXT GMIN PUTTIME PG_FLUSH
  245 PG_AT S" SAVES: " PG_TEXT SAVESUM @ MRESCUED C@ + PUT16 PG_FLUSH
  285 PG_AT S" SEED:  " PG_TEXT PG_SEED PG_FLUSH
  302 PG_AT S" START-RETURN  SELECT-NEW CAVE" PG_TEXT
  342 PG_AT S" HOLD SELECT AND B-DIE A-QUIT" PG_TEXT ;
LIST: PAUSE-MAIN ( -- why )
  PG_BEGIN PG-PAGE PG-MORE PG_SHOW PG_LOOK  0 LOADMASK ! WAIT-TICK WAIT-TICK PG_END  DUP 3 = IF PG_DIE THEN ;
: MAIN HOME PAUSE-MAIN ; \ only for tools/cross.js
DECIMAL
