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
CODE SV_READ ( slot -- f ) \ a copy into SV_BUF; true if it is good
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
  sta 0,x
  sta 1,x
  lda SV_BUF
  cmp #$A5
  bne no
  lda SV_BUF+1
  cmp #2
  bne no
  jsr SV_SUM
  lda SV_CRC
  cmp SV_BUF+23
  bne no
  lda SV_CRC+1
  cmp SV_BUF+24
  bne no
  dec 0,x
  dec 1,x
no: rts
END-CODE
CODE SV_NEWER ( slot -- ) \ the good copy in SV_BUF counts if there is no other or it is younger
  inx
  inx
  lda SV_SLOT
  cmp #$FF
  beq take
  lda SV_BUF+2
  sec
  sbc SV_GEN
  sta TEMP
  lda SV_BUF+3
  sbc SV_GEN+1
  bmi out
  ora TEMP
  beq out
take: lda $FE,x
  sta SV_SLOT
  lda SV_BUF+2
  sta SV_GEN
  lda SV_BUF+3
  sta SV_GEN+1
out: rts
END-CODE
CODE SV_TAKE \ SV_BUF into RAM
  ldy #3
t: lda SV_BUF+4,y
  sta TUNNELS,y
  dey
  bpl t
  ldy #14
b: lda SV_BUF+8,y
  sta BESTS,y
  dey
  bpl b
  rts
END-CODE
CODE SV_NONE
  lda #0
  ldy #3
t: sta TUNNELS,y
  dey
  bpl t
  ldy #14
b: sta BESTS,y
  dey
  bpl b
  rts
END-CODE
CODE SV_MAKE \ SV_BUF from RAM, with the next number; the slot is the other one
  lda #2
  sta SV_BUF+1
  lda SV_SLOT
  eor #$80
  and #$80             \ of FF: 0
  sta SV_SLOT
  clc
  lda SV_GEN
  adc #1
  sta SV_BUF+2
  lda SV_GEN+1
  adc #0
  sta SV_BUF+3
  ldy #3
t: lda TUNNELS,y
  sta SV_BUF+4,y
  dey
  bpl t
  ldy #14
b: lda BESTS,y
  sta SV_BUF+8,y
  dey
  bpl b
  jsr SV_SUM
  lda SV_CRC
  sta SV_BUF+23
  lda SV_CRC+1
  sta SV_BUF+24
  rts
END-CODE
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
CODE SV_CLEAN \ the sprites' page is as if nothing had been there
  ldy #24
  lda #$FF
l: sta SV_BUF,y
  dey
  bpl l
  rts
END-CODE
: SV-FIND  FF SV_SLOT C! 0 SV_GEN !
  WAIT-TICK 0 SV_READ IF 0 SV_NEWER THEN  WAIT-TICK 80 SV_READ IF 80 SV_NEWER THEN ;
: SV-SAVE  WEB_LEVEL C@ WEB_PRACTICE = 0= IF SV-FIND SV_MAKE WAIT-TICK SV_WRITE SV_CLEAN THEN ;
: SV-LOAD  SV-FIND SV_SLOT C@ DUP FF = IF DROP 1 PRACTICE_FRESH C! SV_NONE ELSE 0 PRACTICE_FRESH C! WAIT-TICK SV_READ DROP SV_TAKE THEN SV_CLEAN ;

\ --- scrUpdateHighscores ---
CODE SV_MONEY
  ldy #2
c: lda MONEY,y
  cmp BESTS,y
  bcc out
  bne more
  dey
  bpl c
out: rts
more: ldy #2
l: lda MONEY,y
  sta BESTS,y
  dey
  bpl l
  lda NEWS
  ora #1
  sta NEWS
  rts
END-CODE
CODE SV_TWO \ kills and saves
  ldy #2
l: lda KILLSUM,y
  cmp BESTS+5,y
  lda KILLSUM+1,y
  sbc BESTS+6,y
  bcc next
  lda KILLSUM,y
  cmp BESTS+5,y
  bne more
  lda KILLSUM+1,y
  cmp BESTS+6,y
  beq next
more: lda KILLSUM,y
  sta BESTS+5,y
  lda KILLSUM+1,y
  sta BESTS+6,y
  lda bits,y
  ora NEWS
  sta NEWS
next: dey
  dey
  bpl l
  rts
bits: .byte 2 0 4
END-CODE
CODE SV_MORE ( a -- ) \ one more, FFFF at most
  lda 0,x
  sta PTR
  lda 1,x
  sta PTR+1
  inx
  inx
  ldy #0
  clc
  lda (PTR),y
  adc #1
  pha
  iny
  lda (PTR),y
  adc #0
  bcs full
  sta (PTR),y
  dey
  pla
  sta (PTR),y
  rts
full: pla
  rts
END-CODE
CODE SV_SECONDS \ SV_TIME: 60 * minutes + 3 * steps / 100 of the game; a wrong one beyond 1092 minutes is no good time
  stx XSAVE
  lda GMIN
  sta SV_TIME
  lda GMIN+1
  sta SV_TIME+1        \ 60 = 64 - 4: ((m * 16) - m) * 4
  .rep 4
  asl SV_TIME
  rol SV_TIME+1
  .end
  sec
  lda SV_TIME
  sbc GMIN
  sta SV_TIME
  lda SV_TIME+1
  sbc GMIN+1
  sta SV_TIME+1
  .rep 2
  asl SV_TIME
  rol SV_TIME+1
  .end
  lda GMIN+2
  asl a
  sta TEMP
  lda GMIN+3
  rol a
  tay
  clc
  lda TEMP
  adc GMIN+2
  sta TEMP
  tya
  adc GMIN+3
  tay
l: sec                 \ Y, TEMP = 3 * steps
  lda TEMP
  sbc #100
  tax
  tya
  sbc #0
  bcc done
  tay
  stx TEMP
  inc SV_TIME
  bne l
  inc SV_TIME+1
  jmp l
done: ldx XSAVE
  rts
END-CODE
CODE SV_FAST \ the shortest time
  lda SHORTCUT
  bne out
  lda BESTS+3
  ora BESTS+4
  beq take
  lda SV_TIME
  cmp BESTS+3
  lda SV_TIME+1
  sbc BESTS+4
  bcs out
take: lda SV_TIME
  sta BESTS+3
  lda SV_TIME+1
  sta BESTS+4
  lda NEWS
  ora #8
  sta NEWS
out: rts
END-CODE
CODE SV_OVER \ this game has been counted
  lda #0
  ldy #4
l: sta KILLSUM,y
  dey
  bpl l
  rts
END-CODE
SHOW
: SV-ENDS ( won -- )
  DUP 0= IF ADD-KILLS ADD-SAVES THEN  \ ENDING-MAIN already counted the last level before drawing the totals
  SV_MONEY SV_TWO
  IF SV_SECONDS SV_FAST BESTS D + ELSE BESTS B + THEN SV_MORE BESTS 9 + SV_MORE
  SV_OVER SV-SAVE ;
DECIMAL
