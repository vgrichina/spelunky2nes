\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ game-smash.fth: PRG bank 53, the smash traps of levels 13-15, and the ceiling and the two doors of the idol's room. strikes, smash, lift, idol, ceiling, halves
\ in reference/area-temple.js, objects/oSmashTrap.gml, oCeilingTrap.gml, oDoor.gml.
\ Linked against the game by compiler/area-traps.js, which makes the constants TR_ and K_ and the names of the game.
\ A trap that has not moved yet is its cell. From its first move on it is a block of H_BLOCKS behind the LOOSE ones, where nothing but this file moves it:
\   BSTAT 1, a sprite. BFALL 40, 41 = lit: bit 6 is what blasts and mattock look for. BOLDX bits 0-1 and 2-3: half pixels beyond x and y, 0, 1 or 3 = -1;
\   bits 4-7: speed in half pixels. BCOL bits 0-1: way, 0 right, 1 down, 2 left, 3 up; 4 attacks, 8 sinks, 10 has struck. BUNDER: steps to wait, or how
\   deep it sank. BROW: its number in the list. So BLOCK-OUT and all others that close the gap of a block move everything along.
\ The ceiling is six such blocks, BCOL 20, BFALL 42, BUNDER: steps to the next pixel. A door is two, the lower one first: BCOL 40, 41, BUNDER: speed,
\ BFALL 43, 44, or 45 while the wall hides it. BCOL bit 7: it lies on something that is not on the grid, for good.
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
68FC CONSTANT TR_IDOLC   \ where the level's idol lies: the ceiling is six rows above, from three columns before it to two after; the doors three rows above, four before and three after
68FD CONSTANT TR_IDOLR
68FF CONSTANT TROOM     \ of TR_ROOM
68FE CONSTANT TR_DOWN    \ 0: he has not taken it; 1: ceiling and doors are on their way; 3: since this step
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
  stx TR_DOWN
  dex
  stx TR_IDOLC
  inx
  lda #<THINGS
  sta PTR
  lda #>THINGS
  sta PTR+1
thing: ldy #0
  lda (PTR),y
  beq behind
  cmp #TR_IDOL
  bne trap
  iny
  lda (PTR),y
  sta TR_IDOLC
  iny
  lda (PTR),y
  sta TR_IDOLR
  bne next
trap: cmp #TR_SMASH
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
CODE TR_CAVE \ A = how the empty cell GX, GX+1 looks: CAVE_LOOK of game-hero.fth
  lda GX+1
  and #3
  asl a
  asl a
  sta GTMP
  lda GX
  and #3
  ora GTMP
  tay
  lda L_CAVE,y
  rts
END-CODE
CODE TR_CELL \ the cell GX, GX+1 becomes GY+1 and looks like A. X = data stack, stays. Z clear: done
  dex
  dex
  dex
  dex
  dex
  dex
  dex
  dex
  sta 4,x
  lda GY+1
  sta 6,x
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
  rts
END-CODE
CODE TR_FREE \ what stands in the cell GX, GX+1 becomes the last block, and the cell GY+1, that looks like A. X = data stack, stays. Carry set: done, Y = the block
  ldy H_BLOCKCOUNT
  cpy #32
  bcs full
  jsr TR_CELL
  bne room
full: clc
  rts
room: stx GTMP
  ldx H_BLOCKCOUNT
  lda #1
  sta BSTAT,x
  lda #0
  sta BOLDX,x
  sta BUNDER,x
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
CODE TR_LIFT \ Y = number of a trap that rests: it becomes a block, and its cell what was behind it. X = data stack, stays. Carry set: done, Y = its block
  sty GY
  lda TR_COL,y
  sta GX
  lda TR_ROW,y
  sta GX+1
  jsr TR_THING
  bcs kind
  lda #K_NOTHING
kind: sta GY+1
  ldy #0
look: lda TR_KINDS,y
  beq cave
  cmp GY+1
  beq found
  iny
  bne look
