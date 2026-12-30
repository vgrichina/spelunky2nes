\ gen-temple.fth: levels 13-15 with sacrifice pit, golden door and City of Gold. After gen-areas.fth, which has the map
\ of the RAM, and gen-shared.fth. The way is in gen-way.fth, the templates are in gen-plan.fth. Same order of rolls as
\ reference/gen-temple.js; T1-T7 are the quirks listed at its head.
\ Q_temple, Q_templeB (nothing breaks it), Q_templeS (of a shop), Q_ruby, Q_rubyB: 80-84; Q_lush, Q_lushB: 85, 86.
\ Lava is what water is elsewhere: Q_water is its number, mark 80 lies on it. In MASKS bit 2 stands for lush walls and
\ trees, 4 for blocks, 8 for stone doors. Other marks: 40 a tomb lord's lower right part, 20 gold bars above, or on
\ spikes: a statue behind them.
HEX
6FF2 CONSTANT DOORLESS \ 1: the golden door is still to come
6FF3 CONSTANT DOORODDS
AE CONSTANT LORD     \ 1: a tomb lord may come

\ --- bank 36: rooms, scrRoomGen4. The plan of each is made in bank 34, gen-plan.fth ---
CODE SORT \ A = mark: this block of the list has one of them
  ldy WBLK
  ora MASKS,y
  sta MASKS,y
  rts
END-CODE
CODE STONEPUT \ A = number: oTemple. In the City of Gold there are no gems in it
  pha
  lda HFLAGS3
  and #2
  bne city
  pla
  ldy #0
  jmp WALLPUT
city: pla
  ldx #L_sGTemple
  jsr SOLIDX
  jmp RANDOM
END-CODE
CODE BLOCKLOOK \ X = look of blocks
  ldx #L_sPushBlock
  lda HFLAGS3
  and #2
  beq out
  ldx #L_sGoldBlock
out: rts
END-CODE
CODE FILL ( -- code ) \ on to the next cell that has something rare, FF at the end
  stx SAVEX
next: jsr NEXTCELL
  bcc more
  lda #$FF
rare: ldx SAVEX
  dex
  dex
  sta 0,x
  lda #0
  sta 1,x
  rts
more: ldy CELLNR
  lda BUF,y
  beq next
  cmp #FIRST_RARE
  bcs rare
  tay
  lda jl,y
  sta VEC
  lda jh,y
  sta VEC+1
  jmp (VEC)
jl: .byte <next <one <two <three <ruby <ladder <top <seven <push <door <wall <smooth <lava <lush <tree <trap
jh: .byte >next >one >two >three >ruby >ladder >top >seven >push >door >wall >smooth >lava >lush >tree >trap
one: ldy #SELF
  lda (KB),y
  bmi next
  ldy #O_T319
  jsr CHANCE
  bcc lush
  ldy #O_T320
  bne half
two: ldy #O_T323
  jsr CHANCE
  bcs next
  ldy #SELF
  lda (KB),y
  bmi next
  ldy #O_T325
half: jsr CHANCE
  bcs stone
  lda #4
  jsr SORT
  jsr BLOCKLOOK
  lda #Q_block
solid: jsr SOLIDX
  jmp next
three: ldy #SELF
  lda (KB),y
  bmi out
  ldy #O_T330
  jsr CHANCE
  bcc lava
stone: lda #Q_temple
stone2: jsr STONEPUT
out: jmp next
ruby: lda #Q_ruby
  bne stone3
wall: lda #Q_templeS
stone3: ldy #SELF
  tax
  lda (KB),y
  bmi out
  txa
  bne stone2
smooth: lda #Q_templeS
  bne stone2
lush: lda #2
  jsr SORT
  lda #Q_lush
  ldy #3
  jsr WALLPUT
  jmp next
lava: lda #Q_water
  ldx #L_sLava
  jsr SOFTX
  jsr RANDOM           \ when it first spurts
  jmp next
ladder: lda #Q_ladder
  ldx #L_sLadder
soft: jsr SOFTX
  jmp next
top: lda #Q_ladderTop
  ldx #L_sLadderTop
  bne soft
seven: ldy #O_T340
  jsr CHANCE
  bcs out
  lda #Q_spikes
  ldx #L_sSpikes
  bne soft
