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
TN CONSTANT AREC
0D CONSTANT TE         \ its block, FF = rests
0E CONSTANT TS         \ BCOL
0F CONSTANT TV         \ speed
10 CONSTANT TK         \ something is on its side
11 CONSTANT TMOVED
12 CONSTANT TO         \ the old place
14 CONSTANT TO_LEFT    \ in TR_STRIKES: he is not right of the nearest one's middle
15 CONSTANT TO_DIR     \ and the way that one goes
E7 CONSTANT GXROW
GY 1 + CONSTANT DOOR_KIND
16 CONSTANT TA
17 CONSTANT TC0
18 CONSTANT TC1
19 CONSTANT TW
1A CONSTANT TDX        \ in half pixels from the trap to him, words
TDX 1 + CONSTANT TDX_HIGH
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
CODE TR_HAS_LAVA ( -- f )
  jsr TR_THING
  bcc dry
  tay
  lda TR_LIQUID,y
  bne result
dry: lda #0
result: dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE

LIST: TR_NOTE ( type slot -- slot )
  OVER TR_IDOL = IF
    NIP  PTR @ 1+ C@ TR_IDOLC C!  PTR @ 2 + C@ TR_IDOLR C! EXIT
  THEN
  OVER DUP TR_SMASH = SWAP TR_SMASHLIT = OR IF
    SWAP TR_SMASHLIT = IF 80 ELSE 0 THEN
    PTR @ 3 + C@ OR OVER TR_DIR + C!
    PTR @ 2 + C@ OVER TR_ROW + C!
    PTR @ 1+ C@ OVER TR_COL + C!  1+
  ELSE NIP THEN ;

LIST: TR_INIT
  10 FOR FF R@ 1- TR_COL + C! NEXT
  0 TR_DOWN C!  FF TR_IDOLC C!
  THINGS PTR !
  0 BEGIN PTR @ C@ OVER 10 U< AND PTR 1+ C@ 0<> AND WHILE
    PTR @ C@ SWAP TR_NOTE
    DUP 10 U< IF PTR @ 4 + PTR ! THEN
  REPEAT TR_COUNT C!
  TR_COUNT C@ FOR
    R@ 1- TR_COL + C@ GX C!
    R@ 1- TR_ROW + C@ GXROW C!
    TR_HAS_LAVA IF R@ 1- TR_DIR + DUP C@ 40 OR SWAP C! THEN
  NEXT ;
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
CODE TR_APPLY_CELL ( kind look col row -- ok )
  jmp CHANGE_CELL
END-CODE
LIST: TR_CHANGE ( look -- ok )
  DOOR_KIND C@ SWAP GX C@ GXROW C@ TR_APPLY_CELL ;

CODE TR_CELL \ A is the look. Z clear when the cell changed.
  dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  jsr TR_CHANGE
  lda 0,x
  inx
  inx
  cmp #0
  rts
END-CODE

LIST: TR_NEW_BLOCK ( look -- slot | -1 )
  H_BLOCKCOUNT C@ 20 U< 0= IF DROP -1 EXIT THEN
  TR_CHANGE 0= IF -1 EXIT THEN
  H_BLOCKCOUNT C@
  1 OVER BSTAT + C!
  0 OVER BOLDX + C!
  0 OVER BUNDER + C!
  DUP DUP + DUP + H_BLOCKS +
  GX C@ 10 * OVER !
  GXROW C@ 10 * SWAP 2 + !
  1 H_BLOCKCOUNT C@ + H_BLOCKCOUNT C! ;

CODE TR_GROUND_LOOK ( -- look )
  jsr TR_CAVE
  dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE TR_HIDDEN_KIND ( -- kind )
  jsr TR_THING
  bcs known
  lda #K_NOTHING
