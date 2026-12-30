\ gen-areas.fth: the level generator for levels 5-16, what all areas share. Same levels as reference/gen.js,
\ byte for byte. Banks 32-39, one job each, entered through DFFD; the door for the game is DFFA in bank 32,
\ see gen-areas-demo.fth and compiler/gen-areas-bank.js. The mines have a generator of their own, gen.fth;
\ gen-base.fth and gen-rules.fth are for both. Tables: compiler/gen-areas-tables.js.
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
6058 CONSTANT KPLANE
6858 CONSTANT LPLANE
7058 CONSTANT MPLANE
67BC CONSTANT WBUF    \ 32 entries on their way to bank 1
6F90 CONSTANT RBUF    \ 32 entries from there
7A50 CONSTANT BUF     \ template of a room, before there are many things
77BC CONSTANT STUB  \ 7790 is a row below the map
785C CONSTANT GLIST
7A98 CONSTANT LISTEND
2A CONSTANT THINGCOLS
6FF2 CONSTANT GENM     \ the first two of these are the ice's and the temple's as well
6FF3 CONSTANT MCH
6FD0 CONSTANT WX
6FD1 CONSTANT WBLK
6FD2 CONSTANT RBLK
6FD3 CONSTANT RIDX
6FD4 CONSTANT RLIM
6FD5 CONSTANT ELAST
6FD6 CONSTANT EX
7EED CONSTANT PHASEN   \ this one and PHASES outlive the last phase, of Olmec too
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
6FE4 CONSTANT AREANR   \ 0 jungle, 1 ice, 2 temple, 3 Olmec
6FE5 CONSTANT MOAIC    \ the exit behind the moai
6FE6 CONSTANT MOAIR
6FE7 CONSTANT AOFF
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
6FF5 CONSTANT ABOVE
6FF6 CONSTANT SK
6FF8 CONSTANT KEPTX    \ X of GIVEN
6FF7 CONSTANT LETTER   \ of the template
C8 CONSTANT W0
C9 CONSTANT W1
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
86 CONSTANT BLWR
23 CONSTANT ROWSTEP   \ from the last cell of a row of a room to the first of the next

\ --- the part that lies in PRG-RAM: changes of the bank at C000, and bank 1 of the RAM behind it ---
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
CODE WAYS \ which banks an area needs after this one: plan of a room, its cells, all the rest
  .byte $A2 $A1 $A5
  .byte $A2 $A3 $A6
  .byte $A2 $A4 $A7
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
  sty PHASES+4
  lda HLEVEL         \ 5-8, 9-12, 13-15, 16
  cmp #16
  beq olmec
  sec
  sbc #5
  lsr a
  lsr a
  sta T
  asl a
  adc T
  tay
  lda WAYS,y
  sta PHASES+1
  lda WAYS+1,y
  sta PHASES+2
  lda WAYS+2,y
  sta PHASES+3
  jmp STUB
olmec: lda #$A6    \ gen-olmec.fth, and the way between its two parts
  sta PHASES
  sta PHASES+2
  lda #$A0
  sta PHASES+1
  sty PHASES+3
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
CODE STEP \ one cell to the right
  inc COL
  lda #1
  jmp SHIFT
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
CODE EACHSOME \ as EACH with class 0, but only blocks of the list that have the mark A
  sta WMASK
  lda #0
  jmp EACH+7
END-CODE
CODE GIVEN ( xt n -- ) \ to VEC and A, and X is kept for later
  clc
  lda 2,x
  adc #2
  sta VEC
  lda 3,x
  adc #0
  sta VEC+1
  lda 0,x
  inx
  inx
  inx
  inx
  stx KEPTX
  rts
END-CODE
CODE EACH-OF ( xt class -- ) \ it is called for each cell with that class
  jsr GIVEN
  jsr EACH
  ldx KEPTX
  rts
END-CODE
CODE EACH-MARKED ( xt mark -- ) \ for each solid in those blocks of the list
  jsr GIVEN
  jsr EACHSOME
  ldx KEPTX
  rts
END-CODE
CODE SEEK \ A = class, at COL, ROW: carry set if there is one. X stays. If Y = 1 it is gone then
  sty TW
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
found: lda TW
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
CODE SETCELL \ TK = number, P0 = look
  ldy #SELF
  lda TK
  sta (KB),y
  lda P0
  sta (LB),y
  rts
END-CODE
CODE SOLIDPUT \ A = number, P0 = look; here
  sta TK
  lda #0
  jsr ENTRY
  ldy #SELF
  lda (KB),y
  beq SETCELL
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
set: jmp SETCELL
END-CODE
CODE SOFTPUT \ A = number, P0 = look; here, behind a solid or a soft that comes first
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
  beq SETCELL
  bmi more
  cmp #Q_water
  bne a2
  ldy TK
  cpy #Q_web
  beq SETCELL
a2: tay
  lda RANK,y
  ldy TK
  cmp RANK,y
  beq more
  bcc more
  jsr more
  jmp SETCELL
more: ldy #SELF
  lda (MB),y
  ora #2
  sta (MB),y
  rts
END-CODE
CODE SOLIDX \ the same two with the look in X, for assembly
  stx P0
  jmp SOLIDPUT
END-CODE
CODE SOFTX
  stx P0
  jmp SOFTPUT
END-CODE
CODE BREAKS \ zero flag: the solid block here is one that nothing breaks
  ldy #SELF
  lda (KB),y
  tay
  cpy #Q_rubyB
  beq out
  lda DRY,y
  cmp #K_border
out: rts
END-CODE

\ --- things ---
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
  jsr BELOW
  sta EXTRA
  pla
  rts
END-CODE


\ --- pictures ---
CODE PIC \ Y = picture, its corner here: where no kind is and nothing nearer hangs. Uses TK TL TW PN
  lda COL
  sta WASC
  lda ROW
  sta WASR
  lda PICS,y
  sta TL
  lda PICS+1,y
  sta TW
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
  dec TW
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
  sta GENM
  sta MCH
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
  sta MOAIR
  jsr SEED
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
  ora AOFF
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

\ --- the last part of a level ---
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
  jsr BELOW
  cmp #0
  beq a2
  lda #7
a2: clc
  adc VEC
  sta VEC
  lda #42
  jsr BELOW
  clc
  adc #1
  sta COL
  lda #33
  jsr BELOW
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
  lda (MB),y
  and #SPURT
  beq calm
  lda #K_lavaSpurt
  bne wave
calm: lda #K_waterTop
wave: sta (KB),y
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
  rol TW
  asl a
  rol TW
  lda TW
  and #3
  asl a
  asl a
  sta TW
  lda T
  and #3
  ora TW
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
a4: lda (MB),y
  and #SPURT
  beq a5
  lda #K_lavaSpurt
  bne a3
a5: lda #K_waterTop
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