push: ldy #O_T341
  jsr CHANCE
  bcs out
  jsr BLOCKLOOK
  lda #Q_pushBlock
  bne solid
trap: jsr RANDOM
  lda #Q_trapBlock
  ldx #L_sSkullBlock
  bne solid
tree: lda #2         \ it may end in the next block of the list
  jsr SORT
  jsr TREE
  lda #2
  jsr SORT
  jmp next
door: jsr DOWN       \ first the block below; nothing breaks the one below the exit
  lda #Q_temple
  ldx DOORK
  cpx #Q_entrance
  beq b
  lda #Q_templeB
b: jsr STONEPUT
  jsr UP
  ldy #0
  ldx #L_sEntrance
  lda DOORK
  cmp #Q_entrance
  beq in
  ldy #4
  ldx #L_sExit
in: lda COL
  sta HSTART,y
  lda ROW
  sta HSTART+1,y
  lda RMX
  sta HSTART+2,y
  lda RMY
  sta HSTART+3,y
  lda DOORK
  jmp soft
END-CODE
CODE BARS \ gold bars reach to the edge of their cell: the block below takes no other treasure
  ldy #BLW
  lda (MB),y
  ora #$20
  sta (MB),y
  lda #T_goldBars
  jmp PUT
END-CODE
CODE LORDMARKS \ his lower right part is the only corner of a cell he covers
  ldy #BLW+1
  lda (MB),y
  ora #$40
  sta (MB),y
  rts
END-CODE
CODE STONEDOOR \ T4: two cells high behind two false walls. It is a block, but no look at a corner finds it
  stx SAVEX
  lda #8
  jsr SORT
  lda #0
  jsr ENTRY
  ldx #L_sTemple
  lda HFLAGS3
  and #2
  beq a1
  ldx #L_sGTemple
a1: ldy #SELF
  lda #Q_stoneDoor
  sta (KB),y
  txa
  sta (LB),y
  ldy #BLW
  sta (LB),y
  lda #Q_stoneDoorLow
  sta (KB),y
  ldx SAVEX
  rts
END-CODE
CODE LADY-XOC \ 5x6 blocks
  stx SAVEX
  lda #0
  sta TRIES
r: lda CC
  sta COL
c: jsr AIM
  ldy TRIES
  ldx XOC_LOOK,y
  lda XOC_NUMBER,y
  jsr SOLIDX
  inc COL
  inc TRIES
  lda TRIES
  cmp #5
  beq row
  cmp #10
  beq row
  cmp #15
  beq row
  cmp #20
  beq row
  cmp #25
  beq row
  cmp #30
  bne c
  ldx SAVEX
  rts
row: inc ROW
  bne r
END-CODE
: LOOT ( -- )
  O_T366 ODDS? IF T_rubyBig 0 THING! EXIT THEN
  O_T367 ODDS? IF T_sapphireBig 0 THING! EXIT THEN
  O_T368 ODDS? IF T_emeraldBig 0 THING! EXIT THEN BARS ;
: RARE \ what LETTER stands for
  C_t_ IS? IF LOOT EXIT THEN                                   \ first: a level can have a hundred
  FURNITURE
  C_l_ IS? IF T_lamp 0 THING! EXIT THEN
  C_p_ IS? IF T_lampRed 0 THING! EXIT THEN
  C_u_ IS? IF T_dice 1 6 RAND THING! EXIT THEN
  C_c_ IS? IF O_T361 ODDS? IF T_chest ELSE T_crate THEN 0 THING! EXIT THEN
  C_x_ IS? IF SACRIFICE EXIT THEN
  C_X IS? IF LADY-XOC EXIT THEN
  C_I IS? IF 1 0 AT-CELL T_goldIdol 0 THING! 0 IDOLMARKS EXIT THEN
  C_both IS? IF T_damsel 0 THING! 1 0 AT-CELL T_goldIdolMiddle 0 THING! IDOL_MIDDLE IDOLMARKS EXIT THEN
  C_C IS? IF L_sPushBlock Q_ceilingTrap SOLID! EXIT THEN
  C_door IS? IF STONEDOOR EXIT THEN
  C_lord IS? IF T_tombLord GIANT LORDMARKS THEN ;
: PHASE-FILL
  OPENROOM  BEGIN FILL DUP LETTER C!  FF = 0 = WHILE  CENTRE RARE  0 0 AT-CELL  REPEAT
  LASTROOM? IF PRUNE-ALL ELSE ANOTHER THEN ;

