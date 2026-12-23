\ gen-areas.fth: the level generator for levels 5-16, what all areas share. Same levels as reference/gen.js,
\ byte for byte. Banks 32-39, one job each, entered through DFFD; the door for the game is DFFA in bank 32,
\ see gen-areas-demo.fth and compiler/gen-areas-bank.js. The mines have a generator of their own, gen.fth;
\ the words the two share are copied out of it by compiler/gen-pick.js. Tables: compiler/gen-areas-tables.js.
\ GML line numbers and names (scrEntityGen ...) are of Spelunky, (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\
\ While a level is made, its cells lie in three planes 44 wide with two rows above, so that columns -1 and 42
\ and rows -2 and -1 are cells like all others (blocks of the border and graves do stand there):
\   6000  KIND, numbers Q_ of the tables: 0 air, 1- softs (the lowest is the one seen), 128- solids
\   6800  LOOK
\   7000  marks: 80 water, 70 which look of water, 8 a creature, 4 a gem inside, 2 more than one thing, 1 near a door
\ Other RAM, all of it free again afterwards: zero page 90-CC, 67BC-67FF, 6F90-6FFF, 7790-7A9F, and in RAM
\ bank 1 (through C000, only from the stub below) offsets 900-17FF: everything that was made, in its order, as
\ two bytes: column + low bits of the class, row + 2 + high bits. Class 0 is a solid, 15 is gone, else a soft.
\ LEVEL HEAD as in gen.fth, and 7EE0-7EED, HEAD2:
\   +0 out: 1 lake, 2 graveyard, 4 black market, 8 its door is here, 10 moai, 20 alien ship, 40 yeti lair, 80 sacrifice pit
\   +1 out: 1 golden door, 2 City of Gold
\   +2 both, what a run remembers: 1 market door made, 2 next level is the black market, 4 moai made, 8 City of Gold
\   +3 out: rows of the level   +4 out: the fifth row of rooms (lake)   +8..D the generator's own
HEX
7EE0 CONSTANT HFLAGS2
7EE1 CONSTANT HFLAGS3
7EE2 CONSTANT HSTATE2
7EE3 CONSTANT HROWS
7EE4 CONSTANT PATH5
6058 CONSTANT KPLANE
6858 CONSTANT LPLANE
7058 CONSTANT MPLANE
67BC CONSTANT WBUF    \ 32 entries on their way to bank 1
6F90 CONSTANT RBUF    \ 32 entries from there
7A50 CONSTANT BUF     \ template of a room, before there are many things
77BC CONSTANT STUB  \ 7790 is a row below the map
785C CONSTANT GLIST
6FD0 CONSTANT WX
6FD1 CONSTANT WBLK
6FD2 CONSTANT RBLK
6FD3 CONSTANT RIDX
6FD4 CONSTANT RLIM
6FD5 CONSTANT ELAST
6FD6 CONSTANT EX
67FC CONSTANT PHASEN   \ these two and PHASES outlive the last phase
67FD CONSTANT BANKNOW
6FD9 CONSTANT BOTTOM   \ the last row
6FDA CONSTANT WASBLK
6FDB CONSTANT WASX
6FDC CONSTANT TEMPLES
6FDD CONSTANT WATERS
6FDE CONSTANT SHOPSET
6FDF CONSTANT TIDX
7EE8 CONSTANT PHASES
6FE8 CONSTANT KALIC
6FE9 CONSTANT KALIR
6FEA CONSTANT DOORC   \ the black market's door
6FEB CONSTANT DOORR
6FEC CONSTANT TRIES2
6FED CONSTANT BROKEN
6FEE CONSTANT TOPS     \ first and last row with a surface of water
6FE3 CONSTANT TOPEND
6FE0 CONSTANT WMASK
6FE1 CONSTANT SMASK
6FE2 CONSTANT FETCHED
7790 CONSTANT MASKS    \ of the blocks of the list: bit 1 << (class & 7) if it had such an entry, not told for class 0
6FEF CONSTANT WASC
6FF0 CONSTANT WASR
6FF1 CONSTANT IDOLS
06CE CONSTANT SHADOW
A7 CONSTANT E0
A8 CONSTANT E1
AC CONSTANT LAKE
AD CONSTANT CEM
AE CONSTANT MKT
AF CONSTANT ABOVE
B0 CONSTANT SK
B9 CONSTANT BOFF
BF CONSTANT WTYPE
C4 CONSTANT MCH
C8 CONSTANT W0
C9 CONSTANT W1
CA CONSTANT GENM
CB CONSTANT FP
\ from KB, LB or MB, which point 89 bytes before the cell
59 CONSTANT SELF
58 CONSTANT LEFT
5A CONSTANT RIGHT
2D CONSTANT ABV
2C CONSTANT ABVL
2E CONSTANT ABVR
1 CONSTANT ABV2
85 CONSTANT BLW
B1 CONSTANT BLW2

\ --- the part that lies in PRG-RAM: changes of the bank at C000, and bank 1 of the RAM behind it ---
CODE CHANCE \ as in gen.fth, but in one piece: a third of all the time goes into rolls
  lda RX+1
  lsr a
  lda RX
  ror a
  eor RX+1
  sta RX+1
  ror a
  eor RX
  sta RX
  eor RX+1
  sta RX+1
  clc
  lda RW
  adc #$87
  sta RW
  lda RW+1
  adc #$64
  sta RW+1
  clc
  lda RX
  adc RW
  sta R
  lda RX+1
  adc RW+1
  sta R+1
  cmp ODDS_HIGH,y
  bcc yes
  bne yes
  lda R
  cmp ODDS_LOW,y
yes: rts
END-CODE
CODE STUBCODE
s: jmp run-s+STUB
  jmp flush-s+STUB
  jmp fetch-s+STUB
  jmp poke-s+STUB
run: lda #0
  sta PHASEN
r: ldy PHASEN
  lda PHASES,y
  beq done
  inc PHASEN
  sta BANKNOW
  sta SHADOW
  sta $5116
  jsr $DFFD
  jmp r-s+STUB
done: lda #$A0
  sta SHADOW
  sta $5116
  rts
flush: lda WBLK
  jsr there-s+STUB
  ldy #63
a0: lda WBUF,y
  sta (FP),y
  dey
  bpl a0
  bmi back
fetch: lda RBLK
  jsr there-s+STUB
  ldy #63
b: lda (FP),y
  sta RBUF,y
  dey
  lda (FP),y
  sta RBUF,y
  dey
  bpl b
  bmi back
poke: lda RBLK      \ entry X of that block is gone
  jsr there-s+STUB
  txa
  tay
  lda (FP),y
  ora #$C0
  sta (FP),y
  iny
  lda (FP),y
  ora #$C0
  sta (FP),y
back: lda BANKNOW
  sta SHADOW
  sta $5116
  rts
there: sta FP+1       \ A = block of 64 bytes, from C900
  lda #0
  lsr FP+1
  ror a
  lsr FP+1
  ror a
  sta FP
  clc
  lda FP+1
  adc #$C9
  sta FP+1
  lda #1
  sta SHADOW
  sta $5116
  rts
e: .byte e-s
END-CODE
CODE WAYS \ which banks an area needs after this one: plan of a room, its cells, inhabitants, edges
  .byte $A2 $A1 $A5 $A7
  .byte $A3 $A1 $A5 $A7
  .byte $A4 $A1 $A6 $A7
  .byte $A4 $A1 $A6 $A7
END-CODE
CODE DOOR \ the game comes in here: LEVEL HEAD is filled in, bank 32 is at C000 and in 06CE. X stays
  ldy #WAYS-STUBCODE-1
l: lda STUBCODE,y
  sta STUB,y
  dey
  cpy #$FF
  bne l
  lda #$A0
  sta PHASES
  iny
  sty PHASES+5
  lda HLEVEL         \ 5-8, 9-12, 13-15, 16
  sec
  sbc #5
  lsr a
  lsr a
  ldy HLEVEL
  cpy #16
  bne a1
  lda #3
a1: asl a
  asl a
  tay
  lda WAYS,y
  sta PHASES+1
  lda WAYS+1,y
  sta PHASES+2
  lda WAYS+2,y
  sta PHASES+3
  lda WAYS+3,y
  sta PHASES+4
  jmp STUB
END-CODE

\ --- pointers ---
CODE ROWLO
  .rep 45
  .byte <KPLANE-177+I*44
  .end
END-CODE
CODE ROWHI
  .rep 45
  .byte >KPLANE-177+I*44
  .end
END-CODE
CODE AIM \ point at COL, ROW; the low bytes of the three are the same. X stays
  ldy ROW
  iny
  iny
  clc
  lda ROWLO,y
  adc COL
  sta KB
  sta LB
  sta MB
  lda ROWHI,y
  adc #0
  sta KB+1
  adc #8             \ carry is clear
  sta LB+1
  adc #8
  sta MB+1
  rts
END-CODE
CODE SHIFT \ A = cells ahead
  clc
  adc KB
  sta KB
  sta LB
  sta MB
  bcc out
  inc KB+1
  inc LB+1
  inc MB+1
out: rts
END-CODE
CODE DOWN
  inc ROW
  lda #44
  jmp SHIFT
END-CODE
CODE UP
  dec ROW
  jmp AIM
END-CODE

\ --- the list of what was made ---
CODE CODED \ A = class: E0, E1 for COL, ROW
  lsr a
  ror E0
  lsr a
  ror E0
  lsr a
  ror E1
  lsr a
  ror E1
  lda E0
  and #$C0
  ora COL
  sta E0
  ldy ROW
  iny
  iny
  sty T
  lda E1
  and #$C0
  ora T
  sta E1
  rts
END-CODE
CODE BITS
  .byte 0 2 4 8 16 32 64 128 1 2 4 8 16 32 64 128
END-CODE
CODE ENTRY \ A = class; X stays
  tay
  bne soft
  ldy WX
  lda COL
  sta WBUF,y
  iny
  clc
  lda ROW
  adc #2
  jmp both
soft: pha
  lda BITS,y
  ldy WBLK
  ora MASKS,y
  sta MASKS,y
  pla
  jsr CODED
  ldy WX
  lda E0
  sta WBUF,y
  iny
  lda E1
both: sta WBUF,y
  iny
  cpy #64
  bne out
  jsr STUB+3
  inc WBLK
  ldy #0
out: sty WX
  rts
END-CODE
CODE GONE \ entry RIDX of block RBLK
  ldx RIDX
  lda RBLK
  cmp WBLK
  bne a1
  lda #$FF           \ it may still be written again from here
  sta WBUF,x
  sta WBUF+1,x
a1: jmp STUB+9
END-CODE
CODE VISIT
  jmp (VEC)
END-CODE
CODE EACH \ A = class; VEC gets each of them that there is now, in their order. It may use X
  tay
  ldx BITS,y
  stx WMASK
  lsr a
  ror W0
  lsr a
  ror W0
  lsr a
  ror W1
  lsr a
  ror W1
  lda W0
  and #$C0
  sta W0
  lda W1
  and #$C0
  sta W1
  jsr STUB+3
  lda WBLK
  sta ELAST
  lda WX
  sta EX
  lda #0
  sta RBLK
block: lda RBLK
  cmp ELAST
  bcc full
  bne out
  lda EX
  bne some
out: rts
full: lda #64
some: sta RLIM
  lda WMASK
  beq all
  ldy RBLK
  and MASKS,y
  beq skip
all: jsr STUB+6
  ldx #0
l: lda RBUF,x
  eor W0
  cmp #64
  bcs next
  sta COL
  lda RBUF+1,x
  eor W1
  cmp #64
  bcs next
  tay                \ as AIM does
  sbc #1             \ carry is clear: less 2
  sta ROW
  clc
  lda ROWLO,y
  adc COL
  sta KB
  sta LB
  sta MB
  lda ROWHI,y
  adc #0
  sta KB+1
  adc #8
  sta LB+1
  adc #8
  sta MB+1
  stx RIDX
  jsr VISIT
  ldx RIDX
next: inx
  inx
  cpx RLIM
  bne l
skip: inc RBLK
  bne block
END-CODE
CODE EACHTEMPLE \ as EACH with class 0, but only blocks of the list that have temple walls
  lda #2
  sta WMASK
  lda #0
  jmp EACH+7
END-CODE
CODE SEEK \ A = class, at COL, ROW: carry set if there is one. X stays. If Y = 1 it is gone then
  sty T2
  tay
  lda BITS,y
  sta SMASK
  tya
  jsr CODED
  stx WASX
  lda RBLK
  sta WASBLK
  lda RIDX
  sta TIDX
  lda #0
  sta RBLK
  sta FETCHED
b: lda SMASK
  beq look
  ldy RBLK
  and MASKS,y
  beq skip
look: lda FETCHED
  bne a4
  jsr STUB+3
  inc FETCHED
a4: jsr STUB+6
  ldx #0
l: lda RBLK
  cmp WBLK
  bne a1
  cpx WX
  beq none
a1: lda RBUF,x
  cmp E0
  bne next
  lda RBUF+1,x
  cmp E1
  beq found
next: inx
  inx
  cpx #64
  bne l
skip: inc RBLK
  lda RBLK
  cmp WBLK
  bcc b
  beq b
none: clc
  bcc end
found: lda T2
  beq a2
  stx RIDX
  jsr GONE
a2: sec
end: php
  lda WASBLK
  sta RBLK
  lda TIDX
  sta RIDX
  lda FETCHED
  beq a3
  jsr STUB+6
a3: ldx WASX
  plp
  rts
END-CODE

\ --- cells ---
CODE SOLIDPUT \ A = number, X = look; here
  sta TK
  lda #0
  jsr ENTRY
  ldy #SELF
  lda (KB),y
  beq set
  cmp #Q_water
  bne more
  ldy TK             \ water behind it: most kinds say so themselves
  lda WET,y
  cmp DRY,y
  bne set
more: ldy #SELF
  lda (MB),y
  ora #2
  sta (MB),y
set: ldy #SELF
  lda TK
  sta (KB),y
  txa
  sta (LB),y
  rts
END-CODE
CODE SOFTPUT \ A = number, X = look; here, behind a solid or a soft that comes first
  sta TK
  jsr ENTRY
  lda TK
  cmp #Q_water
  bne a1
  sta WATERS
  ldy #SELF
  lda (MB),y
  ora #$80
  sta (MB),y
a1: ldy #SELF
  lda (KB),y
  beq set
  bmi more
  cmp #Q_water
  bne a2
  ldy TK
  cpy #Q_web
  beq set
a2: tay
  lda RANK,y
  ldy TK
  cmp RANK,y
  beq more
  bcc more
  jsr more
set: ldy #SELF
  lda TK
  sta (KB),y
  txa
  sta (LB),y
  rts
more: ldy #SELF
  lda (MB),y
  ora #2
  sta (MB),y
  rts
END-CODE
CODE WEBUP \ on the cell above
  jsr UP
  lda #Q_web
  ldx #L_sWeb
  jsr SOFTPUT
  jmp DOWN
END-CODE

\ --- things ---
CODE PUTAT \ A = type, Y = row. EXTRA is 0 again; X stays. Nothing outside the map
  cpy #$80
  bcs no
  sty T
  ldy COL
  cpy #42
  bcs no
  ldy LISTP+1
  cpy #$7A
  bcc go
  ldy LISTP
  cpy #$98
  bcs no             \ the list is full
go: ldy #0
  sta (LISTP),y
  iny
  lda COL
  sta (LISTP),y
  iny
  lda T
  sta (LISTP),y
  iny
  lda EXTRA
  sta (LISTP),y
  clc
  lda LISTP
  adc #4
  sta LISTP
  bcc no
  inc LISTP+1
no: lda #0
  sta EXTRA
  rts
END-CODE
CODE PUT
  ldy ROW
  jmp PUTAT
END-CODE
CODE PUTABOVE
  ldy ROW
  dey
  jmp PUTAT
END-CODE
CODE BEAST \ A = type, Y = SELF, ABV or BLW: a creature there
  pha
  lda (MB),y
  ora #8
  sta (MB),y
  pla
  cpy #SELF
  beq here
  bcc PUTABOVE
  ldy ROW
  iny
  jmp PUTAT
here: jmp PUT
END-CODE
CODE FACING \ EXTRA = 0 left, 1 right
  pha
  lda #2
  jsr ROLLN
  sta EXTRA
  pla
  rts
END-CODE

\ --- walls with gold or a gem in them: create events of oLush, oTemple, oDark ---
CODE WALLPUT \ A = number, Y = 0 or 3: the first or second sort of wall
  sty WTYPE
  ldx WALL_LOOK,y
  jsr SOLIDPUT
  jsr ROLL
  ldy #GOLD
  jsr BELOW
  bcc gold
  lda R+1
  ldy #GOLDBIG
  jsr BELOW
  bcc big
  lda ROW
  cmp BOTTOM
  bcs out
  ldy WTYPE
  lda WALL_ODDS,y
  tay
  jsr CHANCE
  lda #T_sapphireBigCenter
  bcc gem
  iny
  jsr CHANCE
  lda #T_emeraldBigCenter
  bcc gem
  iny
  jsr CHANCE
  lda #T_rubyBigCenter
  bcc gem
  iny
  jsr CHANCE
  bcs out
  lda #19
  jsr ROLLN
  tay
  lda BURIED,y
  jmp PUT
gem: pha
  ldy #SELF
  lda (MB),y
  ora #4
  sta (MB),y
  pla
  jmp PUT
big: ldy WTYPE
  lda WALL_LOOK+2,y
  bne set
gold: ldy WTYPE
  lda WALL_LOOK+1,y
set: ldy #SELF
  sta (LB),y
out: rts
END-CODE

\ --- pictures ---
CODE PIC \ Y = picture, its corner here: where no kind is and nothing nearer hangs. Uses TK TL T2 PN
  lda COL
  sta WASC
  lda ROW
  sta WASR
  lda PICS,y
  sta TL
  lda PICS+1,y
  sta T2
  lda PICS+2,y
  sta PN
  iny
  iny
  iny
  tya
  tax
r: lda TL
  sta TK
  lda ROW
  bmi above
  ldy #SELF
c: lda (KB),y
  bne skip
  sty T
  lda (LB),y
  tay
  lda PN
  cmp NEARER,y
  bcc behind
  ldy T
  lda PICS,x
  sta (LB),y
behind: ldy T
skip: iny
  inx
  dec TK
  bne c
next: jsr DOWN
  dec T2
  bne r
  lda WASC
  sta COL
  lda WASR
  sta ROW
  jmp AIM
above: txa
  clc
  adc TL
  tax
  bne next
END-CODE

\ --- start of a level, in bank 32 ---
CODE SEEDED
  lda #0
  ldy #$2C           \ A1-CC
z: sta $00A0,y
  dey
  bne z
  sta WX
  sta WBLK
  sta TEMPLES
  sta WATERS
  sta SHOPSET
  sta BROKEN
  sta IDOLS
  sta TOPEND
  sta HFLAGS2
  sta HFLAGS3
  sta HFLAGS
  sta HSHOP
  ldy #3
f: sta PATH5,y
  dey
  bpl f
  ldy #15
p: sta PATH,y
  dey
  bpl p
  ldy #43
m: sta MASKS,y
  dey
  bpl m
  lda #$FF
  sta TOPS
  sta KALIR
  sta DOORC
  sta DOORR
  lda HLEVEL
  sta LEVEL
  sta $5205
  lda #$37           \ x = low word ^ level * 9E37
  sta $5206
  lda $5205
  eor HEAD
  sta RX
  lda $5206
  sta T
  lda #$9E
  sta $5206
  clc
  lda $5205
  adc T
  eor HEAD+1
  sta RX+1
  ora RX
  bne a1
  inc RX
a1: lda HEAD+2
  sta RW
  lda HEAD+3
  sta RW+1
  lda #<GLIST
  sta LISTP
  lda #>GLIST
  sta LISTP+1
  rts
END-CODE
CODE PLANES \ empty cells, the wall behind them. X stays
  stx SAVEX
  ldy #0
  tya
c:
  .rep 7
  sta $6000+I*256,y
  sta $7000+I*256,y
  .end
  iny
  bne c
  ldy #$BC
d: sta $66FF,y
  dey
  bne d
  ldy #$BC
m: sta $76FF,y
  dey
  bne m
  sty ROW
  sty COL
  jsr AIM
r: lda ROW
  and #3
  asl a
  asl a
  tax
  lda CAVE+0,x
  ldy #SELF+0
w0: sta (LB),y
  iny
  iny
  iny
  iny
  cpy #SELF+42
  bcc w0
  lda CAVE+1,x
  ldy #SELF+1
w1: sta (LB),y
  iny
  iny
  iny
  iny
  cpy #SELF+42
  bcc w1
  lda CAVE+2,x
  ldy #SELF+2
w2: sta (LB),y
  iny
  iny
  iny
  iny
  cpy #SELF+42
  bcc w2
  lda CAVE+3,x
  ldy #SELF+3
w3: sta (LB),y
  iny
  iny
  iny
  iny
  cpy #SELF+42
  bcc w3
  jsr DOWN
  lda ROW
  cmp HROWS
  bcc r
  ldx SAVEX
  rts
END-CODE
CODE ROOMCOL \ the column of rooms of COL (scrGetRoomX)
  .byte 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 2 2 2 2 2 2 2 2 2 2 3 3 3 3 3 3 3 3 3 3 3 3
END-CODE
CODE ROOMROW \ 4 times the row of rooms of ROW + 2 (scrGetRoomY)
  .byte 0 0 0 0 0 0 0 0 0 0 0 4 4 4 4 4 4 4 4 8 8 8 8 8 8 8 8 12 12 12 12 12 12 12 12
  .byte 16 16 16 16 16 16 16 16 16 16
END-CODE
CODE INSHOP \ carry set if this cell is in a shop
  ldy ROW
  iny
  iny
  lda ROOMROW,y
  cmp #16
  bcs no
  ldy COL
  adc ROOMCOL,y
  tay
  lda PATH,y
  cmp #4
  beq yes
  cmp #5
  beq yes
no: clc
  rts
yes: sec
  rts
END-CODE

\ --- rooms ---
CODE OPENROOM \ before the first cell of room RMX, RMY
  lda RMX
  asl a
  asl a
  adc RMX
  asl a
  sta COL
  adc #10
  sta COLEND
  lda RMY
  asl a
  asl a
  asl a
  adc #1
  sta ROW
  lda #$FF
  sta CELLNR
  jsr AIM
  lda RMY
  asl a
  asl a
  ora RMX
  tay
  cmp #16
  bcs fifth
  lda PATH,y
  sta PTYPE
  rts
fifth: lda PATH5-16,y
  sta PTYPE
  rts
END-CODE
CODE NEXTCELL \ carry set: the room is done
  inc CELLNR
  lda CELLNR
  cmp #80
  bcs out
  lda COL
  cmp COLEND
  bcs row
  inc COL
  lda #1
  jsr SHIFT
  clc
out: rts
row: sbc #9
  sta COL
  inc ROW
  lda #35
  jsr SHIFT
  clc
  rts
END-CODE
CODE SPREAD \ one template from SRCP to BUF; SRCP moves on
  ldx #0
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
  dec T
  bpl r
  cpx #80
  bcc l
  rts
byte: ldy #0
  lda (SRCP),y
  inc SRCP
  bne a1
  inc SRCP+1
a1: rts
END-CODE
CODE UNPACK ( set n -- version? ) \ if a template has two versions, both are read by SECOND
  stx SAVEX
  ldy 2,x
  clc
  lda SETBASE,y
  adc 0,x
  tay
  lda ROOMS,y
  sta SRCP
  lda ROOMS+ROOMSHIGH,y
  ldy #0
  cmp #$C0
  bcs one
  adc #$20
  iny
one: sta SRCP+1
  sty TK
  jsr SPREAD
  ldx SAVEX
  inx
  inx
  lda TK
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE SECOND \ take the second version
  stx SAVEX
  jsr SPREAD
  ldx SAVEX
  rts
END-CODE
CODE PATCHAT \ A = number of the patch, from 0; Y = its mark; X = its corner in BUF
  sta $5205
  lda PATCH_SIZE,y
  sta $5206
  tya                \ the market has its own
  ldy MKT
  beq a1
  clc
  adc #PATCHKINDS
a1: tay
  clc
  lda $5205
  adc PATCH_LOW,y
  sta SRCP
  lda $5206
  adc PATCH_HIGH,y
  sta SRCP+1
  stx CELLNR
  ldy #0
c: lda (SRCP),y
  sta BUF,x
  inx
  iny
  cpy TL             \ TL = cells
  beq out
  tya
r: cmp #5
  beq row
  bcc c
  sbc #5
  bcs r
row: txa
  adc #4             \ carry is set
  tax
  bne c
out: ldx CELLNR
  rts
END-CODE

\ --- the last part, in bank 39 ---
CODE COVERUP \ A = look of a plant for offset Y: only where nothing is
  sta T
  lda (KB),y
  bne out
  lda T
  sta (LB),y
out: rts
END-CODE
CODE TOPROWS \ scrCheckWaterTop: the surface runs on to both sides, also under rock
  lda TOPS
  bmi out
  sta ROW
  lda #1
  sta COL
  jsr AIM
r: ldy #SELF
a0: lda (MB),y
  bpl next
  and #$70
  cmp #$10
  bne next
  sty T
a1: iny
  jsr one
  bcs a1
  ldy T
a2: dey
  jsr one
  bcs a2
  ldy T
next: iny
  cpy #SELF+40
  bne a0
  jsr DOWN
  lda TOPEND
  cmp ROW
  bcs r
out: rts
one: clc             \ carry set if it was water and not yet a surface
  lda (MB),y
  bpl end
  and #$70
  cmp #$10
  beq no
  lda (MB),y
  and #$8F
  ora #$10
  sta (MB),y
  sec
end: rts
no: clc
  rts
END-CODE
CODE SPECKS \ scrInitLevel 250-303: 20 pictures of 2x2 cells
  stx SAVEX
  lda #20
  sta CELLNR
l: ldy #SPECKODDS
  jsr CHANCE
  lda #0
  bcs a1
  lda #14
a1: sta VEC
  lda #2
  jsr ROLLN
  cmp #0
  beq a2
  lda #7
a2: clc
  adc VEC
  sta VEC
  lda #42
  jsr ROLLN
  clc
  adc #1
  sta COL
  lda #33
  jsr ROLLN
  clc
  adc #1
  sta ROW
  jsr AIM
  ldy VEC
  jsr PIC
  dec CELLNR
  bne l
  lda KALIR          \ two cells of this one look like bare wall
  bmi out
  sta ROW
  lda KALIC
  sta COL
  jsr AIM
  ldy #P_KALI
  jsr PIC
out: ldx SAVEX
  rts
END-CODE
CODE FLARES \ a dark level starts with a box of them
  lda DARK
  beq out
  lda HSTART
  sta COL
  lda HSTART+1
  sta ROW
  jsr AIM
  ldy #LEFT
  lda (KB),y
  bpl left
  ldy #RIGHT
  lda (KB),y
  bmi put
  inc COL
  bne put
left: dec COL
put: lda #T_flareCrate
  jmp PUT
out: rts
END-CODE
CODE SIFT \ the list without treasure in what nothing breaks
  stx SAVEX
  lda LISTP
  sta VEC
  lda LISTP+1
  sta VEC+1
  lda #<GLIST
  sta SRCP
  sta LISTP
  lda #>GLIST
  sta SRCP+1
  sta LISTP+1
l: lda SRCP
  cmp VEC
  bne go
  lda SRCP+1
  cmp VEC+1
  beq out
go: ldy #3
  lda (SRCP),y
  sta EXTRA
  dey
  lda (SRCP),y
  sta ROW
  dey
  lda (SRCP),y
  sta COL
  dey
  lda (SRCP),y
  tax
  lda TREASURE,x
  beq keep
  jsr AIM
  ldy #SELF
  lda (KB),y
  tay
  lda DRY,y
  cmp #K_border
  beq drop
keep: txa
  jsr PUT
drop: clc
  lda SRCP
  adc #4
  sta SRCP
  bcc l
  inc SRCP+1
  bne l
out: ldx SAVEX
  rts
END-CODE
CODE KINDS \ from Q_ numbers to those of kinds.js; water gets its look
  stx SAVEX
  lda #0
  sta ROW
  sta COL
  jsr AIM
r: ldy #SELF
c: lda (KB),y
  beq next
  tax
  lda (MB),y
  bmi wet
  lda DRY,x
  sta (KB),y
next: iny
  cpy #SELF+42
  bne c
  jsr DOWN
  lda ROW
  cmp HROWS
  bcc r
  ldx SAVEX
  rts
wet: lda WET,x
  sta (KB),y
  cmp #K_water
  bne next
  lda (MB),y
  lsr a
  lsr a
  lsr a
  lsr a
  and #7
  tax
  lda WATER_LOOK,x
  sta (LB),y
  dex
  bne next
  lda #K_waterTop
  sta (KB),y
  bne next
END-CODE
CODE SHARED \ what else is in a cell goes to the end of the list: hiddenCell. After KINDS
  stx SAVEX
  ldy #43            \ in which rows are such cells?
  lda #0
  sta TIDX
z: sta MASKS,y
  dey
  bpl z
  sta ROW
  sta COL
  jsr AIM
r: ldy #SELF+41
c: lda (MB),y
  and #2
  bne has
c2: dey
  cpy #SELF
  bcs c
  jsr DOWN
  lda ROW
  cmp HROWS
  bcc r
  lda TIDX
  bne some
  ldx SAVEX
  rts
has: ldx ROW
  sta MASKS+2,x
  sta TIDX
  bne c2
some: lda #0
  sta TIDX
  sta VEC            \ first all entries of such cells to WBUF
  jsr STUB+3
  lda #0
  sta RBLK
b: jsr STUB+6
  ldx #0
l: lda RBLK
  cmp WBLK
  bne a1
  cpx WX
  beq all
a1: lda RBUF,x
  and RBUF+1,x
  cmp #$C0
  bcs next
  lda RBUF+1,x
  and #$3F
  tay
  lda MASKS,y
  beq next
  dey
  dey
  sty ROW
  lda RBUF,x
  and #$3F
  sta COL
  jsr AIM
  ldy #SELF
  lda (MB),y
  and #2
  beq next
  ldy VEC
  cpy #64
  bcs next
  lda RBUF,x
  sta WBUF,y
  iny
  lda RBUF+1,x
  sta WBUF,y
  iny
  sty VEC
next: inx
  inx
  cpx #64
  bne l
  inc RBLK
  lda RBLK
  cmp WBLK
  bcc b
  beq b
all: lda TIDX         \ the one at TIDX joins those before it in its cell
  cmp VEC
  bcs out
  lda #0
  sta TK             \ TK = the one seen so far, FF a solid, 0 none
  tax
k: lda WBUF,x
  ldy TIDX
  eor WBUF,y
  and #$3F
  bne other
  lda WBUF+1,x
  eor WBUF+1,y
  and #$3F
  bne other
  lda WBUF,x         \ class
  asl a
  rol T
  asl a
  rol T
  lda WBUF+1,x
  asl a
  rol T2
  asl a
  rol T2
  lda T2
  and #3
  asl a
  asl a
  sta T2
  lda T
  and #3
  ora T2
  sta TL             \ the new one
  ldy TK
  bne have
  jsr seen
  jmp other
have: bmi lose       \ a solid wins
  cmp #0
  beq win
  tay
  lda RANK,y
  ldy TK
  cmp RANK,y
  bcs lose
win: ldy TK
  jsr seen
  sty TL             \ the old one is the hidden one
lose: cpx TIDX
  bne other
  jsr hide
other: inx
  inx
  cpx TIDX
  bcc k
  beq k
  inc TIDX
  inc TIDX
  bne all
out: ldx SAVEX
  rts
seen: lda TL
  bne a2
  lda #$FF
a2: sta TK
  rts
hide: ldy TL
  beq no             \ a solid in a solid: never seen
  lda WBUF,x
  and #$3F
  cmp #42
  bcs no
  sta COL
  lda WBUF+1,x
  and #$3F
  sbc #1             \ carry is clear
  sta ROW
  bmi no
  jsr AIM
  ldy TL
  lda DRY,y
  cpy #Q_water
  bne a3
  ldy #SELF
  lda (KB),y         \ water behind water or behind a wet kind is known
  sec
  sbc #K_water
  cmp #WETKINDS
  bcc no
  lda (MB),y
  and #$70
  cmp #$10
  beq a4
  lda #K_water
  bne a3
a4: lda #K_waterTop
a3: sta EXTRA
  ldy #SELF
  cmp (KB),y
  beq same
  lda #T_hiddenCell
  jmp PUT
same: lda #0
  sta EXTRA
no: rts
END-CODE
CODE PLACED \ the finished level to where the contract wants it
  stx SAVEX
  ldy #3
  lda #0
z: sta (LISTP),y
  dey
  bpl z
  lda #<KPLANE       \ KIND: from 44 to 42 columns, down
  sta SRCP
  lda #>KPLANE
  sta SRCP+1
  lda #0
  sta VEC
  lda #$60
  sta VEC+1
  ldx HROWS
k: ldy #41
k1: lda (SRCP),y
  sta (VEC),y
  dey
  bpl k1
  clc
  lda SRCP
  adc #44
  sta SRCP
  bcc a1
  inc SRCP+1
  clc
a1: lda VEC
  adc #42
  sta VEC
  bcc a2
  inc VEC+1
a2: dex
  bne k
  sec                \ LOOK: up, so the last row first
  lda HROWS
  sbc #1
  tax
  sta $5205
  lda #44
  sta $5206
  clc
  lda $5205
  adc #<LPLANE
  sta SRCP
  lda $5206
  adc #>LPLANE
  sta SRCP+1
  stx $5205
  lda #42
  sta $5206
  clc
  lda $5205
  adc #$10
  sta VEC
  lda $5206
  adc #$69
  sta VEC+1
l: ldy #41
l1: lda (SRCP),y
  sta (VEC),y
  dey
  bpl l1
  sec
  lda SRCP
  sbc #44
  sta SRCP
  bcs a3
  dec SRCP+1
  sec
a3: lda VEC
  sbc #42
  sta VEC
  bcs a4
  dec VEC+1
a4: dex
  bpl l
  ldy #0             \ the list
t:
  .rep 3
  lda GLIST+I*256,y
  sta $7220+I*256,y
  .end
  iny
  bne t
  ldx SAVEX
  rts
END-CODE
DECIMAL