found: lda TR_LOOKS,y
  bne have
cave: jsr TR_CAVE
have: jsr TR_FREE
  bcc full
  stx GTMP
  ldx GY
  txa
  sta BROW,y
  lda TR_DIR,x
  asl a
  lda #$20
  rol a                \ 40, 41
  sta BFALL,y
  lda TR_DIR,x
  and #3
  sta BCOL,y
  lda #$FF
  sta TR_COL,x
  ldx GTMP
  sec
full: rts
END-CODE
CODE TR_REMOVE \ block Y goes, as BLOCK-OUT of game-block.fth
  tya
  asl a
  asl a
  tax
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
CODE TR_HITS \ Z clear: a wall or another block than TE is in the pixels TL to TR, TT to TB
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
blocks: ldx #2         \ a block is in it if its corner is 0 to 15 + the length after the first pixel - 15; TL to TB are spent
near: sec
  lda TR,x
  sbc TL,x
  clc
  adc #16
  sta TR,x
  sec
  lda TL,x
  sbc #15
  sta TL,x
  bcs n
  dec TL+1,x
n: dex
  dex
  bpl near
  lda TE               \ -1: none of them
  asl a
  asl a
  sta TW
  lda H_BLOCKCOUNT
  asl a
  asl a
  tay
b: dey
  bmi none
  dey                  \ its row first: few share it
  sec
  lda H_BLOCKS,y
  sbc TT
  sta TA
  lda H_BLOCKS+1,y
  sbc TT+1
  bne other
  lda TA
  cmp TB
  bcs other
  dey
  dey
  sec
  lda H_BLOCKS,y
  sbc TL
  sta TA
  lda H_BLOCKS+1,y
  sbc TL+1
  bne b
  lda TA
  cmp TR
  bcs b
  cpy TW
  beq b
  lda #1
out: rts
other: dey
  dey
  bpl b                \ 0: the first one is done
none: lda #0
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
  jmp TR_HITS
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
gone: ldy TE
  jmp TR_REMOVE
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
CODE TR_HURT \ ten hearts
  lda $7F79             \ set the trap-hit bit after the hero has moved
  ora #$80
  sta $7F79
  lda H_HP
  sec
  sbc #10
  sta H_HP
  sta MOBHP            \ baseline for the creatures that go after the trap
  lda H_VY+1
  sta MOBVY
  lda H_HP+1
  sbc #0
  sta H_HP+1
  bmi dies
  ora H_HP
  bne lives
dies: lda #1
  sta H_DEAD
lives: rts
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
  jsr TR_HURT
  lda #$FF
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
CODE TR_UNDER \ his head is under the ceiling: x - 2 to x + 2, y - 9 to y - 7. oPlayer1.gml 1941-1951
  ldy LOOSE
l: cpy H_BLOCKCOUNT
  bcs none
  lda BCOL,y
  and #$20
  beq next
  tya
  asl a
  asl a
  tax
  clc
  lda H_X
  adc #2
  sta TA
  lda H_X+1
  adc #0
  sta TW
  sec
  lda TA
  sbc H_BLOCKS,x
  sta TA
  lda TW
  sbc H_BLOCKS+1,x
  bne next
  lda TA
  cmp #20
  bcs next
  lda H_Y
  sbc H_BLOCKS+2,x     \ carry clear: 1 more
  sta TA
  lda H_Y+1
  sbc H_BLOCKS+3,x
  bne next
  lda TA               \ 6 to 23
  sec
  sbc #6
  cmp #18
  bcc TR_HURT
next: iny
  bne l
none: rts
END-CODE
CODE TR_KIND \ carry set: the cell GX, GX+1 is of kind A
  sta GY+1
  lda GX
  ldy GX+1
  jsr CELL_PTR
  bcc no
  ldy #0
  lda (PTR),y
  cmp GY+1
  beq yes
  clc
no: rts
yes: sec
  rts