\ --- bank 39: inhabitants, scrInitLevel 194-226 and scrEntityGen 380-519 ---
CODE FATE
  lda HSTATE
  and #6
  bne light
  ldy #DARKNESS
  jsr CHANCE
  bcs light
  lda HSTATE
  ora #2
  sta HSTATE
  inc DARK
light: lda #1
  sta LORD
  lda LEVEL
  sec                \ which odds of bones
  sbc #13
  sta BOFF
  beq a1
  ldy #O_E385
  jsr CHANCE
  bcc a1
  dec LORD
a1: lda LEVEL
  cmp #14
  bne out
  inc DOORLESS
  lda #GOLDCHANCE
  sta DOORODDS
out: rts
END-CODE
CODE STONES? \ A = number: carry clear if oTemple
  sec
  sbc #Q_temple
  cmp #STONES
  rts
END-CODE
CODE GOLDEN \ the golden door, on the block here. Nothing breaks that
  lda #0
  sta DOORLESS
  lda HFLAGS3
  ora #1
  sta HFLAGS3
  ldy #SELF
  lda (KB),y
  ldx #Q_templeB
  cmp #Q_ruby
  bcc set
  ldx #Q_rubyB
  cmp #Q_lush
  bcc set
  ldx #Q_lushB
  cmp #Q_block
  bcc set
  bne up
  ldx #Q_blockB
set: cmp #$80        \ a stone door stays
  bcc up
  txa
  sta (KB),y
up: jsr UP
  lda #Q_goldDoor
  ldx #L_sGoldDoor
  jsr SOFTX
  jmp DOWN
END-CODE
CODE FALLBACK \ TW: none has won, so the first that has air above
  lda DOORLESS
  beq out
  lda ROW
  bmi out
  cmp #3
  bcc out
  ldy #ABV
  lda (KB),y
  bpl GOLDEN
out: rts
END-CODE
CODE LORDROOM? \ carry clear if nothing solid is in 2x2 cells above and one pixel right of them
  lda COL            \ right of the map nothing is
  eor #$2A
  beq clear
  ldy #ABV
  jsr two
  bcs no
  ldy #ABV2
two: lda (KB),y
  cmp #Q_stoneDoor
  bcs no
  iny
  lda (KB),y
  cmp #Q_stoneDoor
  bcs no
  iny
  lda (KB),y
  asl a
no: rts
clear: clc
  rts
END-CODE
CODE DENIZENS \ all that one solid can bring
  ldy #O_E394
  jsr CHANCE
  bcs a1
  ldy #ABV
  lda (KB),y
  bmi a1
  cmp #Q_spikes
  bne a0
  lda (MB),y         \ see UNSPIKE
  ora #$20
  sta (MB),y
a0: dec ROW
  jsr UP
  ldy #P_STATUES
  jsr PIC
  inc ROW
  inc ROW
  jsr AIM
a1: jsr INSHOP
  bcc a2
  rts
a2: ldy #SELF
  lda (KB),y
  sta SK
  ldy #ABV
  lda (KB),y
  bmi scarab
  lda DOORLESS
  beq spear
  lda ROW
  cmp #3
  bcc spear
  lda DOORODDS
  jsr BELOW
  cmp #0
  beq gate
  dec DOORODDS
  bne scarab
gate: jsr GOLDEN
  jmp scarab
spear: lda SK
  cmp #Q_tree
  beq scarab
  cmp #Q_sacAltarLeft
  beq scarab
  cmp #Q_sacAltarRight
  beq scarab
  lda ROW
  beq scarab
  ldy #ABV
  lda (MB),y
  bmi scarab
  and #8
  bne scarab
  jsr UP2
  bmi scarab
  ldy #LEFT
  lda (KB),y
  ldy #RIGHT
  and (KB),y
  bmi scarab
  ldy #BLW
  lda (KB),y
  bpl scarab
  jsr SEAM
  bcs scarab
  ldy #O_E420
  jsr CHANCE
  bcs scarab
  jsr AWAY
  bcc scarab
  ldy #ABV2-1        \ else it could block lava
  lda (KB),y
  iny
  iny
  and (KB),y
  bmi scarab
  jsr SPEARS
