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
CODE PG_BEGIN \ the screen is off. Lines 4-29 empty, all in the letters' colour, no sprites but the mines' heart
  stx XSAVE
  lda #2
  sta $5104
  ldy #24
k: lda HUDBUF,y
  sta PG_KEEP,y
  dey
  bpl k
  lda HUDN
  sta PG_KEEP+25
  ldy #3
g: lda GMIN,y
  sta PG_KEEP+26,y
  dey
  bpl g
  lda #0
  sta HUDN
  sta OAMREADY         \ what the last step has drawn is sent again when the level comes back
  lda #$55
  sta $5105
  lda SPRITE_WINDOW
  sta $512B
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
CODE PG_FLUSH \ the letters of game-text.fth
  ldy #0
l: cpy HUDN
  bcs end
  lda HUDBUF,y
  sta $2007
  iny
  bne l
end: lda #0
  sta HUDN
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
CODE PG_DEPTH \ hundredths of a foot: 17480 a level, 34 a pixel from his feet up. "523.47", as the original's string() writes it
  stx GSAVE
  clc                  \ y + 8
  lda H_Y
  adc #8
  sta N0
  lda H_Y+1
  adc #0
  sta N0+1
  lda #0
  sta N0+2
  asl N0               \ twice
  rol N0+1
  lda N0
  sta TEMP
  lda N0+1
  sta TEMP+1
  ldy #4               \ and 32 times
t: asl N0
  rol N0+1
  rol N0+2
  dey
  bne t
  clc
  lda N0
  adc TEMP
  sta N0
  lda N0+1
  adc TEMP+1
  sta N0+1
  bcc none
  inc N0+2
none: ldy HLEVEL
l: dey
  beq all
  clc
  lda N0
  adc #$48
  sta N0
  lda N0+1
  adc #$44
  sta N0+1
  bcc l
  inc N0+2
  bne l
all: ldy HUDN
  jsr DIGITS
  lda HUDBUF-1,y
  sta HUDBUF,y
  lda HUDBUF-2,y
  sta HUDBUF-1,y
  lda #$2E
  sta HUDBUF-2,y
  iny
  sty HUDN
  ldx GSAVE
  rts
END-CODE
CODE PG_KILLS ( -- n ) \ of the whole game
  dex
  dex
  lda KILLSUM
  sta 0,x
  lda KILLSUM+1
  sta 1,x
  ldy #7
k: lda KILLS,y
  jsr add
  dey
  bpl k
  ldy #15
m: lda XCOUNTS+3,y
  jsr add
  dey
  bpl m
  rts
add: clc
  adc 0,x
  sta 0,x
  bcc c
  inc 1,x
c: rts
END-CODE
CODE PG_SEED \ as HUD_SEED: the high end first
  stx GSAVE
  ldx #3
  ldy HUDN
s: lda HEAD,x
  lsr a
  lsr a
  lsr a
  lsr a
  jsr digit
  lda HEAD,x
  and #15
  jsr digit
  dex
  bpl s
  sty HUDN
  ldx GSAVE
  rts
digit: cmp #10
  bcc d
  adc #6
d: adc #$30
  sta HUDBUF,y
  iny
  rts
END-CODE
CODE PG_SHOW
  lda #0
  sta $2006
  sta $2006
  sta $2005
  sta $2005
  sta $5104            \ the letters' colours come from the name table, as in the bar
  lda #$18
  sta LOADMASK
  rts
END-CODE
CODE PG_LOOK ( -- why ) \ until a button says something
  dex
  dex
  jsr PADS
  lda PAD
  sta PG_LAST
  lda #0
  sta PG_ALONE
  sta PG_HELD
  sta 1,x
loop: lda TICKS
w: cmp TICKS
  beq w
  jsr PADS
  lda PG_LAST
  eor #$FF
  and PAD
  sta PG_NEW
  lda PAD
  sta PG_LAST
  and #$EF             \ what is down now is no news when he goes on
  sta IN
  sta IG_PREV
  and #$20
  beq up
  lda #$C0
up: ora BARRED
  and IN
  and #$C0
  sta BARRED
  eor IN
  sta H_PAD            \ the same for the hero: else he jumps when A is held
  lda PG_NEW
  and #$10
  bne back
  lda PAD
  and #$20
  bne select
  ldy PG_ALONE
  sta PG_ALONE
  sta PG_HELD
  dey
  bne loop
  lda #2
  bne end
select: lda PG_NEW
  and #$20
  beq old
  lda #1
  sta PG_ALONE
old: lda PG_ALONE
  beq loop
  lda PAD
  and #$C0
  beq off
  ldy #2               \ letting go of SELECT now makes no new cave
  sty PG_ALONE
  cmp #$C0
  beq off
  cmp PG_WHICH
  sta PG_WHICH
  bne off
  inc PG_HELD
  lda PG_HELD
  cmp #60              \ a second
  bcc loop
  lda PG_WHICH
  asl a
  lda #4
  bcs end              \ A
  lda #3
end: sta 0,x
  rts
off: lda #0
  sta PG_HELD
  beq loop
back: lda #0
  beq end
END-CODE
CODE PG_END \ the screen is off again
  ldy #24
  lda #2
  sta $5104
k: lda PG_KEEP,y
  sta HUDBUF,y
  dey
  bpl k
  lda PG_KEEP+25
  sta HUDN
  ldy #3
g: lda PG_KEEP+26,y   \ CLOCK has added this level
  sta GMIN,y
  dey
  bpl g
  lda #$10             \ for BUTTONS, which ends the pause, even if START was only tapped
  sta PADPRESSED
  lda #0
  sta PADRELEASED
  sta PADREPEATED
  rts
END-CODE
CODE PG_DIE \ oScreen.gml 80-103: thrown up the way he looks, and without life
  lda #0
  sta PADPRESSED
  sta PAUSED
  sta M_PAUSE
  sta H_VX
  sta H_VY
  sta H_DEAD+1
  sta H_STUN+1
  lda #1
  sta H_DEAD
  sta H_STUN
  lda #$FA
  sta H_VY+1
  ldy #3
  lda H_FACE+1
  bpl right
  ldy #$FD
right: sty H_VX+1
  lda #$9D             \ -99
  sta H_HP
  lda #$FF
  sta H_HP+1
  rts
END-CODE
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
: PAUSE-MAIN ( -- why )
  PG_BEGIN PG-PAGE PG-MORE PG_SHOW PG_LOOK  0 LOADMASK ! WAIT-TICK WAIT-TICK PG_END  DUP 3 = IF PG_DIE THEN ;
: MAIN HOME PAUSE-MAIN ; \ only for tools/cross.js
DECIMAL
