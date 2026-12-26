\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-smash.fth: PRG bank 53, the smash traps of levels 13-15. strikes, smash, lift in reference/area-temple.js, objects/oSmashTrap.gml.
\ Linked against the game by compiler/area-traps.js, which makes the constants TR_ and K_ and the names of the game.
\ A trap that has not moved yet is its cell. From its first move on it is a block of H_BLOCKS behind the LOOSE ones, where nothing but this file moves it:
\   BSTAT 1, a sprite. BFALL 40, 41 = lit: bit 6 is what blasts and mattock look for. BOLDX bits 0-1 and 2-3: half pixels beyond x and y, 0, 1 or 3 = -1;
\   bits 4-7: speed in half pixels. BCOL bits 0-1: way, 0 right, 1 down, 2 left, 3 up; 4 attacks, 8 sinks, 10 has struck. BUNDER: steps to wait, or how
\   deep it sank. BROW: its number in the list. So BLOCK-OUT and all others that close the gap of a block move everything along.
HEX
6860 CONSTANT TR_COL   \ traps that rest, FF = none (any more). HF_LIST of hero-later.fth in the ice caves
6870 CONSTANT TR_ROW
6880 CONSTANT TR_DIR   \ way; 40 lava behind it, 80 lit
6892 CONSTANT TR_C0    \ of TR_LIFTS
6893 CONSTANT TR_C1
6894 CONSTANT TR_R0
6895 CONSTANT TR_R1
6896 CONSTANT TR_HC     \ the cell in which he stands
6897 CONSTANT TR_HR
6898 CONSTANT TR_COUNT   \ traps that the level has had
689A CONSTANT TR_HERO    \ two words, hero coordinates in half pixels
689E CONSTANT TR_VIEW    \ two words, active view's first origin minus one, in half pixels
7018 CONSTANT TR_MEPOCH  \ after MOBS-NEW: CREATURE_EPOCH at the last adoption
7030 CONSTANT TR_MORDER
70D8 CONSTANT TR_MCOUNT
68A3 CONSTANT TR_LORDS   \ matching slots for the current round of trap moves
68B3 CONSTANT TR_NLORD   \ FF to list, FE to scan when more than 16
00 CONSTANT TX         \ place in half pixels, words; TY = TX + 2
02 CONSTANT TY
04 CONSTANT TL         \ a box, first and last pixels: left, top, right, bottom
06 CONSTANT TT
08 CONSTANT TR
0A CONSTANT TB
0C CONSTANT TN         \ number of the trap
0D CONSTANT TE         \ its block, FF = rests
0E CONSTANT TS         \ BCOL
0F CONSTANT TV         \ speed
10 CONSTANT TK         \ something is on its side
11 CONSTANT TMOVED
12 CONSTANT TO         \ the old place
16 CONSTANT TA
17 CONSTANT TC0
18 CONSTANT TC1
19 CONSTANT TW
1A CONSTANT TDX        \ in half pixels from the trap to him, words
1C CONSTANT TDY
1E CONSTANT TSTACK
1F CONSTANT TLIST      \ remaining slots in TR_LORD
CODE TR_THING \ GX = column, GX+1 = row, PTR = a thing: carry set, A = what its cell hides, or carry clear, none
  lda #<THINGS
  sta PTR
  lda #>THINGS
  sta PTR+1
thing: ldy #0
  lda (PTR),y
  beq none
  cmp #TR_HIDDEN
  bne next
  iny
  lda (PTR),y
  cmp GX
  bne next
  iny
  lda (PTR),y
  cmp GX+1
  bne next
  iny
  lda (PTR),y
  sec
  rts
next: clc
  lda PTR
  adc #4
  sta PTR
  bcc thing
  inc PTR+1
  bne thing
none: clc
  rts
END-CODE
CODE TR_INIT \ a new level
  ldx #15
  lda #$FF
l: sta TR_COL,x
  dex
  bpl l
  ldx #0
  lda #<THINGS
  sta PTR
  lda #>THINGS
  sta PTR+1
thing: ldy #0
  lda (PTR),y
  beq behind
  cmp #TR_SMASH
  beq dark
  cmp #TR_SMASHLIT
  bne next
  lda #$80
  bne have