scarab: lda DARK
  beq beasts
  lda ROW            \ y < H - 64
  clc
  adc #4
  cmp HROWS
  bcs beasts
  ldy #BLW
  lda (KB),y
  bmi beasts
  ldy #BLW2
  lda (KB),y
  bmi beasts
  lda (MB),y
  ldy #BLW
  ora (MB),y
  bmi beasts
  ldy #O_E449
  jsr CHANCE
  bcs beasts
  lda #21
  jsr BELOW
  clc
  adc #10
  sta EXTRA
  lda #T_scarab
  ldy #BLW
  jsr BEAST
beasts: ldy COL       \ none in the first room, nor on the floor below it
  lda ROOMCOL,y
  cmp STARTX
  bne a8
  lda ROW
  cmp #10
  bcc treasure
a8: lda ROW
  cmp #2
  bcc treasure
  ldy #ABV
  lda (KB),y
  bmi treasure
  lda (MB),y
  and #$40
  bne treasure
  lda LORD
  beq caveman
  jsr LORDROOM?
  bcs caveman
  ldy #O_E460
  jsr CHANCE
  bcs caveman
  dec LORD
  dec ROW
  jsr UP
  ldy #RIGHT
  jsr part
  ldy #BLW
  jsr part
  jsr LORDMARKS
  ldy #BLW+1
  jsr part
  ldy #SELF
  lda #T_tombLord
  jsr BEAST
  inc ROW
  inc ROW
  jsr AIM
  jmp treasure
caveman: ldy #O_E465
  jsr CHANCE
  lda #T_caveman
  bcc above
  ldy #O_E466
  jsr CHANCE
  lda #T_hawkman
  bcc above
  ldy #O_E467
  jsr CHANCE
  bcs treasure
  jsr UP
  ldx #L_sSmashTrap
  lda DARK
  beq a3
  ldx #L_sSmashTrapLit
a3: lda #Q_smashTrap
  jsr SOLIDX
  lda #4             \ which way it will go
  jsr BELOW
  sta EXTRA
  lda #T_smashTrap
  ldy DARK
  beq a4
  lda #T_smashTrapLit
a4: jsr PUT
  jsr DOWN
  jmp treasure
above: ldy #ABV
  jsr BEAST
treasure: lda SK
  cmp #Q_sacAltarLeft
  beq a5
  cmp #Q_sacAltarRight
  beq a5
  jmp TREASURES
a5: rts
part: lda (MB),y
  ora #8
  sta (MB),y
  rts
END-CODE
CODE UNSPIKE \ the block here is gone, and with it the spikes on it
  ldy #ABV
  lda (KB),y
  cmp #Q_spikes
  bne out
  lda #0
  sta (KB),y
  lda (MB),y
  and #$20
  beq bare
  lda PICS+P_STATUES+4
  bne set
bare: sec
  lda ROW
  sbc #1
  and #3
  asl a
  asl a
  sta T
  lda COL
  and #3
  ora T
  tay
  lda CAVE,y
set: ldy #ABV
  sta (LB),y
out: rts
END-CODE
CODE BLOCK? \ carry clear if oBlock is here
  ldy #SELF
  lda (KB),y
  cmp #Q_block
  beq yes
  cmp #Q_blockB
  beq yes
  sec
  rts
yes: clc
  rts
END-CODE
CODE ARROWS \ scrEntityGen 497-519: blocks become traps
  jsr BLOCK?
  bcs out
  jsr INSHOP
  bcs out
  ldy #O_E504
  jsr CHANCE
  bcs out
  sec                \ how far from the entrance?
  lda COL
  sbc HSTART
  jsr abs
  sta TK
  sec
  lda ROW
  sbc HSTART+1
  jsr abs
  bne a1
  ldy TK
  cpy #9
  bcc out
a1: cmp #4
  bcs far
  tax
  ldy TK
  cpy #4
  bcs far
  lda SQUARES,y
  clc
  adc SQUARES,x
  cmp #10
  bcs far
out: rts
abs: bpl a2
  eor #$FF
  clc
  adc #1
a2: cmp #0
  rts
far: ldy #RIGHT
  lda (KB),y
  bpl right
  ldy #LEFT-1
  jsr free
  bcs right
  ldy #LEFT
  jsr free
  bcs right
  lda #Q_arrowLeft
  ldx #L_sArrowTrapLeft
  ldy DARK
  beq set
  ldx #L_sArrowTrapLeftLit
  bne set