END-CODE
CODE TR_DOORAT \ A = column: carry set if the door there is whole. GX, GX+1 = its upper cell
  sta GX
  lda TR_IDOLR
  sec
  sbc #2
  sta GX+1
  lda #K_STONEDOORLOW
  jsr TR_KIND
  dec GX+1
  bcc no
  lda #K_STONEDOOR
  jmp TR_KIND
no: rts
END-CODE
CODE TR_OPEN \ A = column of a door, X = data stack, stays: its two cells become wall, that looks as before, and two blocks
  jsr TR_DOORAT
  bcc no
  inc GX+1
  jsr half
  bcc no
  lda #$40
  sta BCOL,y
  dec GX+1
  jsr half
  bcc no
  lda #$41
  sta BCOL,y
no: rts
half: lda #K_BRICK
  sta GY+1
  lda GX
  ldy GX+1
  jsr CELL_PTR
  jsr LOOK_PTR
  ldy #0
  lda (PTR),y
  jsr TR_FREE
  bcc h
  lda #$45
  sta BFALL,y
  lda #1
  sta BUNDER,y
  lda #$FF
  sta BROW,y
h: rts
END-CODE
CODE TR_TAKEN \ he has taken the idol: if there is still something of the ceiling it comes down, and the doors nearest to 64 before him and 64 after him. X = data stack, stays
  lda TR_IDOLC
  bpl room
none: rts              \ then the blocks under the idol fall, AFALLS of area-cells.fth
shake: cmp SHAKE_COUNT
  bcc none
  sta SHAKE_COUNT
  rts
room:
  lda #0
  sta TN
  sta TK
cell: clc
  lda TR_IDOLC
  adc TN
  sec
  sbc #3
  sta GX
  lda TR_IDOLR
  sec
  sbc #6
  sta GX+1
  lda #K_CEILING
  jsr TR_KIND
  bcc next
  lda #K_NOTHING
  sta GY+1
  jsr TR_CAVE
  jsr TR_FREE
  bcc next
  lda #$20
  sta BCOL,y
  lda #$42
  sta BFALL,y
  lda #3
  sta BUNDER,y
  lda #$FF
  sta BROW,y
  inc TK
next: inc TN
  lda TN
  cmp #6
  bcc cell
  lda TK
  beq none
  lda #0
  sta AIDOL
  lda #3
  sta TR_DOWN
  lda #20
  jsr shake
  lda TR_IDOLC   \ which doors? He - 16 * column + 71: 0 or more the right one, less than 128 the left one
  sta $5205
  lda #16
  sta $5206
  sec
  lda H_X
  sbc $5205
  sta TA
  lda H_X+1
  sbc $5206
  sta TW
  clc
  lda TA
  adc #71
  sta TA
  lda TW
  adc #0
  sta TW
  bmi left
  bne right
  lda TA
  bmi right
  jsr left
right: clc             \ if the nearer one is broken both are the other
  lda TR_IDOLC
  adc #3
  jsr TR_DOORAT
  bcs opens
left: sec
  lda TR_IDOLC
  sbc #4
  jsr TR_DOORAT
  bcs opens
  clc
  lda TR_IDOLC
  adc #3
  sta GX
opens: lda GX
  jmp TR_OPEN
END-CODE
CODE TR_LANDS \ block TE lies on the grid, on something: a cell again, of kind GY+1, that looks like A. Carry clear: it is not on the grid, and stays as it is
  sta TA
  lda TE
  asl a
  asl a
  tay
  lda H_BLOCKS+2,y
  and #15
  bne no
  tya
  pha
  lda H_BLOCKS,y
  pha
  lda H_BLOCKS+1,y
  tay
  pla
  jsr PIXEL_CELL
  sta GX
  pla
  tay
  lda H_BLOCKS+2,y
  pha
  lda H_BLOCKS+3,y
  tay
  pla
  jsr PIXEL_CELL
  sta GX+1
  tay
  lda GX
  jsr SOLID_AT
  bne no
  ldx TSTACK
  lda TA
  jsr TR_CELL
  beq no
  ldy TE
  jsr TR_REMOVE
  sec
  rts