dark: lda #0
have: ldy #3
  ora (PTR),y
  sta TR_DIR,x
  dey
  lda (PTR),y
  sta TR_ROW,x
  dey
  lda (PTR),y
  sta TR_COL,x
  inx
  cpx #16
  bcs behind
next: clc
  lda PTR
  adc #4
  sta PTR
  bcc thing
  inc PTR+1
  bne thing
behind: stx TR_COUNT
lava: dex
  bmi done
  lda TR_COL,x
  sta GX
  lda TR_ROW,x
  sta GX+1
  jsr TR_THING
  bcc lava
  tay
  lda TR_LIQUID,y
  beq lava
  lda TR_DIR,x
  ora #$40
  sta TR_DIR,x
  bne lava
done: rts
END-CODE
CODE TR_LIFT \ Y = number of a trap that rests: it becomes a block, and its cell what was behind it. X = data stack, stays. Carry set: done, Y = its block
  sty GY
  lda H_BLOCKCOUNT
  cmp #32
  bcs full
  lda TR_COL,y
  sta GX
  lda TR_ROW,y
  sta GX+1
  jsr TR_THING
  bcs kind
  lda #K_NOTHING
kind: sta GY+1
  dex
  dex
  dex
  dex
  dex
  dex
  dex
  dex
  sta 6,x
  ldy #0
look: lda TR_KINDS,y
  beq cave
  cmp GY+1
  beq found
  iny
  bne look
found: lda TR_LOOKS,y
  bne have
cave: lda GX+1         \ CAVE_LOOK of game-hero.fth
  and #3
  asl a
  asl a
  sta GTMP
  lda GX
  and #3
  ora GTMP
  tay
  lda L_CAVE,y
have: sta 4,x
  lda GX
  sta 2,x
  lda GX+1
  sta 0,x
  lda #0
  sta 1,x
  sta 3,x
  sta 5,x
  sta 7,x
  jsr CHANGE_CELL
  lda 0,x
  inx
  inx
  cmp #0
  bne room
full: clc
  rts
room: stx GTMP
  ldx H_BLOCKCOUNT
  ldy GY
  tya
  sta BROW,x
  lda #1
  sta BSTAT,x
  lda TR_DIR,y
  asl a
  lda #$20
  rol a                \ 40, 41
  sta BFALL,x
  lda TR_DIR,y
  and #3
  sta BCOL,x
  lda #0
  sta BOLDX,x
  sta BUNDER,x
  lda #$FF
  sta TR_COL,y
  txa
  pha
  asl a
  asl a
  tax
  lda #16
  sta $5206
  lda GX
  sta $5205
  lda $5205
  sta H_BLOCKS,x
  lda #16
  sta $5206
  lda GX
  sta $5205
  lda $5206
  sta H_BLOCKS+1,x
  lda GX+1
  sta $5205
  lda #16
  sta $5206
  lda $5205
  sta H_BLOCKS+2,x
  lda $5206
  sta H_BLOCKS+3,x
  inc H_BLOCKCOUNT
  pla
  tay
  ldx GTMP
  sec
  rts
END-CODE
CODE TR_PLACE \ TN: is there such a trap? Carry set: its place TX, TY, block TE, state TS. One that rests must be nearer than 90 pixels, or have lava behind it
  ldy TN
  lda TR_COL,y
  bmi block
  lda TR_DIR,y
  and #$40
  bne near
  lda TR_HC
  sec
  sbc TR_COL,y
  clc
  adc #6
  cmp #12
  bcs none
  lda TR_HR
  sec
  sbc TR_ROW,y
  clc
  adc #6
  cmp #12
  bcs none
near: lda TR_COL,y
  sta TX
  lda TR_ROW,y
  sta TY
  lda TR_DIR,y
  sta TS
  lda #$FF
  sta TE
  ldx #2
r: lda TX,x
  sta $5205
  lda #32
  sta $5206
  lda $5205
  sta TX,x
  lda $5206
  sta TX+1,x
  dex
  dex
  beq r
  sec
  rts