free: lda (KB),y
  cmp #Q_stoneDoor
  rts
right: ldy #LEFT
  lda (KB),y
  bpl out
  ldy #RIGHT
  jsr free
  bcs out
  ldy #RIGHT+1
  jsr free
  bcs out
  ldy #RIGHT+2
  lda (KB),y
  bmi out
  lda #Q_arrowRight
  ldx #L_sArrowTrapRight
  ldy DARK
  beq set
  ldx #L_sArrowTrapRightLit
set: ldy #SELF
  sta (KB),y
  txa
  sta (LB),y
  jmp UNSPIKE
END-CODE
CODE INHABIT
  stx SAVEX
  jsr DOORMARKS
  lda #<DENIZENS
  sta VEC
  lda #>DENIZENS
  sta VEC+1
  lda #0
  jsr EACH
  lda DOORLESS
  beq a1
  lda #<FALLBACK
  sta VEC
  lda #>FALLBACK
  sta VEC+1
  lda #0
  jsr EACH
a1: lda #<ARROWS
  sta VEC
  lda #>ARROWS
  sta VEC+1
  lda #4
  jsr EACHSOME
  ldx SAVEX
  rts
END-CODE

\ --- the same bank: scrSetupWalls and the end ---
CODE FALSEWALLS
  ldy #SELF
  lda (KB),y
  cmp #Q_stoneDoor
  bne out
  lda #1
  sta PN
  jsr STONELOOK
  jsr DOWN
  jsr STONELOOK
  jmp UP
out: rts
END-CODE
CODE LAVALOOK \ T7: lava below a surface has a surface too
  ldy #SELF
  lda (MB),y
  and #$8E
  sta (MB),y
  ldy #ABV
  lda (KB),y
  bmi out
  lda (MB),y
  bpl top
  and #$70
  cmp #$10
  bne out
top: ldy #SELF
  lda (MB),y
  ora #$10
  sta (MB),y
  lda ROW
  cmp TOPS
  bcs a2
  sta TOPS
a2: cmp TOPEND
  bcc a3
  sta TOPEND
a3: ldy #O_W413
  jsr CHANCE
  bcs out
  ldy #SELF
  lda (KB),y
  cmp #Q_web         \ no spurts below a web, which is gone after a step
  beq out
  lda (MB),y
  ora #SPURT
  sta (MB),y
out: rts
END-CODE
CODE PUSHES \ blocks on temple walls and not beside lava, T6: a surface is no lava here
  jsr BLOCK?
  bcs out
  ldy #BLW
  lda (KB),y
  jsr STONES?
  bcs out
  ldy #LEFT
  jsr lava
  beq out
  ldy #RIGHT
  jsr lava
  beq out
  ldy #O_W466
  jsr CHANCE
  bcs out
  ldy #SELF
  lda #Q_pushBlock
  sta (KB),y
  jmp UNSPIKE
lava: lda (MB),y
  and #$F0
  cmp #$80
out: rts
END-CODE
CODE WALLS
  stx SAVEX
  lda #<LUSHWALL     \ and the tops of the trees
  sta VEC
  lda #>LUSHWALL
  sta VEC+1
  lda #2
  jsr EACHSOME
  lda #<TEMPLEWALL
  sta VEC
  lda #>TEMPLEWALL
  sta VEC+1
  lda #0
  jsr EACH
  lda #<FALSEWALLS
  sta VEC
  lda #>FALSEWALLS
  sta VEC+1
  lda #8
  jsr EACHSOME
  lda WATERS
  beq a1
  lda #<LAVALOOK
  sta VEC
  lda #>LAVALOOK
  sta VEC+1
  lda #Q_water
  jsr EACH
a1: lda #<PUSHES
  sta VEC
  lda #>PUSHES
  sta VEC+1
  lda #4
  jsr EACHSOME
  lda #<BRANCHLOOK
  sta VEC
  lda #>BRANCHLOOK
  sta VEC+1
  lda #Q_treeBranch
  jsr EACH
  jsr TWIGS
  jsr TOPROWS
  ldx SAVEX
  rts
END-CODE
: PHASE-LIFE FATE INHABIT FLARES WALLS SPECKS GUARD SIFT KINDS SHARED REPORT PLACED ;
DECIMAL