known: dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
LIST: TR_BEHIND_LOOK ( -- look )
  0 BEGIN
    DUP ['] TR_KINDS 2 + + C@ DUP 0= IF 2DROP TR_GROUND_LOOK EXIT THEN
    DOOR_KIND C@ = IF
      ['] TR_LOOKS 2 + + C@ DUP 0= IF DROP TR_GROUND_LOOK THEN EXIT
    THEN
    1+
  0 UNTIL ;

LIST: TR_RELEASE ( trap -- block | -1 )
  DUP TR_COL + C@ GX C!
  DUP TR_ROW + C@ GXROW C!
  DUP GY C!
  TR_HIDDEN_KIND DOOR_KIND C!
  DROP TR_BEHIND_LOOK TR_NEW_BLOCK DUP -1 = IF EXIT THEN
  GY C@ OVER BROW + C!
  GY C@ TR_DIR + C@ 80 AND IF 41 ELSE 40 THEN OVER BFALL + C!
  GY C@ TR_DIR + C@ 3 AND OVER BCOL + C!
  FF GY C@ TR_COL + C! ;

CODE TR_LIFT \ Y selects the resting trap. Carry set and Y is the new block.
  dex
  dex
  sty 0,x
  lda #0
  sta 1,x
  jsr TR_RELEASE
  ldy 0,x
  inx
  inx
  cpy #$FF
  beq full
  sec
  rts
full: clc
  rts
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
H_BLOCKS CONSTANT DOOR_X_LO
H_BLOCKS 1 + CONSTANT DOOR_X_HI
H_BLOCKS 2 + CONSTANT DOOR_Y_LO
H_BLOCKS 3 + CONSTANT DOOR_Y_HI
TO 1 + CONSTANT DOOR_MIDDLE_ROW
BCOL 1 + CONSTANT DOOR_ABOVE_COL

CODE TR_SLOT
  ldx TE
  rts
END-CODE
CODE TR_CORNER
  lda TE
  asl a
  asl a
  tax
  rts
END-CODE

TX 1 + CONSTANT TX_HIGH
TY 1 + CONSTANT TY_HIGH
TDX CONSTANT T0
TDX_HIGH CONSTANT T1
CODE TR_PLACE \ TN selects the trap. Carry set: TX, TY, TE and TS are ready.
  .fast LOCATE-TRAP r3-game-trap-motion.fth rts
place_found: sec
  rts
place_missing: clc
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
CODE TR_LINE
  lda TV
  and #1
  clc
  adc #1
  rts
END-CODE
CODE TR_AHEAD \ Z clear: yes
  lda TV
  and #1
  asl a
  tay
  lda TDX+1,y
  bmi small
  lda TDX,y
  cmp #16
  beq neither
  bcc small
  lda TV
  eor #2
  and #2
  rts
small: lda TV
  and #2
  rts
neither: lda #0
  rts
END-CODE
CODE TR_BLOCKED
  lda TV
  ldy #1
  jmp TR_WALL
END-CODE
CODE TR_DEPTH \ A = steps since block TE went down a pixel
  ldy TE
  lda BUNDER,y
  rts
END-CODE
CODE TR_DEEPEN \ A = those steps
  ldy TE
  sta BUNDER,y
  rts
END-CODE
CODE TR_LOOSE \ trap TN is a block now, if it was none. Carry set: done, TE its block, the last, and TS its state
  ldy TN
  lda TR_COL,y
  bmi off
  ldx TSTACK
  jsr TR_LIFT
  bcc no
  inc TMOVED
off: ldy H_BLOCKCOUNT
  dey
  sty TE
  lda BCOL,y
  sta TS
  sec
no: rts
END-CODE
CODE TR_REACH \ carry set: he is less than 180 half pixels away both ways
  ldx #0
  jsr TR_FAR
  bcc out
  ldx #2
  jmp TR_FAR
out: rts
END-CODE
CODE TR_LINES \ A = 1 he is in its rows: right 0, left 2. 2 in its columns: down 1, up 3
  ldx #2
  jsr TR_NEAR
  lda #0
  rol a
  sta TK
  ldx #0
  jsr TR_NEAR
  lda #0
  rol a
  asl a
  ora TK
  rts
END-CODE
CODE TR_WAY \ A = TV, the way it goes; 4 nowhere
  .fast WHICH-WAY trap-way.fth lda TV
  rts
END-CODE
CODE TR_CROWDED \ carry set: five are under way, no more at once
  ldy H_BLOCKCOUNT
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
few: clc
  rts
END-CODE
CODE TR_GOES \ block TE sets off, the way TV
  ldy TE
  lda TV
  ora #4
  sta BCOL,y
  lda BOLDX,y
  and #15
  sta BOLDX,y
  rts
END-CODE
CODE TR_IDLE \ it waits for him. The rule: forth/stitch/trap-idle.fth
  .fast IDLE trap-idle.fth rts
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
CODE TR_CONTACT_BOX \ A and Y: near and far edges in half pixels
  sta TA
  sty TW
  ldx #0
  jsr axis
  ldx #2
axis: lda TA
  jsr TR_AT
  sta TL,x
  sty TL+1,x
  lda TW
  jsr TR_AT
  sta TR,x
  sty TR+1,x
  rts
END-CODE
CODE TR_LORD \ carry set: its expanded box touches a tomb lord
  .fast TRAP-MEETS-LORD r3-game-trap-lord.fth rts
intersects_lord:
  .fast LORD-OVERLAP r3-game-trap-lord.fth rts
any_slot: ldx #63
  rts
touch_lord: sec
  rts
miss_lord: clc
  rts
END-CODE
CODE TR_LIQUID_AT \ A, Y = column and row. A = dry, lava or surface.
  jsr CELL_PTR
  bcc dry
  ldy #0
  lda (PTR),y
  tay
  lda TR_LIQUID,y
  rts
dry: lda #0
  rts
END-CODE
CODE TR_LAVA \ carry set: the inset box is in lava
  .fast TRAP-IN-LAVA r3-game-trap-lava.fth rts
lava_here: sec
  rts
no_lava: clc
  rts
END-CODE
CODE TR_ROUND \ Round axis A to the nearest even pixel at a tie.
  tax
  lda #0
  jsr TR_AT
  sta TW
  sty TK
  rts
END-CODE
CODE TR_STORE \ record the pixel position and keep the fraction in BOLDX
  .fast SAVE-HALF-POSITION r3-game-trap-motion.fth rts
END-CODE
CODE TR_SINKS \ lava has it
  .fast START-SINKING r3-game-trap-motion.fth rts
depth: .byte 20 30 20 10
END-CODE
CODE TR_ALONG \ TA half pixels the way A
  tay
  and #1
  asl a
  tax
  tya
  and #2
  beq on
  sec
  lda #0
  sbc TA
  jmp TR_GO
on: lda TA
  jmp TR_GO
END-CODE
CODE TR_KEEP
  ldx #3
o: lda TX,x
  sta TO,x
  dex
  bpl o
  rts
END-CODE
CODE TR_AGAINST
  lda TS
  and #3
  ldy #0
  jmp TR_WALL
END-CODE
CODE TR_INSIDE
  lda TS
  and #3
  ldy #1
  jmp TR_WALL
END-CODE
CODE TR_BACK \ A half pixels against its way
  sta TA
  lda TS
  eor #2
  jmp TR_ALONG
END-CODE
CODE TR_ONWARD
  lda TV
  sta TA
  lda TS
  jmp TR_ALONG
END-CODE
CODE TR_WASFREE \ Z clear: yes
  jsr swap
  lda #3
side: pha
  ldy #0
  jsr TR_WALL
  bne near
  pla
  sec
  sbc #1
  bpl side
  jsr swap
  lda #1
  rts
near: pla
  jsr swap
  lda #0
  rts
swap: ldx #3
s: lda TX,x
  ldy TO,x
  sta TO,x
  sty TX,x
  dex
  bpl s
  rts
END-CODE
CODE TR_RESTS
  .fast STOP-TRAP gameb-smash.fth rts
END-CODE
CODE TR_ATTACK
  .fast STRIKE trap-strike.fth jsr TR_LAVA
  bcc dry
  jmp TR_SINKS
dry: jmp TR_STORE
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
CODE TR_LOWER \ block TE goes down a pixel
  ldy TE
  jmp TR_SINK
END-CODE
CODE TR_DROWNED \ carry set: lava just above the block
  .fast LAVA-ABOVE r3-game-trap-lava.fth rts
lava_here: sec
  rts
no_lava: clc
  rts
END-CODE
CODE TR_GONE \ block TE is no more
  ldy TE
  jmp TR_REMOVE
END-CODE
CODE TR_SUNK \ the rule: forth/stitch/trap-sunk.fth
  .fast SUNK trap-sunk.fth rts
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
$7F79 CONSTANT TR_HIT_FLAGS
H_VY 1 + CONSTANT H_VY_HIGH
CODE TR_HURT \ ten hearts
  .fast TRAP-HURTS gameb-smash.fth rts
END-CODE
CODE TR_THIRD \ A = 0, 1 or 2 by chance
  lda #3
  sta $5205
  .fast ROLLED random.fth rts
END-CODE
CODE TR_FLIES \ A, Y = his speed in whole pixels: to the side, up or down
  sta H_VX+1
  sty H_VY+1
  lda #0
  sta H_VX
  sta H_VY
  rts
END-CODE
CODE TR_LETGO \ he drops what he holds
  lda #$FF
  sta HELD
  sta HELD+1
  rts
END-CODE
CODE TR_STRIKES \ resting and moving traps can both touch the hero
  .fast STRIKING-TRAPS r3-game-traps.fth rts
apply_blow:
  .fast BLOW trap-blow.fth rts
measure_distance:
  ldx #0
  jsr TR_FAR
  bcc no_distance
  ldx #2
  jsr TR_FAR
  bcc no_distance
  ldx #0
  jsr square
  bcs no_distance
  sta TC0
  sty TC1
  ldx #2
  jsr square
  bcs no_distance
  adc TC0
  sta TC0
  tya
  adc TC1
  sta TC1
  sec
  rts
no_distance: clc
  rts
touching_hero:
  ldx #0
  lda #6
  ldy #21
  jsr within
  bcc no_touch
  ldx #2
  lda #7
  ldy #21
  jmp within
no_touch: rts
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
CODE TR_KIND_AT ( kind -- flag )
  lda 0,x
  jsr TR_KIND
  lda #0
  rol a
  sta 0,x
  rts
END-CODE

LIST: TR_DOOR_AT ( col -- flag )
  GX C!
  TR_IDOLR C@ 2 - GXROW C!
  K_STONEDOORLOW TR_KIND_AT
  GXROW C@ 1- GXROW C!
  IF K_STONEDOOR TR_KIND_AT ELSE 0 THEN ;

CODE TR_EXISTING_LOOK ( -- look )
  lda GX
  ldy GXROW
  jsr CELL_PTR
  jsr LOOK_PTR
  ldy #0
  lda (PTR),y
  dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
LIST: TR_BRICK_HALF ( half -- flag )
  K_BRICK DOOR_KIND C!
  TR_EXISTING_LOOK TR_NEW_BLOCK DUP -1 = IF 2DROP 0 EXIT THEN
  SWAP OVER BCOL + C!
  45 OVER BFALL + C!
  1 OVER BUNDER + C!
  FF SWAP BROW + C!
  -1 ;

LIST: TR_OPEN_COLUMN ( col -- )
  DUP TA C!
  TR_DOOR_AT 0= IF EXIT THEN
  GXROW C@ 1+ GXROW C!
  40 TR_BRICK_HALF 0= IF EXIT THEN
  GXROW C@ 1- GXROW C!
  41 TR_BRICK_HALF DROP ;

LIST: TR_OPEN_LEFT
  TR_IDOLC C@ 4 - FF AND DUP TR_DOOR_AT IF TR_OPEN_COLUMN EXIT THEN
  DROP TR_IDOLC C@ 3 + FF AND TR_OPEN_COLUMN ;

LIST: TR_OPEN_RIGHT
  TR_IDOLC C@ 3 + FF AND DUP TR_DOOR_AT IF TR_OPEN_COLUMN EXIT THEN
  DROP TR_OPEN_LEFT ;

LIST: TR_ROOF_BLOCK ( -- flag )
  K_NOTHING DOOR_KIND C!
  TR_GROUND_LOOK TR_NEW_BLOCK DUP -1 = IF DROP 0 EXIT THEN
  20 OVER BCOL + C!
  42 OVER BFALL + C!
  3 OVER BUNDER + C!
  FF SWAP BROW + C!
  -1 ;
LIST: TR_DROP_ROOF
  0 TK C!  0 TN C!
  BEGIN TN C@ 6 U< WHILE
    TR_IDOLC C@ TN C@ + 3 - GX C!
    TR_IDOLR C@ 6 - GXROW C!
    K_CEILING TR_KIND_AT IF TR_ROOF_BLOCK IF TK C@ 1+ TK C! THEN THEN
    TN C@ 1+ TN C!
  REPEAT ;

LIST: TR_TAKEN \ taking the idol releases the ceiling and opens the nearer door
  TR_IDOLC C@ 80 AND IF EXIT THEN
  TR_DROP_ROOF TK C@ 0= IF EXIT THEN
  0 AIDOL C!  3 TR_DOWN C!
  SHAKE_COUNT C@ 14 U< IF 14 SHAKE_COUNT C! THEN
  H_X @ TR_IDOLC C@ 10 * - 47 +
  DUP 0< IF DROP TR_OPEN_LEFT EXIT THEN
  80 U< IF TR_OPEN_LEFT THEN TR_OPEN_RIGHT ;

CODE TR_LANDS \ the block on the grid becomes a cell again. Carry set when done.
  sta TA
  .fast BLOCK-IN-CELL r3-game-doors.fth rts
write_block_cell:
  ldx TSTACK
  jmp TR_CELL
remove_block: ldy TE
  jmp TR_REMOVE
door_open: clc
  rts
door_stopped: sec
  rts
END-CODE
CODE TR_BELOW \ A = depth, Y and X = first and last columns. Z clear: occupied.
  sta TW
  sty TA
  stx TK
  .fast BELOW-DOOR r3-game-doors.fth jmp TR_HITS
END-CODE
CODE TR_STANDS \ Z clear: something is a pixel below block TE
  ldy #8
  ldx #8
  lda #17
  jmp TR_BELOW
END-CODE
CODE TR_JAMMED \ this piece of the ceiling has come down
  .fast STOP-CEILING gameb-smash.fth rts
END-CODE
CODE TR_MORE \ Z clear: block TE is more than a pixel above the grid
  lda TE
  asl a
  asl a
  tay
  lda H_BLOCKS+2,y
  and #15
  eor #15
  rts
END-CODE
CODE TR_SEALS \ carry set: block TE is a cell of the ceiling now
  lda #K_CEILING
  sta GY+1
  lda #L_CEILING
  jmp TR_LANDS
END-CODE
CODE TR_RISES \ something has filled the cell: a pixel back
  lda TE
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
  rts
END-CODE
CODE TR_ROOF \ the rule: forth/stitch/trap-roof.fth
  .fast ROOF trap-roof.fth rts
END-CODE
CODE TR_HEAD \ the door pushes the hero down. Carry set if he cannot move.
  .fast PUSH-HEAD r3-game-doors.fth rts
door_open: clc
  rts
door_stopped: sec
  rts
END-CODE
CODE DOOR_FASTER
  .fast QUICKEN-DOOR r3-game-doors.fth rts
END-CODE
CODE DOOR_STANDS
  lda #16
  ldy #0
  ldx #15
  jmp TR_BELOW
END-CODE
CODE DOOR_DOWN
  .fast LOWER-DOOR r3-game-doors.fth rts
END-CODE
CODE DOOR_LANDS
  .fast RESTING-DOOR r3-game-doors.fth rts
door_open: clc
  rts
door_stopped: sec
  rts
END-CODE
CODE DOOR_SHOWS \ a half is hidden while its middle is inside a wall
  .fast SHOW-DOOR r3-game-doors.fth rts
END-CODE
CODE TR_GATE \ TE is a door, TN = 1: with its upper half, the block after it. A pixel faster in each step, up to 6; through walls, until it stands on something
  .fast DOOR-FALLS door-falls.fth rts
END-CODE
CODE TR_ROOM \ ceiling and doors
  .fast FALLING-ROOM r3-game-traps.fth rts
END-CODE
CODE TR_FLOODED \ Z clear: lava behind trap TN
  ldy TN
  lda TR_DIR,y
  and #$40
  rts
END-CODE
CODE TR_TURN
  .fast TRAP-TURN trap-turn.fth rts
END-CODE
CODE TR_STEP \ X = data stack, stays: what they do to him, the lava that spurts (bank 52), spears (bank 45), then the traps before all other things
  lda LTIME
  cmp #1
  bne near_traps
  lda LTIME+1
  bne near_traps
  jsr TR_INIT
near_traps:
  txa
  pha
  .fast CONTACT-TRAPS r3-game-traps.fth pla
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
  .fast MOVING-TRAPS r3-game-traps.fth ldx TSTACK
  rts
rebuild_after_traps:
  jsr BLOCKS_REBUILD
  ldx #31              \ as UNREST of game-hero.fth: push blocks look again whether they lie on something
u: lda BSTAT,x
  and #5
  sta BSTAT,x
  dex
  bpl u
  .fast TRAPS-MOVED gameb-smash.fth ldx TSTACK
  lda #$9A             \ IG_LOOK of item-wake.fth: things that lie there feel it in this same step
  ldy #$FC
  jsr IG_FAR           \ keeps X, but the items use the byte of TSTACK themselves
  stx TSTACK
  rts
trap_hero_coords:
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
  rts
END-CODE
CODE TR_CELL_OF ( pixel -- col )
  lda 0,x
  ldy 1,x
  jsr PIXEL_CELL
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE

LIST: TR_LIFT_SLOT ( trap -- ) TR_RELEASE DROP ;

LIST: TR_IN_BOX? ( slot -- f )
  DUP TR_COL + C@ DUP C>S 0< IF 2DROP 0 EXIT THEN
  DUP TR_C0 C@ U< SWAP TR_C1 C@ SWAP U< OR IF DROP 0 EXIT THEN
  TR_ROW + C@ DUP TR_R0 C@ U< SWAP TR_R1 C@ SWAP U< OR 0= ;

LIST: TR_LIFTS
  AREA_NUMBER C@ 3 = IF
    BOX2 @ TR_CELL_OF TR_C0 C!
    BOX2 2 + @ TR_CELL_OF TR_R0 C!
    BOX2 @ SIZE2 @ + 1- TR_CELL_OF TR_C1 C!
    BOX2 2 + @ SIZE2 2 + @ + 1- TR_CELL_OF TR_R1 C!
    10 FOR R@ 1- TR_IN_BOX? IF R@ 1- TR_LIFT_SLOT THEN NEXT
  THEN ;
DECIMAL