block: ldy H_BLOCKCOUNT
b: cpy LOOSE
  beq none
  dey
  lda BROW,y
  cmp TN
  bne b
  sty TE
  lda BCOL,y
  sta TS
  lda BOLDX,y
  lsr a
  lsr a
  lsr a
  lsr a
  sta TV
  tya
  asl a
  asl a
  tax
  lda H_BLOCKS,x
  asl a
  sta TX
  lda H_BLOCKS+1,x
  rol a
  sta TX+1
  lda H_BLOCKS+2,x
  asl a
  sta TY
  lda H_BLOCKS+3,x
  rol a
  sta TY+1
  lda BOLDX,y
  ldx #0
  jsr more
  lda BOLDX,y
  lsr a
  lsr a
  ldx #2
  jsr more
  sec
  rts
none: clc
  rts
more: and #3
  beq m
  cmp #3
  beq less
  inc TX,x
  bne m
  inc TX+1,x
m: rts
less: lda TX,x
  bne l1
  dec TX+1,x
l1: dec TX,x
  rts
END-CODE
CODE TR_AT \ A = half pixels, signed, X = 0 or 2: pixel A, Y = high byte of TX or TY and so much more; a half goes to the even pixel
  ldy #0
  cmp #$80
  bcc plus
  dey
plus: clc
  adc TX,x
  pha
  tya
  adc TX+1,x
  cmp #$80
  ror a
  tay
  pla
  ror a
  bcc whole
  lsr a                \ odd: 1 more
  bcc even
  sec
  rol a
  clc
  adc #1
  bcc whole
  iny
whole: rts
even: asl a
  rts
END-CODE
CODE TR_WALL \ A = side as the ways, Y = 0: next to it, 1: a pixel further. Z clear: a wall or another block
  sta TA
  sty TW
  asl a
  ora TW
  tay
  lda TA
  and #1
  asl a
  tax                  \ the axis that it moves on
  lda edge,y
  jsr TR_AT
  sta TL,x
  sta TR,x
  sty TL+1,x
  sty TR+1,x
  txa
  eor #2
  tax
  lda #2
  jsr TR_AT
  sta TL,x
  sty TL+1,x
  lda #28
  jsr TR_AT
  sta TR,x
  sty TR+1,x
  lda TL
  ldy TL+1
  jsr PIXEL_CELL
  sta TC0
  lda TR
  ldy TR+1
  jsr PIXEL_CELL
  sta TC1
  lda TT
  ldy TT+1
  jsr PIXEL_CELL
  sta TW
row: lda TC0
  sta TA
cell: lda TA
  ldy TW
  jsr SOLID_AT
  bne out
  lda TA
  cmp TC1
  inc TA
  bcc cell
  lda TB
  ldy TB+1
  jsr PIXEL_CELL
  cmp TW
  beq blocks
  inc TW
  bne row
blocks: ldy H_BLOCKCOUNT
b: dey
  bmi none
  cpy TE
  beq b
  sty TA
  tya
  asl a
  asl a
  tay
  ldx #0
  jsr meets
  bcc n
  iny
  iny
  ldx #2
  jsr meets
  bcs out1
n: ldy TA
  bpl b
none: lda #0
  rts
out1: lda #1
out: rts
meets: sec             \ carry set: they share a column, or a row
  lda TL,x
  sbc H_BLOCKS,y
  sta TW
  lda TL+1,x
  sbc H_BLOCKS+1,y
  bmi before
  bne no
  lda TW
  cmp #16
  bcs no
  sec
  rts
before: sec
  lda TR,x
  sbc H_BLOCKS,y
  lda TR+1,x
  sbc H_BLOCKS+1,y
  bmi no
  sec
  rts
no: clc
  rts
edge: .byte 30 32 30 32 0 $FE 0 $FE
END-CODE
CODE TR_FAR \ X = 0 or 2: TDX or TDY = 2 * his place - the trap's. Carry set: less than 180 either way
  sec
  lda TR_HERO,x
  sbc TX,x
  sta TDX,x
  lda TR_HERO+1,x
  sbc TX+1,x
  sta TDX+1,x
  beq plus
  cmp #$FF
  bne far
  lda TDX,x
  cmp #$4D             \ -179
  rts
plus: lda TDX,x
  cmp #180
  bcs far
  sec
  rts
far: clc
  rts
END-CODE
CODE TR_NEAR \ X = 0 or 2: carry set if he stands in its columns or rows, 0 < TDX,x < 32, and is nearer than 180 on the other axis
  lda TDX+1,x
  bne no
  ldy TDX,x
  beq no
  cpy #32
  bcs no
  lda #179
  cpy #19
  bcc limit
  sbc #1
  cpy #27
  bcc limit
  sbc #1