no: clc
  rts
END-CODE
CODE TR_BELOW \ A = how far below its top, Y = first column, X = last one, of block TE: Z clear if something is there
  sta TW
  sty TA
  stx TK
  lda TE
  asl a
  asl a
  tay
  clc
  lda H_BLOCKS,y
  adc TA
  sta TL
  lda H_BLOCKS+1,y
  adc #0
  sta TL+1
  clc
  lda H_BLOCKS,y
  adc TK
  sta TR
  lda H_BLOCKS+1,y
  adc #0
  sta TR+1
  clc
  lda H_BLOCKS+2,y
  adc TW
  sta TT
  sta TB
  lda H_BLOCKS+3,y
  adc #0
  sta TT+1
  sta TB+1
  jmp TR_HITS
END-CODE
CODE TR_SINK \ block Y a pixel down
  tya
  asl a
  asl a
  tax
  inc H_BLOCKS+2,x
  bne h
  inc H_BLOCKS+3,x
h: inc TMOVED
  rts
END-CODE
CODE TR_ROOF \ TE is a piece of the ceiling: a pixel in four steps, until a pixel is left; the last one too, as it is a cell then
  ldy TE
  lda BUNDER,y
  beq go
  sec
  sbc #1
  sta BUNDER,y
  rts
go: lda #3
  sta BUNDER,y
  jsr TR_SINK
  ldy #8
  ldx #8
  lda #17
  jsr TR_BELOW
  beq on
  ldy TE
  lda #$A0
  sta BCOL,y
  lda TE
  asl a
  asl a
  tay
  lda H_BLOCKS+2,y
  and #15
  cmp #15
  bne on
  ldy TE
  jsr TR_SINK
  lda #K_CEILING
  sta GY+1
  lda #L_CEILING
  jsr TR_LANDS
  bcs on
  lda TE               \ something has filled the cell: back
  asl a
  asl a
  tay
  sec
  lda H_BLOCKS+2,y
  sbc #1
  sta H_BLOCKS+2,y
  lda H_BLOCKS+3,y
  sbc #0
  sta H_BLOCKS+3,y
on: rts
END-CODE
CODE TR_HEAD \ his head is just under door TE, whose columns he is in: he is pushed down, or, carry set, stops it
  lda TE
  asl a
  asl a
  tay
  clc                  \ his left end < its right one, his right end > its left one
  lda H_BLOCKS,y
  adc #16
  sta TL
  lda H_BLOCKS+1,y
  adc #0
  sta TL+1
  sec
  lda H_X
  sbc H_HALF
  sta TT
  lda H_X+1
  sbc #0
  sta TT+1
  cmp TL+1
  bcc in
  bne no
  lda TT
  cmp TL
  bcs no
in: clc
  lda H_X
  adc H_HALF
  sta TR
  lda H_X+1
  adc #0
  sta TR+1
  lda H_BLOCKS,y
  cmp TR
  lda H_BLOCKS+1,y
  sbc TR+1
  bcs no
  sec                  \ the row above his head less its top: 0 to 15, or 31 with the upper half
  lda H_Y
  sbc H_TOP
  sta TA
  lda H_Y+1
  sbc #0
  sta TW
  clc                  \ and 1 less
  lda TA
  sbc H_BLOCKS+2,y
  sta TA
  lda TW
  sbc H_BLOCKS+3,y
  beq row
  cmp #$FF
  bne no
  lda TN               \ the upper half is there
  beq no
  lda TA
  cmp #$F0
  bcs his
  bcc no
row: lda TA
  cmp #16
  bcs no
his: lda TT
  sta TL
  lda TT+1
  sta TL+1
  sec
  lda TR
  sbc #1
  sta TR
  bcs t
  dec TR+1
t: clc
  lda H_Y
  adc #8
  sta TT
  sta TB
  lda H_Y+1
  adc #0
  sta TT+1
  sta TB+1
  jsr TR_HITS
  bne stops
  inc H_Y
  bne no
  inc H_Y+1
