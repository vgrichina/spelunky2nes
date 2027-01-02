\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ save.fth: what the original keeps between games (scrUpdateHighscores, scrResetHighscores), in the battery RAM. Compiled into bank 85.
\ In RAM: 7E00 TUNNELS and GIVENS, 7E50 BESTS. In the battery, at the end of bank 1 of the PRG-RAM, two copies at 7F00 and 7F80, the older one is
\ overwritten: A5, 2 (kind of record), number of the record (2 bytes), 4 + 15 bytes, CRC-16. The first byte goes away before the others change
\ and comes back last: when the current fails in between, the other copy is still good. Bank 1 lies in the place of the RAM only for a moment right after an
\ interrupt, and what is read or written goes through the page of the sprites, which must be free: the interrupt's own hook is in that RAM.
HEX
HIDE
7E00 CONSTANT TUNNELS
7E50 CONSTANT BESTS      \ money 3 bytes, then 2 each: time in seconds (0 none), kills, saves, plays, deaths, wins
7E5F CONSTANT NEWS       \ bits 0-3: money, kills, saves, time are new
6610 CONSTANT SV_SLOT    \ the newest good copy, 0 or 80; FF none
6611 CONSTANT SV_GEN     \ its number
6613 CONSTANT SV_CRC
6615 CONSTANT SV_TIME
OAM 40 + CONSTANT SV_BUF

CODE SV_SUM \ SV_CRC of bytes 1-22 there: CRC-16/CCITT, from FFFF on
  stx XSAVE
  lda #$FF
  sta SV_CRC
  sta SV_CRC+1
  ldy #1
l: lda SV_BUF,y
  eor SV_CRC+1
  sta SV_CRC+1
  ldx #8
b: asl SV_CRC
  rol SV_CRC+1
  bcc n
  lda SV_CRC
  eor #$21
  sta SV_CRC
  lda SV_CRC+1
  eor #$10
  sta SV_CRC+1
n: dex
  bne b
  iny
  cpy #23
  bne l
  ldx XSAVE
  rts
END-CODE
CODE SV_READ_SLOT ( slot -- ) \ RAM bank 1 is mapped only for the copy
  lda 0,x
  sta PTR
  lda #$7F
  sta PTR+1
  lda #1
  sta $5113
  ldy #24
l: lda (PTR),y
  sta SV_BUF,y
  dey
  bpl l
  lda #0
  sta $5113
  inx
  inx
  rts
END-CODE
: SV_READ ( slot -- f )
  SV_READ_SLOT
  SV_BUF C@ A5 = SV_BUF 1+ C@ 2 = AND IF
    SV_SUM SV_CRC @ SV_BUF 17 + @ =
  ELSE 0 THEN ;
: SV_NEWER ( slot -- ) \ a good record wins if its generation is newer
  SV_SLOT C@ FF = IF -1 ELSE
    SV_BUF 2 + @ SV_GEN @ - DUP 0<> SWAP 0< 0= AND
  THEN
  IF SV_SLOT C! SV_BUF 2 + @ SV_GEN ! ELSE DROP THEN ;
: SV_TAKE
  SV_BUF 4 + TUNNELS 4 TL_COPY SV_BUF 8 + BESTS F TL_COPY ;
: SV_NONE
  0 TUNNELS 4 TL_FILL 0 BESTS F TL_FILL ;
: SV_MAKE
  2 SV_BUF 1+ C! SV_SLOT C@ 80 XOR 80 AND SV_SLOT C!
  SV_GEN @ 1+ SV_BUF 2 + !
  TUNNELS SV_BUF 4 + 4 TL_COPY BESTS SV_BUF 8 + F TL_COPY
  SV_SUM SV_CRC @ SV_BUF 17 + ! ;
CODE SV_WRITE
  lda SV_SLOT
  sta PTR
  lda #$7F
  sta PTR+1
  lda #1
  sta $5113
  ldy #0
  tya
  sta (PTR),y
  iny
l: lda SV_BUF,y
  sta (PTR),y
  iny
  cpy #25
  bne l
  ldy #0
  lda #$A5
  sta (PTR),y
  sty $5113
  sty PRACTICE_FRESH
  rts
END-CODE
: SV_CLEAN  FF SV_BUF 19 TL_FILL ;
: SV-FIND  FF SV_SLOT C! 0 SV_GEN !
  WAIT-TICK 0 SV_READ IF 0 SV_NEWER THEN  WAIT-TICK 80 SV_READ IF 80 SV_NEWER THEN ;
: SV-SAVE  WEB_LEVEL C@ WEB_PRACTICE = 0= IF SV-FIND SV_MAKE WAIT-TICK SV_WRITE SV_CLEAN THEN ;
: SV-LOAD  SV-FIND SV_SLOT C@ DUP FF = IF DROP 1 PRACTICE_FRESH C! SV_NONE ELSE 0 PRACTICE_FRESH C! WAIT-TICK SV_READ DROP SV_TAKE THEN SV_CLEAN ;

\ --- scrUpdateHighscores ---
: SV_MONEY
  BESTS 2 + C@ MONEY 2 + C@
  2DUP = IF 2DROP BESTS @ MONEY @ THEN U< IF
    MONEY BESTS 3 TL_COPY NEWS C@ 1 OR NEWS C!
  THEN ;
: SV-RECORD ( source dest bit -- )
  >R 2DUP @ SWAP @ U< IF
    SWAP @ SWAP ! NEWS C@ R> OR NEWS C!
  ELSE 2DROP R> DROP THEN ;
: SV_TWO \ saves before kills
  SAVESUM BESTS 7 + 4 SV-RECORD KILLSUM BESTS 5 + 2 SV-RECORD ;
: SV_MORE ( a -- ) \ one more, FFFF at most
  DUP @ 1+ DUP IF
    2DUP 100 UM* NIP SWAP 1+ C! SWAP C!
  ELSE 2DROP THEN ;
: SV_SECONDS
  GMIN @ 3C UM* DROP SV_TIME !
  GMIN 2 + @ TEXT_SECONDS SWAP DROP SV_TIME @ + SV_TIME ! ;
BESTS 3 + CONSTANT SV_BEST_TIME
: SV_FAST
  SHORTCUT C@ IF EXIT THEN
  SV_BEST_TIME @ DUP IF SV_TIME @ SWAP U< 0= IF EXIT THEN ELSE DROP THEN
  SV_TIME @ SV_BEST_TIME ! NEWS C@ 8 OR NEWS C! ;
: SV_OVER  0 SHORTCUT C! 0 SAVESUM ! 0 KILLSUM ! ;
SHOW
: SV-ENDS ( won -- )
  DUP 0= IF ADD-KILLS ADD-SAVES THEN  \ ENDING-MAIN already counted the last level before drawing the totals
  SV_MONEY SV_TWO
  IF SV_SECONDS SV_FAST BESTS D + ELSE BESTS B + THEN SV_MORE BESTS 9 + SV_MORE
  SV_OVER SV-SAVE ;
DECIMAL