limit: sta TA
  txa
  eor #2
  tay
  lda TDX+1,y
  bmi minus
  lda TA
  cmp TDX,y
  rts
minus: lda #0
  sec
  sbc TDX,y
  sta TW
  lda TA
  cmp TW
  rts
no: clc
  rts
END-CODE
CODE TR_IDLE \ it waits for him
  ldy TE
  bmi rests
  lda BUNDER,y
  beq rests
  sec
  sbc #1
  sta BUNDER,y
  bne end
rests: ldx #0
  jsr TR_FAR
  bcc end
  ldx #2
  jsr TR_FAR
  bcc end
  ldx #2               \ in its rows: right 0, left 2
  jsr TR_NEAR
  lda #0
  rol a
  sta TK
  ldx #0               \ in its columns: down 1, up 3
  jsr TR_NEAR
  lda #0
  rol a
  asl a
  ora TK
  sta TK
  beq end
  lda #0
way: sta TV            \ the ways in turn
  and #1
  tay
  lda TK
  and lines,y
  beq next
  tya
  asl a
  tay
  lda TDX+1,y
  bmi small
  lda TDX,y
  cmp #16
  beq next
  bcc small
  lda TV
  cmp #2
  bcs next
  bcc free
small: lda TV
  cmp #2
  bcc next
free: lda TV
  ldy #1
  jsr TR_WALL
  beq goes
next: lda TV
  clc
  adc #1
  cmp #4
  bcc way
end: rts
goes: ldy H_BLOCKCOUNT \ five at most are under way
  ldx #0
c: cpy LOOSE
  beq few
  dey
  lda BCOL,y
  and #12
  beq c
  inx
  cpx #5
  bcc c
  rts
few: ldy TE
  bpl on
  ldy TN
  ldx TSTACK
  jsr TR_LIFT
  bcc end
  inc TMOVED
on: lda TV
  ora #4
  sta BCOL,y
  lda BOLDX,y
  and #15
  sta BOLDX,y
  rts
lines: .byte 1 2
END-CODE
CODE TR_GO \ X = 0 or 2: A half pixels further, signed
  ldy #0
  cmp #$80
  bcc plus
  dey
plus: clc
  adc TX,x
  sta TX,x
  tya
  adc TX+1,x
  sta TX+1,x
  rts
END-CODE
CODE TR_LORD \ carry set: it touches a tomb lord. His box in reference/area-temple.js is 22 x 30 at 4 or 6, 2
  lda TR_NLORD
  cmp #$FF
  bne known
  jsr list
known: lda TR_NLORD
  beq no
  ldx #0
  jsr both
  ldx #2
  jsr both
  lda TR_NLORD
  bmi all
  sta TLIST
order: dec TLIST
  ldy TLIST
  ldx TR_LORDS,y
  jsr lord
  bcs yes
  lda TLIST
  bne order
no: clc
  rts
all: ldx #63
slot: jsr lord
  bcs yes
  dex
  bpl slot
  clc
yes: rts
list: lda #0
  sta TR_NLORD
  lda CREATURE_EPOCH
  cmp TR_MEPOCH
  bne every
  ldy TR_MCOUNT
  beq listed
  sty TLIST
inorder: dec TLIST
  ldy TLIST
  ldx TR_MORDER,y
  jsr add
  bcs listed
  lda TLIST
  bne inorder
listed: rts
every: ldx #63           \ a creature made after MOBS-NEW might still be outside the order
search: jsr add
  bcs listed
  dex
  bpl search
  rts
add: lda OTYPE,x
  cmp #TR_TOMBLORD
  bne skip
  ldy TR_NLORD
  cpy #16
  bcs full
  txa
  sta TR_LORDS,y
  inc TR_NLORD
  clc
  rts
skip: clc
  rts
full: lda #$FE
  sta TR_NLORD
  sec
  rts
lord: lda OTYPE,x
  cmp #TR_TOMBLORD
  bne next
  lda OSTATUS,x
  bmi next
  lda OEXTRA,x         \ which picture: the last four look to the right
  and #7
  cmp #4
  lda #4
  bcc left
  lda #6