no: clc
  rts
stops: sec
  rts
END-CODE
CODE TR_GATE \ TE is a door, TN = 1: with its upper half, the block after it. A pixel faster in each step, up to 6; through walls, until it stands on something
  ldy TE
  lda BUNDER,y
  cmp #6
  bcs fast
  adc #1
  sta BUNDER,y
fast: sta TV
more: lda #16
  ldy #0
  ldx #15
  jsr TR_BELOW
  bne lands
  lda TV
  beq shows
  jsr TR_HEAD
  bcs shows
  dec TV
  ldy TE
  jsr TR_SINK
  lda TN
  beq more
  ldy TE
  iny
  jsr TR_SINK
  jmp more
lands: ldy TE
  lda BCOL,y
  ora #$80
  sta BCOL,y
  and #1
  bne lone
  lda TN
  beq lower
  lda #$C1
  sta BCOL+1,y
  inc TE
  jsr upper
  dec TE
lower: lda #K_STONEDOORLOW
  sta GY+1
  lda #L_DOORLOW
  jsr TR_LANDS
  bcc shows
  rts
lone: jsr upper
  bcc shows
  rts
upper: lda #K_STONEDOOR
  sta GY+1
  lda #L_DOOR
  jmp TR_LANDS
shows: jsr middle      \ neither half shows while its middle is in a wall
  lda TN
  beq end
  inc TE
  jsr middle
  dec TE
end: rts
middle: lda TE
  asl a
  asl a
  tay
  clc
  lda H_BLOCKS+2,y
  adc #8
  pha
  lda H_BLOCKS+3,y
  adc #0
  tay
  pla
  jsr PIXEL_CELL
  sta TO+1
  lda TE
  asl a
  asl a
  tay
  lda H_BLOCKS,y
  pha
  lda H_BLOCKS+1,y
  tay
  pla
  jsr PIXEL_CELL
  ldy TO+1
  jsr SOLID_AT
  tax
  ldy TE
  lda BCOL,y
  and #1
  clc
  adc #$43
  cpx #0
  beq seen
  lda #$45
seen: sta BFALL,y
  rts
END-CODE
CODE TR_ROOM \ ceiling and doors
  lda LOOSE
  sta TE
one: ldy TE
  cpy H_BLOCKCOUNT
  bcs done
  lda H_BLOCKCOUNT
  sta TROOM
  lda BCOL,y
  bmi next
  cmp #$20
  bcc next
  bne door
  jsr TR_ROOF
  jmp next
door: ldx #0           \ is the block after it its upper half?
  lsr a
  bcs lone
  lda BCOL+1,y
  cmp #$41
  bne lone
  iny
  cpy H_BLOCKCOUNT
  bcs lone
  inx
lone: stx TN
  jsr TR_GATE
  lda TN
  beq next
  inc TE
next: inc TE
  lda H_BLOCKCOUNT     \ those that are cells again have left their places
  sec
  sbc TROOM
  clc
  adc TE
  sta TE
  bne one
done: rts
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
spurts: lda TR_DOWN
  beq none
  jsr TR_UNDER
none: pla
  tax
  lda #$B4
  ldy #$F3
  jsr IG_FAR
  lda AIDOL
  beq spears
  jsr TR_TAKEN
spears: lda #$AD       \ AREA_BEFORE of area-cells.fth: spears, and what falls under the idol
  ldy #$F3
  jsr IG_FAR
  lda TR_COUNT
  ora TR_DOWN
  bne some
  rts
some: stx TSTACK
  lda #$FF
  sta TR_NLORD
  lda TR_DOWN
  and #2
  sta TMOVED
  lda #0
  sta TN
  lda TR_COUNT
  beq room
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
room: lda TR_DOWN
  beq moved
  lda #1
  sta TR_DOWN
  jsr TR_ROOM
moved: lda TMOVED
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