left: clc
  adc OXL,x
  sta TA
  lda OXH,x
  adc #0
  sta TW
  ldy #0
  jsr first
  bcs next
  lda #21
  jsr last
  bcc next
  lda OYL,x
  adc #1               \ and carry: 2
  sta TA
  lda OYH,x
  adc #0
  sta TW
  ldy #2
  jsr first
  bcs next
  lda #29
  jmp last
next: clc
  rts
both: lda #$FE
  jsr TR_AT
  sta TL,x
  sty TL+1,x
  lda #34
  jsr TR_AT
  sta TR,x
  sty TR+1,x
  rts
first: lda TR,y        \ carry clear: his first pixel TA, TW is not behind the box
  cmp TA
  lda TR+1,y
  sbc TW
  bmi f1
  clc
  rts
f1: sec
  rts
last: clc              \ carry set: his last one is not before it
  adc TA
  pha
  lda TW
  adc #0
  sta TW
  pla
  cmp TL,y
  lda TW
  sbc TL+1,y
  bmi l1
  sec
  rts
l1: clc
  rts
END-CODE
CODE TR_LAVA \ carry set: its box, a pixel smaller all around, is in lava. The surface begins one row down
  ldx #0
  jsr both
  ldx #2
  jsr both
  lda TL
  ldy TL+1
  jsr PIXEL_CELL
  sta TC0
  lda TR
  ldy TR+1
  jsr PIXEL_CELL
  sta TC1
  lda TT
  ldy TT+1
  jsr PIXEL_CELL
  sta TW
  lda TB
  ldy TB+1
  jsr PIXEL_CELL
  sta TA
row: lda TC0
  ldy TW
  jsr cell
  bcs yes
  lda TC1
  ldy TW
  jsr cell
  bcs yes
  lda TW
  cmp TA
  inc TW
  bcc row
  clc
yes: rts
both: lda #2
  jsr TR_AT
  sta TL,x
  sty TL+1,x
  lda #30
  jsr TR_AT
  sta TR,x
  sty TR+1,x
  rts
cell: jsr CELL_PTR
  bcc no
  ldy #0
  lda (PTR),y
  tay
  lda TR_LIQUID,y
  beq no
  bmi in
  lda TW               \ TB > 16 * row?
  cmp TA
  bcc in
  lda TB
  and #15
  beq no
in: sec
  rts
no: clc
  rts
END-CODE
CODE TR_STORE \ TX, TY, TV and TS into the block. TMOVED if it is on another pixel
  ldy TE
  lda TS
  sta BCOL,y
  lda TV
  sta TA
  ldx #2
  jsr part
  ldx #0
  jsr part
  ldy TE
  lda TA
  sta BOLDX,y
  rts
part: lda #0
  jsr TR_AT
  sta TW
  sty TK
  txa
  sta TC1
  lda TE
  asl a
  asl a
  ora TC1
  tay
  lda TW
  cmp H_BLOCKS,y
  beq same
  inc TMOVED
same: sta H_BLOCKS,y
  lda TK
  sta H_BLOCKS+1,y
  lda TW
  asl a
  sta TW
  sec
  lda TX,x
  sbc TW
  and #3
  sta TW
  lda TA
  asl a
  asl a
  ora TW
  sta TA
  rts
END-CODE
CODE TR_SINKS \ lava has it
  lda #0
  sta TV
  lda TS
  and #3
  ora #8
  sta TS
  jsr TR_STORE
  ldy TE               \ 20 a pixel; half of one above or below
  lda BOLDX,y
  lsr a
  lsr a
  tax
  lda depth,x
  sta BUNDER,y
  lda BOLDX,y
  and #3
  sta BOLDX,y
  rts
depth: .byte 20 30 20 10
END-CODE
CODE TR_ATTACK
  ldx #3
o: lda TX,x
  sta TO,x
  dex
  bpl o
  lda TS
  and #3
  ldy #0
  jsr TR_WALL
  sta TK
  lda TS
  and #16
  bne move
  lda TV
  cmp #8
  bcs move
  inc TV
move: lda TS
  and #1
  asl a
  tax
  lda TS
  and #2
  beq on
  sec
  lda #0
  sbc TV
  jmp go
on: lda TV
go: jsr TR_GO
  lda TK
  beq lord
  lda TS               \ something was in its way: back, a pixel, or three
  ora #16
  sta TS
  and #3
  ldy #1
  jsr TR_WALL
  beq one
  lda #6
  bne back
one: lda #2
back: sta TA
  lda TS
  and #1
  asl a
  tax
  lda TS
  and #2
  bne b
  sec
  lda #0
  sbc TA
  sta TA
b: lda TA
  jsr TR_GO
lord: jsr TR_LORD
  bcc none
  lda TS
  ora #16
  sta TS
none: lda TS
  and #16
  beq done
  lda #0
  sta TV
  lda TK
  bne done
  jsr swap             \ struck, and before this step it stood free on all sides: it waits again
  lda #3
side: pha
  ldy #0
  jsr TR_WALL
  bne near
  pla
  sec
  sbc #1
  bpl side
  lda TS
  and #3
  sta TS
  ldy TE
  lda #50
  sta BUNDER,y
  bne free
near: pla
free: jsr swap
done: jsr TR_LAVA
  bcc dry
  jmp TR_SINKS
dry: jmp TR_STORE
swap: ldx #3
s: lda TX,x
  ldy TO,x
  sta TO,x
  sty TX,x
  dex
  bpl s
  rts
END-CODE
CODE TR_SUNK \ a pixel in 20 steps, until there is lava at its top
  ldy TE
  lda BUNDER,y
  clc
  adc #1
  cmp #30
  bcc deep
  sbc #20
  pha
  lda TE
  asl a
  asl a
  tax
  inc H_BLOCKS+2,x
  bne h
  inc H_BLOCKS+3,x
h: inc TMOVED
  pla
deep: sta BUNDER,y
  tya
  asl a
  asl a
  tax
  sec
  lda H_BLOCKS+2,x
  sbc #1
  sta TW
  ldy H_BLOCKS+3,x
  bcs t
  dey
t: jsr PIXEL_CELL
  sta TA
  lda H_BLOCKS,x
  ldy H_BLOCKS+1,x
  jsr PIXEL_CELL
  ldy TA
  jsr CELL_PTR
  bcc no
  ldy #0
  lda (PTR),y
  tay
  lda TR_LIQUID,y
  beq no
  bmi gone
  lda TW
  and #15
  beq no
gone: ldy TE           \ as BLOCK-OUT of game-block.fth
l: iny
  cpy H_BLOCKCOUNT
  bcs last
  lda BSTAT,y
  sta BSTAT-1,y
  lda BFALL,y
  sta BFALL-1,y
  lda BOLDX,y
  sta BOLDX-1,y
  lda BUNDER,y
  sta BUNDER-1,y
  lda BCOL,y
  sta BCOL-1,y
  lda BROW,y
  sta BROW-1,y
  .rep 4
  lda H_BLOCKS+4+I,x
  sta H_BLOCKS+I,x
  .end
  inx
  inx
  inx
  inx
  bne l
last: dec H_BLOCKCOUNT
  ldy H_BLOCKCOUNT
  lda #0
  sta BFALL,y
  inc TMOVED
no: rts
END-CODE
CODE TR_ACTIVE \ carry set: no more than 16 pixels left of or above the view, or behind it
  ldx #2
  jsr axis             \ 2 * y - 2 * view + 32: 1 to 543
  bcc no
  ldx #0
axis: sec
  lda TX,x
  sbc TR_VIEW,x
  tay
  lda TX+1,x
  sbc TR_VIEW+1,x
  bmi no
  bne some
  cpy #1
  bcc no
  rts
some: cpx #2
  beq rows
  cmp #2               \ 1 to 703 = 2BF
  bcc in
  bne no
  cpy #$C0
  bcs no
in: sec
  rts
rows: cmp #2           \ 1 to 543 = 21F
  bcc in
  bne no
  cpy #$20
  bcc in
no: clc
  rts
END-CODE
CODE TR_ROLL \ A = n: 0 to n - 1, as GB_ROLL of game-beasts.fth
  sta $5205
  lda IG_RANDOM+1
  lsr a
  lda IG_RANDOM
  ror a
  eor IG_RANDOM+1
  sta IG_RANDOM+1
  ror a
  eor IG_RANDOM
  sta IG_RANDOM
  eor IG_RANDOM+1
  sta IG_RANDOM+1
  clc
  lda IG_RANDOM+2
  adc #$87
  sta IG_RANDOM+2
  lda IG_RANDOM+3
  adc #$64
  sta IG_RANDOM+3
  clc
  lda IG_RANDOM
  adc IG_RANDOM+2
  sta IG_R
  lda IG_RANDOM+1
  adc IG_RANDOM+3
  sta IG_R+1
  lda IG_R
  sta $5206
  lda $5206
  sta IG_R
  lda IG_R+1
  sta $5206
  clc
  lda $5205
  adc IG_R
  lda $5206
  adc #0
  rts
END-CODE
CODE TR_STRIKES \ touching is enough, resting or not; the lit ones do nothing. oPlayer1.gml 1920-1945
  lda #0
  sta TMOVED           \ here: touched
  sta TN
  lda #$FF
  sta TO
  sta TO+1
trap: ldy TN
  lda TR_COL,y
  bmi find
  lda TR_DIR,y
  bmi next
  lda TR_HC            \ contact is at most 43 half pixels on each axis
  sec                  \ so a winner is under 31 pixels away, even diagonally
  sbc TR_COL,y
  clc
  adc #2
  cmp #5
  bcs next
  lda TR_HR
  sec
  sbc TR_ROW,y
  clc
  adc #2
  cmp #5
  bcs next
find: jsr TR_PLACE
  bcc next
  ldy TE
  bmi rests
  lda BFALL,y
  lsr a
  bcs next
  bcc dark
rests: lda TS
  bmi next
dark: ldx #0
  jsr TR_FAR
  bcc next
  ldx #2
  jsr TR_FAR
  bcc next
  ldx #0
  jsr square
  bcs next
  sta TC0
  sty TC1
  ldx #2
  jsr square
  bcs next
  adc TC0
  sta TC0
  tya
  adc TC1
  sta TC1
  cmp TO+1
  bcc best
  bne touch
  lda TC0
  cmp TO
  bcs touch
best: lda TC0
  sta TO
  lda TC1
  sta TO+1
  lda TDX+1            \ right of its middle he flies to the left: so it is in the original
  bmi leftof
  lda TDX
  cmp #17
  lda #0
  rol a
  bpl b
leftof: lda #0
b: sta TO+2
  lda TS
  and #3
  sta TO+3
touch: ldx #0          \ x - his from -21 to 6
  lda #6
  ldy #21
  jsr within
  bcc next
  ldx #2
  lda #7
  ldy #21
  jsr within
  bcc next
  inc TMOVED
next: inc TN
  lda TN
  cmp TR_COUNT
  bcc trap
  lda TMOVED
  beq done
  lda #3
  jsr TR_ROLL
  clc
  adc #4
  ldy TO+2
  beq right
  eor #$FF
  clc
  adc #1
right: sta H_VX+1
  ldx #$FA
  lda TO+3
  cmp #1
  bne up
  ldx #4
up: stx H_VY+1
  lda #0
  sta H_VX
  sta H_VY
  lda H_HP
  sec
  sbc #10
  sta H_HP
  lda H_HP+1
  sbc #0
  sta H_HP+1
  bmi dies
  ora H_HP
  bne lives
dies: lda #1
  sta H_DEAD
lives: lda #$FF
  sta HELD
  sta HELD+1
done: rts
square: lda TDX+1,x    \ carry clear: A, Y = TDX,x squared, if it is less than 100
  bpl s
  lda #0
  sec
  sbc TDX,x
  jmp s1
s: lda TDX,x
s1: cmp #100
  bcs s2
  sta $5205
  sta $5206
  lda $5205
  ldy $5206
s2: rts
within: sta TW         \ carry set: his place less the trap's is from -A to Y
  sty TA
  lda #0
  jsr TR_AT
  sta TC0
  sty TC1
  txa
  tay
  sec
  lda H_X,y
  sbc TC0
  pha
  lda H_X+1,y
  sbc TC1
  tay
  pla
  clc
  adc TW
  bcc w
  iny
w: cpy #0
  bne out
  sta TC0
  lda TA
  clc
  adc TW
  cmp TC0
  rts
out: clc
  rts
END-CODE
CODE TR_STEP \ X = data stack, stays: what they do to him, the lava that spurts (bank 52), spears (bank 45), then the traps before all other things
  txa
  pha
  lda LTIME+1
  bne old
  lda LTIME
  cmp #1
  bne old
  jsr TR_INIT
old: lda TR_COUNT
  beq spurts
  lda H_X
  ldy H_X+1
  jsr PIXEL_CELL
  sta TR_HC
  lda H_Y
  ldy H_Y+1
  jsr PIXEL_CELL
  sta TR_HR
  ldx #2
coords: lda H_X,x
  asl a
  sta TR_HERO,x
  lda H_X+1,x
  rol a
  sta TR_HERO+1,x
  lda LOGICX,x
  asl a
  sta TR_VIEW,x
  lda LOGICX+1,x
  rol a
  tay
  sec
  lda TR_VIEW,x
  sbc #32
  sta TR_VIEW,x
  tya
  sbc #0
  sta TR_VIEW+1,x
  dex
  dex
  beq coords
  jsr TR_STRIKES
spurts: pla
  tax
  lda #$B4
  ldy #$F3
  jsr IG_FAR
  lda #$AD             \ AREA_BEFORE of area-cells.fth: spears, and what falls under the idol
  ldy #$F3
  jsr IG_FAR
  lda TR_COUNT
  bne some
  rts
some: stx TSTACK
  lda #$FF
  sta TR_NLORD
  lda #0
  sta TMOVED
  sta TN
trap: ldy TN
  lda TR_COL,y
  bmi place
  cmp TR_HC            \ a dry trap that has never moved can only start along his row or column
  beq place
  lda TR_ROW,y
  cmp TR_HR
  beq place
  lda TR_DIR,y
  and #$40
  beq next
place: jsr TR_PLACE
  bcc next
  jsr TR_ACTIVE
  bcc next
  lda TE
  bpl block
  jsr TR_IDLE
  ldy TN
  lda TR_DIR,y         \ lava behind it: it falls in
  and #$40
  beq next
  lda TR_COL,y
  bmi off
  ldx TSTACK
  jsr TR_LIFT
  bcc next
  inc TMOVED
off: ldy H_BLOCKCOUNT
  dey
  sty TE
  lda BCOL,y
  sta TS
  jsr TR_SINKS
  jmp next
block: lda TS
  and #8
  beq dry
  jsr TR_SUNK
  jmp next
dry: lda TS
  and #4
  bne attack
  jsr TR_IDLE
  jmp next
attack: jsr TR_ATTACK
next: inc TN
  lda TN
  cmp TR_COUNT
  bcc trap
  lda TMOVED
  beq done
  jsr BLOCKS_REBUILD
  ldx #31              \ as UNREST of game-hero.fth: push blocks look again whether they lie on something
u: lda BSTAT,x
  and #5
  sta BSTAT,x
  dex
  bpl u
  lda #1
  sta GRIDMOVED
  sta GMOVE
  sta MDIRTY
  ldx TSTACK
  lda #$9A             \ IG_LOOK of item-wake.fth: things that lie there feel it in this same step
  ldy #$FC
  jmp IG_FAR
done: ldx TSTACK
  rts
END-CODE
CODE TR_LIFTS \ those at rest that the box BOX2, SIZE2 of a blast or of the mattock touches become blocks, which it then breaks. X = data stack, stays
  lda AREA_NUMBER
  cmp #3
  bne out
  lda BOX2
  ldy BOX2+1
  jsr PIXEL_CELL
  sta TR_C0
  lda BOX2+2
  ldy BOX2+3
  jsr PIXEL_CELL
  sta TR_R0
  ldy #0
  jsr end
  sta TR_C1
  ldy #2
  jsr end
  sta TR_R1
  ldy #15
l: lda TR_COL,y
  bmi next
  cmp TR_C0
  bcc next
  cmp TR_C1
  beq col
  bcs next
col: lda TR_ROW,y
  cmp TR_R0
  bcc next
  cmp TR_R1
  beq row
  bcs next
row: tya
  pha
  jsr TR_LIFT
  pla
  tay
next: dey
  bpl l
out: rts
end: clc               \ cell of the last pixel
  lda BOX2,y
  adc SIZE2,y
  pha
  lda BOX2+1,y
  adc SIZE2+1,y
  tay
  pla
  bne e
  dey
e: sec
  sbc #1
  jmp PIXEL_CELL
END-CODE
DECIMAL
