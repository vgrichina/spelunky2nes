\ gen.fth: the level generator, mines (levels 1-4). Same levels as reference/gen.js, byte for byte.
\ Code and tables are two 8 KB banks at C000. They call nothing outside and are entered through
\ their last bytes, see gen-demo.fth. Tables: compiler/gen-tables.js. Names in the comments
\ (scrEntityGen ...) are scripts of Spelunky, (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\
\ RAM, all of it free again afterwards:
\   zero page 90-CC (not CD-D2, the engine's NMI has those)
\   6600-664F room, 6650-66B5 stand-in rows   in the unused end of the KIND plane
\   74CC-7A5F a third plane of marks          where the live objects will be
\ LEVEL HEAD, 7AA0-7AC1:
\   in   +0 seed, 4 bytes, low first   +4 level   +6 hero: 0 spelunker, 1 damsel, 2 tunnel man
\   both +5 what a run remembers: 1 Udjat eye made, 2 dark level had, 4 no dark levels,
\           8 black market made, 10 murderer, 20 thief
\   out  +8 start: column, row, room x, room y   +C end: the same   +10 rooms, 4 rows of 4
\        +20 flags: 1 dark, 2 snake pit, 4 idol, 8 altar, 10 damsel, 20 giant spider,
\           40 locked chest, 80 key   +21 shop, 0 none, 1-7 as SHOPS in gen.js
HEX
7AA0 CONSTANT HEAD
HEAD 4 + CONSTANT HLEVEL
HEAD 5 + CONSTANT HSTATE
HEAD 6 + CONSTANT HHERO
HEAD 8 + CONSTANT HSTART
HEAD C + CONSTANT HEND
HEAD 10 + CONSTANT PATH
HEAD 20 + CONSTANT HFLAGS
HEAD 21 + CONSTANT HSHOP
6000 CONSTANT KPLANE
6910 CONSTANT LPLANE
74CC CONSTANT MPLANE  \ marks: 1 too near to a door or the idol, 2 a giant spider's right half
7220 CONSTANT GLIST
6600 CONSTANT BUF
6650 CONSTANT FAKE
90 CONSTANT RX        \ random numbers
92 CONSTANT RW
94 CONSTANT R
\ KB, LB, MB point 85 bytes before the current cell in the three planes, so that all its
\ neighbours are at small offsets: 1 two up, 42-44 up, 84-86 itself, 126-128 down, 169 two down.
96 CONSTANT KB
98 CONSTANT LB
9A CONSTANT MB
9C CONSTANT COL
9D CONSTANT ROW
9E CONSTANT RMX
9F CONSTANT RMY
A0 CONSTANT SAVEX
A1 CONSTANT LISTP
A3 CONSTANT SRCP
A5 CONSTANT CELLNR
A6 CONSTANT COLEND
A7 CONSTANT SKIPCELL
A8 CONSTANT BEASTROW
A9 CONSTANT LEVEL
AA CONSTANT DARK
AB CONSTANT DAMSEL
AC CONSTANT GENSPIDER
AD CONSTANT SPIDER
AE CONSTANT UDJAT
AF CONSTANT CHEST
B0 CONSTANT CHESTODDS
B1 CONSTANT EXTRA
B2 CONSTANT TK
B3 CONSTANT TL
B4 CONSTANT VEC
B6 CONSTANT T
B7 CONSTANT T2
B8 CONSTANT SHOPT
B9 CONSTANT SHOPSTOO
BA CONSTANT STARTX
BB CONSTANT ENDX
BC CONSTANT PX
BD CONSTANT PY
BE CONSTANT PN
C0 CONSTANT ALTAR
C1 CONSTANT IDOL
C2 CONSTANT DOORK
C3 CONSTANT TRIES
C4 CONSTANT KEY
C5 CONSTANT CC
C6 CONSTANT CR
C7 CONSTANT PTYPE
C8 CONSTANT IDOLC
C9 CONSTANT IDOLR
CA CONSTANT PIT

\ --- random numbers, CONTRACTS.md. A, R = the 16-bit word; X and Y stay ---
CODE ROLL
  lda RX+1           \ x ^= x << 7, high byte
  lsr a
  lda RX
  ror a
  eor RX+1
  sta RX+1
  ror a              \ its low byte and x ^= x >> 9 together
  eor RX
  sta RX
  eor RX+1           \ x ^= x << 8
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
  rts
END-CODE
CODE BELOW \ Y = odds: carry clear if R wins
  cmp ODDS_HIGH,y
  bcc yes
  bne yes            \ carry is set: no
  lda R
  cmp ODDS_LOW,y
yes: rts
END-CODE
CODE CHANCE \ Y = odds: roll, carry clear if won
  jsr ROLL
  jmp BELOW
END-CODE
CODE ROLLN \ A = n, 0-255: roll, A = 0 .. n-1
  sta $5205
  jsr ROLL
  lda R
  sta $5206
  lda $5206
  sta R
  lda R+1
  sta $5206
  clc
  lda $5205
  adc R
  lda $5206
  adc #0
  rts
END-CODE
CODE RUBBLE \ a block breaks: 12 rolls for places that nobody sees
  ldx #12
l: jsr ROLL
  dex
  bne l
  rts
END-CODE
CODE RAND ( a b -- n )
  sec
  lda 0,x
  sbc 2,x
  clc
  adc #1
  jsr ROLLN
  inx
  inx
  clc
  adc 0,x
  sta 0,x
  rts
END-CODE
CODE FLAG \ carry clear = true
  lda #$FF
  bcc yes
  lda #0
yes: sta 0,x
  sta 1,x
  rts
END-CODE
CODE ODDS? ( odds -- f )
  ldy 0,x
  jsr CHANCE
  jmp FLAG
END-CODE

\ --- cells ---
CODE AIM \ point at COL, ROW
  lda ROW
  sta $5205
  lda #42
  sta $5206
  clc
  lda $5205
  adc COL
  tay
  lda $5206
  adc #0
  sta T
  clc
  tya
  adc #<KPLANE-85
  sta KB
  lda T
  adc #>KPLANE-85
  sta KB+1
  clc
  tya
  adc #<LPLANE-85
  sta LB
  lda T
  adc #>LPLANE-85
  sta LB+1
  clc
  tya
  adc #<MPLANE-85
  sta MB
  lda T
  adc #>MPLANE-85
  sta MB+1
  rts
END-CODE
CODE SHIFT \ A = 0-255 cells ahead
  tay
  clc
  adc KB
  sta KB
  bcc a1
  inc KB+1
a1: tya
  clc
  adc LB
  sta LB
  bcc a2
  inc LB+1
a2: tya
  clc
  adc MB
  sta MB
  bcc a3
  inc MB+1
a3: rts
END-CODE
CODE DOWN
  inc ROW
  lda #42
  jmp SHIFT
END-CODE
CODE UP
  dec ROW
  jmp AIM
END-CODE
CODE OPENROOM \ before the first cell of room RMX, RMY
  lda RMX            \ 10 rx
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
  sta SKIPCELL
  jsr AIM
  lda RMY
  asl a
  asl a
  ora RMX
  tay
  lda PATH,y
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
  inc KB
  bne a1
  inc KB+1
a1: inc LB
  bne a2
  inc LB+1
a2: inc MB
  bne a3
  inc MB+1
a3: clc
out: rts
row: sbc #9
  sta COL
  inc ROW
  lda #33
  jsr SHIFT
  clc
  rts
END-CODE
CODE SOLID \ A = kind, X = look
  ldy #85
  sta (KB),y
  txa
  sta (LB),y
  rts
END-CODE
CODE SOFT \ A = kind, X = look: only where nothing is yet
  sta TK
  ldy #85
  lda (KB),y
  bne out
  lda TK
  sta (KB),y
  txa
  sta (LB),y
out: rts
END-CODE
CODE WEB \ at offset Y
  lda (KB),y
  bne out
  lda #K_web
  sta (KB),y
  lda #L_sWeb
  sta (LB),y
out: rts
END-CODE

\ --- things ---
CODE PUTAT \ A = type, Y = row; X stays
  sty T
  ldy #0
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
  bcc out
  inc LISTP+1
out: rts
END-CODE
CODE PUT \ A = type, in the current cell
  ldy ROW
  jmp PUTAT
END-CODE
CODE PUTABOVE
  ldy ROW
  dey
  jmp PUTAT
END-CODE

\ --- blocks: object oBrick, event 0_0 ---
CODE BRICK \ A = kind
  ldy #85
  sta (KB),y
  ldx #L_sBrick
  ldy #IN10
  jsr CHANCE
  bcs n
  ldx #L_sBrick2
n: jsr ROLL
  ldy #GOLD
  jsr BELOW
  bcc gold
  lda R+1
  ldy #GOLDBIG
  jsr BELOW
  bcc big
  txa
  ldy #85
  sta (LB),y
  ldy #IN100
  jsr CHANCE
  lda #T_sapphireBigCenter
  bcc put
  ldy #IN120
  jsr CHANCE
  lda #T_emeraldBigCenter
  bcc put
  ldy #IN140
  jsr CHANCE
  lda #T_rubyBigCenter
  bcc put
  ldy #IN1200
  jsr CHANCE
  bcs out
  lda #19
  jsr ROLLN
  tay
  lda BURIED,y
put: jmp PUT
gold: lda #L_sBrickGold
  bne set
big: lda #L_sBrickGoldBig
set: ldy #85
  sta (LB),y
out: rts
END-CODE

\ --- scrRoomGen: a template becomes blocks ---
CODE SPREAD \ one template from SRCP to BUF; SRCP moves on
  ldx #0
l: ldy #0
  lda (SRCP),y
  inc SRCP
  bne a1
  inc SRCP+1
a1: tay
  lsr a
  lsr a
  lsr a
  lsr a
  lsr a
  sta T
  tya
  and #$1F
r: sta BUF,x
  inx
  dec T
  bpl r
  cpx #80
  bcc l
  rts
END-CODE
CODE UNPACK ( set n -- )
  ldy 2,x
  clc
  lda SETBASE,y
  adc 0,x
  tay
  inx
  inx
  inx
  inx
  stx SAVEX
  lda ROOMS,y
  sta SRCP
  lda ROOMS+ROOMSHIGH,y
  cmp #$C0
  bcc two
  sta SRCP+1
  jsr SPREAD
  jmp out
two: adc #$20
  sta SRCP+1
  jsr SPREAD
  ldy #IN2
  jsr CHANCE
  bcc out
  jsr SPREAD
out: ldx SAVEX
  rts
END-CODE
CODE PATCH \ scrRoomGen 261-347: 5, 6 and 8 become 5x3 cells, maybe over cells yet to be looked at
  stx SAVEX
  ldx #0
l: lda BUF,x
  cmp #C_5
  bcc next
  sbc #C_5
  tay
  lda PATCH_COUNT,y
  jsr ROLLN
  clc
  adc PATCH_FROM,y
  sta T              \ 15 k
  sta $5205
  lda #15
  sta $5206
  clc
  lda $5205
  adc #<PATCHES
  sta SRCP
  lda $5206
  adc #>PATCHES
  sta SRCP+1
  stx CELLNR
  ldy #0
c: lda (SRCP),y
  sta BUF,x
  inx
  iny
  cpy #5
  beq row
  cpy #10
  beq row
  cpy #15
  bne c
  ldx CELLNR
next: inx
  cpx #80
  bcc l
  ldx SAVEX
  rts
row: txa
  clc
  adc #5
  tax
  bne c
END-CODE
CODE BRICKHERE \ for Forth: a plain brick in the current cell
  stx SAVEX
  lda #K_brick
  jsr BRICK
  ldx SAVEX
  rts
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
  cmp #C_2
  beq two
  bcc one
  cmp #C_9
  beq door
  bcs rare
  cmp #C_wall
  beq wall
  bcs smooth
  cmp #C_P
  beq top
  bcc ladder
  cmp #C_4
  beq push
  ldy #IN3
  jsr CHANCE
  bcs next
  lda #K_spikes
  ldx #L_sSpikes
soft: jsr SOFT
  jmp next
ladder: lda #K_ladder
  ldx #L_sLadder
  bne soft
top: lda #K_ladderTop
  ldx #L_sLadderTop
  bne soft
push: ldy #IN4
  jsr CHANCE
  bcs next
  lda #K_pushBlock
  ldx #L_sPushBlock
  bne solid
smooth: lda #K_shopSmooth
  ldx #L_sSmooth
  bne solid
two: ldy #IN2
  jsr CHANCE
  bcs next
one: ldy #85
  lda (KB),y
  bmi next
  ldy #IN10
  jsr CHANCE
  lda #K_brick
  bcs brick
  lda #K_block
  ldx #L_sBlock
solid: jsr SOLID
  jmp next
wall: ldy #85
  lda (KB),y
  bmi next
  ldy #IN10
  jsr CHANCE
  lda #K_shopBrick
  bcs brick
  lda #K_shopBlock
  ldx #L_sBlock
  bne solid
brick: jsr BRICK
  jmp next
door: jsr DOWN       \ first the brick below; nothing breaks the one below the exit
  lda #K_brick
  ldx DOORK
  cpx #K_entrance
  beq b
  lda #K_border
b: jsr BRICK
  jsr UP
  ldy #0
  ldx #L_sEntrance
  lda DOORK
  cmp #K_entrance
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

\ --- what the rare codes need, called from Forth ---
CODE AT-CELL ( dx dy -- ) \ from the cell CC, CR
  clc
  lda 0,x
  adc CR
  sta ROW
  clc
  lda 2,x
  adc CC
  sta COL
  inx
  inx
  inx
  inx
  jmp AIM
END-CODE
CODE SOLID! ( look kind -- )
  ldy #85
  lda 0,x
  sta (KB),y
  lda 2,x
  sta (LB),y
  inx
  inx
  inx
  inx
  rts
END-CODE
CODE PICTURE ( look w h stride -- ) \ w x h cells behind everything; stride: its width in the art
  stx SAVEX
  lda 6,x
  sta TL
  lda 4,x
  sta T2
  lda 2,x
  sta TK
  lda 0,x
  sta VEC
r: ldy #85
  ldx #0
c: lda (KB),y
  bne skip
  txa
  clc
  adc TL
  sta (LB),y
skip: iny
  inx
  cpx T2
  bcc c
  lda TL
  adc VEC            \ carry is set
  sbc #0
  sta TL
  jsr DOWN
  dec TK
  bne r
  lda SAVEX
  clc
  adc #8
  tax
  rts
END-CODE
CODE THING! ( type extra -- )
  lda 0,x
  sta EXTRA
  lda 2,x
  jsr PUT
  lda #0
  sta EXTRA
  inx
  inx
  inx
  inx
  rts
END-CODE
CODE PRIZE? ( -- type ) \ scrGenerateItem, the good set
  dex
  dex
  stx SAVEX
  ldx #0
l: ldy PRIZE_ODDS,x
  jsr CHANCE
  bcc got
  inx
  cpx #PRIZES
  bcc l
got: lda PRIZE,x
  ldx SAVEX
  sta 0,x
  lda #0
  sta 1,x
  rts
END-CODE
CODE GOOD ( n -- type )
  ldy 0,x
  lda GOODS,y
  sta 0,x
  rts
END-CODE
CODE SHOPLOOK ( shop -- look )
  ldy 0,x
  lda SHOPSIGN,y
  sta 0,x
  rts
END-CODE
CODE FIRSTITEM \ before a walk over the list with NEXTITEM
  lda #<GLIST-4
  sta SRCP
  lda #>GLIST-4
  sta SRCP+1
  rts
END-CODE
CODE NEXTITEM \ A = type, or carry set at the end; X stays
  clc
  lda SRCP
  adc #4
  sta SRCP
  bcc a1
  inc SRCP+1
a1: lda SRCP
  cmp LISTP
  bne go
  lda SRCP+1
  cmp LISTP+1
  beq out
go: ldy #0
  lda (SRCP),y
  clc
out: rts
END-CODE
CODE HAVE? ( type -- f ) \ is there one of this object in the level?
  ldy 0,x
  lda SAME_AS,y
  sta T
  jsr FIRSTITEM
l: jsr NEXTITEM
  bcs no
  tay
  lda SAME_AS,y
  cmp T
  bne l
  clc
no: jmp FLAG
END-CODE

\ --- inhabitants: scrTreasureGen and scrEntityGen, for one solid block ---
CODE BONES
  ldy #IN8
  jsr CHANCE
  lda #T_fakeBones
  bcc one
  lda #T_bones
  jsr PUTABOVE
  lda #T_skull
one: jmp PUTABOVE
END-CODE
CODE CHAIN \ X = start in the chain tables: the first that wins goes above the block
l: lda CHAIN_THING,x
  cmp #T_damsel
  bne roll
  ldy DAMSEL
  bne next
roll: ldy CHAIN_ODDS,x
  bpl fixed
  cpy #$FF
  beq out
  tya
  and #$7F
  clc
  adc LEVEL
  tay
fixed: jsr CHANCE
  bcc won
next: inx
  bne l
out: rts
won: lda CHAIN_THING,x
  cmp #T_bones
  beq bones
  cmp #T_damsel
  bne put
  sta DAMSEL
put: jmp PUTABOVE
bones: jmp BONES
END-CODE
CODE TREASURES
  ldy #85
  lda (MB),y
  lsr a
  bcs out
  ldy #43
  lda (KB),y
  bmi out            \ covered
  cmp #K_spikes
  bcc free
  cmp #K_exit+1
  bcc out            \ spikes or a door
free: ldy #IN100
  jsr CHANCE
  lda #T_rock
  bcc put
  ldy #IN40
  jsr CHANCE
  lda #T_jar
  bcc put
  ldy #42
  lda (KB),y
  ldy #44
  and (KB),y
  bmi both           \ a wall on both sides
  lda (KB),y
  ldy #42
  ora (KB),y
  bpl open
  ldy #1
  lda (KB),y
  bpl open
alcove: ldy #IN5
  jsr CHANCE
  bcc web
  lda UDJAT
  beq goods
  lda CHEST
  bne goods
  lda CHESTODDS
  jsr ROLLN
  cmp #0
  beq chest
  dec CHESTODDS
out: rts
chest: lda #T_lockedChest
  sta CHEST
put: jmp PUTABOVE
goods: ldx #IN_ALCOVE
  jmp CHAIN
both: ldy #1
  lda (KB),y
  bmi alcove
  ldy #IN10
  jsr CHANCE
  bcc web
  ldx #IN_TUNNEL
  jmp CHAIN
open: ldx #IN_OPEN
  jmp CHAIN
web: ldy #43
  jmp WEB
END-CODE
CODE INHABIT \ A = kind
  ldy ROW
  cpy #2
  bcc out
  cmp #K_sacAltarLeft
  beq beasts
  cmp #K_sacAltarRight
  beq beasts
  jsr TREASURES
beasts: lda ROW
  cmp BEASTROW
  bcc out
  cmp #30
  bcs up
  ldy #127
  lda (KB),y
  bmi up
  lda (MB),y
  and #2
  bne up
  ldy #169
  lda (KB),y
  bpl hang
up: ldy #43
  lda (KB),y
  bmi out
  ldy #IN60
  jsr CHANCE
  lda #T_snake
  bcc above
  ldy #IN800
  jsr CHANCE
  lda #T_caveman
  bcc above
out: rts
above: jmp PUTABOVE
hang: inc ROW
  lda GENSPIDER
  beq small
  lda SPIDER
  bne small
  ldy #128
  lda (KB),y
  bmi small
  ldy #170
  lda (KB),y
  bmi small
  ldy #IN40
  jsr CHANCE
  bcs small
  lda #2
  sta SPIDER
  ldy #128
  ora (MB),y
  sta (MB),y
  ldy #169
  jsr WEB
  ldy #170
  jsr WEB
  lda #T_giantSpiderHang
  bne put
small: lda DARK
  beq light
  ldy #IN60
  jsr CHANCE
  lda #T_lamp
  bcc put
  ldy #IN40
  jsr CHANCE
  bcs light
  lda #21
  jsr ROLLN
  clc
  adc #10
  sta EXTRA
  lda #T_scarab
  bne put
light: ldy #IN60
  jsr CHANCE
  lda #T_bat
  bcc put
  ldy #IN80
  jsr CHANCE
  bcs no
  lda #T_spiderHang
put: jsr PUT
  lda #0
  sta EXTRA
no: dec ROW
  jmp up
END-CODE

\ --- arrow traps, scrEntityGen ---
CODE TRAP \ A = kind
  cmp #K_block
  bne out
  ldy #IN4
  jsr CHANCE
  bcs out
  sec                \ not within 48 px of the entrance, nor 144 in its row
  lda COL
  sbc HSTART
  bcs a1
  eor #$FF
  adc #1
a1: sta T
  sec
  lda ROW
  sbc HSTART+1
  bcs a2
  eor #$FF
  adc #1
a2: beq same
  cmp #4
  bcs far
  cmp #3
  beq edge
  lda T
  cmp #3
  bcs far
out: rts
edge: lda T
  bne far
  rts
same: lda T
  cmp #9
  bcc out
far: ldy #86
  lda (KB),y
  bpl right
  ldy #84
  lda (KB),y
  bmi out            \ then the other side is out too: a wall to its right
  dey
  lda (KB),y
  bmi right
  lda #K_arrowLeft
  ldx #L_sArrowTrapLeft
  ldy DARK
  beq set
  ldx #L_sArrowTrapLeftLit
  bne set
right: ldy #84
  lda (KB),y
  bpl out
  ldy #86
  lda (KB),y
  iny
  ora (KB),y
  iny
  ora (KB),y
  bmi out
  lda #K_arrowRight
  ldx #L_sArrowTrapRight
  ldy DARK
  beq set
  ldx #L_sArrowTrapRightLit
set: jsr SOLID
  jmp RUBBLE
END-CODE

\ --- scrSetupWalls ---
CODE ISBRICK \ A = kind: zero flag set if oBrick
  cmp #K_brick
  beq out
  cmp #K_border
  beq out
  cmp #K_shopBrick
out: rts
END-CODE
CODE COVER \ gravel on the cell above
  ldy #TWO_THIRDS
  jsr CHANCE
  ldx #L_bgCaveTop
  bcc a1
  inx
a1: ldy #43
  lda (KB),y
  bne out
  txa
  sta (LB),y
out: rts
END-CODE
CODE WALL \ A = kind
  jsr ISBRICK
  bne out
  ldy #127
  lda (KB),y
  jsr ISBRICK
  php
  ldy #43
  lda (KB),y
  jsr ISBRICK
  beq up
  lda #L_sCaveUp
  plp
  beq a1
  lda #L_sCaveUp2
a1: ldy #85
  sta (LB),y
  jmp COVER
up: plp
  beq out
  lda #L_sBrickDown
  ldy #85
  sta (LB),y
out: rts
END-CODE
CODE PUSHY \ A = kind: a block on a brick may become a push block
  cmp #K_block
  beq yes
  cmp #K_shopBlock
  bne out
yes: ldy #127
  lda (KB),y
  jsr ISBRICK
  bne out
  ldy #IN4
  jsr CHANCE
  bcs out
  lda #K_pushBlock
  ldx #L_sPushBlock
  jsr SOLID
  jmp RUBBLE
out: rts
END-CODE

\ --- all solid blocks of the rooms, in the order in which they were made ---
CODE VISIT
  jmp (VEC)
END-CODE
CODE WALK
  lda #0
  sta RMY
rows: lda #0
  sta RMX
room: jsr OPENROOM
  lda SHOPSTOO
  bne open
  lda PTYPE
  cmp #4
  beq done
  cmp #5
  beq done
open: ldy #0         \ no creatures in the first room, nor on the floor below it
  lda RMX
  cmp STARTX
  bne a1
  ldx RMY
  ldy #99
  cpx #0
  beq a1
  ldy #10
a1: sty BEASTROW
cell: jsr NEXTCELL
  bcs done
  ldy #85
  lda (KB),y
  bmi solid
  cmp #K_entrance
  bcc cell
  cmp #K_exit+1
  bcs cell
  lda CELLNR          \ a door: the brick below it is older
  adc #10
  sta SKIPCELL
  jsr DOWN
  ldy #85
  lda (KB),y
  jsr VISIT
  jsr UP
  jmp cell
solid: ldy CELLNR
  cpy SKIPCELL
  beq cell
  jsr VISIT
  jmp cell
done: inc RMX
  lda RMX
  cmp #4
  bcc room
  inc RMY
  lda RMY
  cmp #4
  bcc rows
  rts
END-CODE

\ --- the passes ---
CODE BEGIN-LEVEL \ random numbers, empty planes, border
  stx SAVEX
  lda #0
  ldx #LISTP
z: sta 0,x
  inx
  cpx #PIT+1
  bne z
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
  lda #8
  sta CHESTODDS
  ldy #15
  lda #0
p: sta PATH,y
  dey
  bpl p
  tay
c:
  .rep 6
  sta KPLANE+I*256,y
  sta MPLANE+I*238,y
  .end
  iny
  bne c
  lda #0             \ the plain wall repeats every 4x4 cells
  sta ROW
  sta COL
  jsr AIM
r: lda ROW
  and #3
  asl a
  asl a
  adc #L_bgCave
  sta T2
  ldy #85
w: tya
  sbc #84            \ carry is clear: minus 85
  and #3
  clc
  adc T2
  sta (LB),y
  iny
  cpy #127
  bcc w
  jsr DOWN
  lda ROW
  cmp #34
  bcc r
  ldy #41
h: lda #K_border
  sta KPLANE,y
  sta KPLANE+1386,y
  lda #L_sBrick
  sta LPLANE,y
  sta LPLANE+1386,y
  dey
  bpl h
  lda #1
  sta ROW
  jsr AIM
v: ldy #85
  jsr side
  ldy #126
  jsr side
  jsr DOWN
  lda ROW
  cmp #33
  bcc v
  ldx #150           \ 150 bricks were made, 2 of them outside: 2 rolls each, result unused
o: jsr ROLL
  jsr ROLL
  dex
  bne o
  ldx SAVEX
  rts
side: lda #K_border
  sta (KB),y
  lda #L_sBrick
  sta (LB),y
  rts
END-CODE
CODE MARKROW \ ROW, columns COL-T2 .. T2+A
  sta TK
  lda ROW
  cmp #34
  bcs out
  jsr AIM
  sec
  lda #85
  sbc T2
  tay
l: lda #1
  ora (MB),y
  sta (MB),y
  iny
  dec TK
  bne l
out: rts
END-CODE
CODE MARKDOOR \ Y = 0 entrance, 4 exit
  lda HSTART,y
  sta COL
  ldx HSTART+1,y
  dex
  dex
  stx ROW
  ldx #5
l: lda #2
  sta T2
  lda #5
  jsr MARKROW
  inc ROW
  dex
  bne l
  rts
END-CODE
CODE MARK \ blocks that are too near to a door or the idol
  stx SAVEX
  ldy #0
  jsr MARKDOOR
  ldy #4
  jsr MARKDOOR
  lda IDOL
  beq out
  lda IDOLC
  sta COL
  sec
  lda IDOLR
  sbc #IDOL_UP
  sta ROW
  ldx #0
l: lda IDOL_LEFT,x
  sta T2
  lda IDOL_WIDE,x
  jsr MARKROW
  inc ROW
  inx
  cpx #IDOL_ROWS
  bcc l
out: ldx SAVEX
  rts
END-CODE
CODE INHABIT-ALL
  stx SAVEX
  lda #33            \ of the border only the floor has room above it
  sta ROW
  lda #1
  sta COL
  jsr AIM
f: lda #K_border
  jsr INHABIT
  inc COL
  lda #1
  jsr SHIFT
  lda COL
  cmp #41
  bcc f
  inc COL            \ and one block outside, column 42: a wall to its left, else nothing
  ldy #101
  lda #0
c: sta FAKE,y
  dey
  bpl c
  lda #K_border
  sta FAKE+42
  lda #<FAKE
  sta KB
  sta MB
  lda #>FAKE
  sta KB+1
  sta MB+1
  lda HEND           \ the exit may be near
  cmp #40
  bcc far
  lda HEND+1
  cmp #31
  bcc far
  inc FAKE+85
far: lda #K_border
  jsr INHABIT
  lda #0
  sta SHOPSTOO
  lda #<INHABIT
  sta VEC
  lda #>INHABIT
  sta VEC+1
  jsr WALK
  ldx SAVEX
  rts
END-CODE
CODE TRAPS
  stx SAVEX
  lda #<TRAP
  sta VEC
  lda #>TRAP
  sta VEC+1
  jsr WALK
  ldx SAVEX
  rts
END-CODE
CODE WALLS
  stx SAVEX
  lda #1
  sta SHOPSTOO
  sta COL
  lda #33
  sta ROW
  jsr AIM
  ldx #1             \ below the ceiling
t: lda KPLANE+42,x
  jsr ISBRICK
  beq a1
  lda #L_sBrickDown
  sta LPLANE,x
a1: inx
  cpx #41
  bcc t
f: ldy #43
  lda (KB),y
  jsr ISBRICK
  beq a2
  ldy #85
  lda #L_sCaveUp
  sta (LB),y
  jsr COVER
a2: inc COL
  lda #1
  jsr SHIFT
  lda COL
  cmp #41
  bcc f
  jsr ROLL           \ the block outside
  lda #<WALL
  sta VEC
  lda #>WALL
  sta VEC+1
  jsr WALK
  lda #<PUSHY
  sta VEC
  lda #>PUSHY
  sta VEC+1
  jsr WALK
  ldx SAVEX
  rts
END-CODE
CODE SPECK \ A = look, for offset Y of the current cell; X stays
  sta TL
  lda (KB),y
  bne out
  lda (LB),y
  cmp #L_PLAIN
  bcs out
  lda TL
  sta (LB),y
out: rts
END-CODE
CODE SPECKS \ scrInitLevel 250-303: 20 pictures of 2x2 cells
  stx SAVEX
  ldx #20
l: lda #2
  jsr ROLLN
  asl a
  adc #L_bgExtras
  sta PN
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
  lda COL
  cmp #42
  bcs next
  jsr AIM
  ldy #85
  jsr pair
  lda ROW
  cmp #33
  bcs next
  lda PN
  adc #4             \ the lower half
  sta PN
  ldy #127
  jsr pair
next: dex
  bne l
  ldx SAVEX
  rts
pair: sty T2
  lda PN
  jsr SPECK
  lda COL
  cmp #41
  bcs out
  ldy T2
  iny
  lda PN
  adc #1
  jsr SPECK
out: clc
  rts
END-CODE
CODE END-LEVEL \ solid marks off; the list without what is outside or in an unbreakable brick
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
  beq end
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
  lda COL
  cmp #42
  bcs drop
  lda TREASURE,x
  beq keep
  jsr AIM
  ldy #85
  lda (KB),y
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
end: ldy #3
  lda #0
z: sta (LISTP),y
  dey
  bpl z
  ldx #0
m:
  .rep 6
  lda KPLANE+I*238,x
  and #$7F
  sta KPLANE+I*238,x
  .end
  inx
  bne m
  ldx SAVEX
  rts
END-CODE

\ --- scrLevelGen: the way through the 4x4 rooms ---
: ROOMAT  ( x y -- a ) DUP + DUP + + PATH + ;
: HERE-ROOM ( -- a ) PX C@ PY C@ ROOMAT ;
: IN?     ( d -- f ) PX C@ + 4 U< ;
: FREE?   ( d -- f ) HERE-ROOM + C@ 0 = ;
: GO      ( d -- ) PX C@ + PX C! ;
: SIDEWAYS ( d -- ) \ the dangling else: down only if both neighbours exist and are taken
  DUP IN? IF
    DUP FREE? IF GO EXIT THEN
    0 SWAP - DUP IN? IF
      DUP FREE? IF GO EXIT THEN
      5 PN C!
    THEN
  THEN DROP ;
: MAKE-PATH
  0 3 RAND DUP STARTX C! PX C!  1 HERE-ROOM C!  0 3 RAND DROP
  BEGIN PY C@ 4 U< WHILE
    PX C@ 0 = IF 3 5 ELSE PX C@ 3 = IF 5 7 ELSE 1 5 THEN THEN RAND PN C!
    PN C@ 5 = 0 = IF PN C@ 3 - 2 U< IF 1 ELSE -1 THEN SIDEWAYS THEN
    PN C@ 5 = IF
      PY C@ 3 U< IF 2 HERE-ROOM C!  PY C@ 1 + PY C!  3 HERE-ROOM C!
      ELSE PX C@ ENDX C!  4 PY C! THEN
    ELSE 1 HERE-ROOM C! THEN
  REPEAT ;
CODE SNAKES \ a pit through three free rooms, or four from the top
  stx SAVEX
  ldx #0
l: lda PATH,x
  ora PATH+4,x
  ora PATH+8,x
  bne next
  ldy #PITS
  jsr CHANCE
  bcc dig
next: inx
  cpx #8
  bcc l
  bcs out
dig: lda #7
  sta PATH,x
  lda #8
  sta PATH+4,x
  sta PIT
  lda #9
  cpx #4
  bcs three
  ldy PATH+12,x
  bne three
  sta PATH+12,x
  lda #8
three: sta PATH+8,x
out: ldx SAVEX
  rts
END-CODE
: SIDE?   ( n -- f ) 3 AND 3 = ;               \ the last room of a row
: SHOP?   ( n -- f ) \ an unused room beside the way
  DUP PATH + C@ IF DROP 0 EXIT THEN
  DUP SIDE? IF 1 - ELSE 1 + THEN PATH + C@ 1 - 2 U< ;
: SHOPS   ( -- count ) 0 0 BEGIN DUP SHOP? IF SWAP 1 + SWAP THEN 1 + DUP 10 = UNTIL DROP ;
: PLACE-SHOP ( k -- ) \ in the k-th of them
  0 BEGIN
    DUP SHOP? IF
      OVER 0 = IF DUP SIDE? IF 5 ELSE 4 THEN SWAP PATH + C! DROP EXIT THEN
      SWAP 1 - SWAP
    THEN 1 +
  AGAIN ;
: MAKE-SHOP
  1 LEVEL C@ RAND 3 U<  LEVEL C@ 1 = 0 = AND  HSTATE C@ 8 AND 0 = AND IF
    SHOPS DUP IF 0 SWAP 1 - RAND PLACE-SHOP ELSE DROP THEN
  THEN ;

\ --- scrRoomGen: which template ---
CODE CHOOSE ( -- set n )
  stx SAVEX
  jsr OPENROOM
  lda #K_exit
  sta DOORK
  lda #$FF           \ TL = the type of the room above
  ldy RMY
  beq a1
  lda RMY
  asl a
  asl a
  ora RMX
  tay
  lda PATH-4,y
a1: sta TL
  lda RMY
  bne notstart
  lda RMX
  cmp STARTX
  bne notstart
  lda #K_entrance
  sta DOORK
  ldy #0
  ldx #1
  lda PTYPE
  cmp #2
  bne a2
  ldx #5
a2: lda #4
  bne pick
notstart: lda RMY
  cmp #3
  bne inside
  lda RMX
  cmp ENDX
  bne inside
  ldy #1
  ldx #3
  lda TL
  cmp #2
  beq a3
  lda #4             \ 3-6
  bne pick
a3: dex              \ 2-4
  lda #3
pick: stx TK         \ template X .. X+A-1 of set Y
  sty T2
  jsr ROLLN
  clc
  adc TK
done: ldx SAVEX      \ template A of set T2
  dex
  dex
  dex
  dex
  sta 0,x
  lda T2
  sta 2,x
  lda #0
  sta 1,x
  sta 3,x
  rts
inside: ldx #1
  ldy PTYPE
  beq side
  cpy #2
  bcc main
  beq drop
  cpy #4
  bcc landing
  cpy #6
  bcc shop
  cpy #7
  beq top
  dey                \ snake pit
  lda #1
  bne pick
main: ldy #3
  lda #12
  bne pick
landing: ldy #4
  lda #8
  bne pick
top: ldx #4
  ldy #9
  lda #9
  bne pick
drop: ldy #9
  lda TL
  cmp #2
  beq a4
  lda #12
  bne pick
a4: lda #8
  bne pick
side: sty T2
  inc T2
  inc T2
  ldy LEVEL
  dey
  beq noaltar
  lda ALTAR
  bne noaltar
  lda #16
  jsr ROLLN
  cmp #0
  bne noaltar
  inc ALTAR
  lda #11
  bne done
noaltar: ldy #2
  lda IDOL
  bne nine
  lda RMY
  cmp #3
  beq nine
  lda #10
  jsr ROLLN
  clc
  adc #1
  cmp #10
  bne done
  sta IDOL           \ 10 is the idol room
  beq done
nine: lda #9
  bne pick
shop: iny
  sty T2
  lda #7
  jsr ROLLN
  clc
  adc #1
  sta SHOPT
  sta HSHOP
  cmp #7
  bne a5
  sta DAMSEL
a5: sec
  sbc #5             \ types 6 and 7 have rooms of their own
  bcs done
  lda #0
  beq done
END-CODE

\ --- scrShopItemsGen: never the same twice in a level, except what is marked "always" ---
: BOMBS   ( -- type always )
  IN5 ODDS? IF T_paste 0 EXIT THEN
  IN4 ODDS? IF T_bombBox ELSE T_bombBag THEN 1 ;
: WEAPONS ( -- type always )
  1 4 RAND  TRIES C@ 0 = IF DROP T_bombBag 1 EXIT THEN
  IN12 ODDS? IF DROP T_webCannon 0 EXIT THEN
  IN10 ODDS? IF DROP T_shotgun 0 EXIT THEN
  IN6 ODDS? IF DROP T_bombBoxLow 1 EXIT THEN
  DUP 3 = IF DROP T_bombBag 1 ELSE GOOD 0 THEN ;
: CLOTHES ( -- type always )
  1 6 RAND  1 TRIES C@ RAND 1 = IF DROP T_ropePile 1 ELSE 4 + GOOD 0 THEN ;
: RARITIES ( -- type always )
  1 B RAND  1 TRIES C@ RAND 1 = IF DROP T_bombBox 1 ELSE A + GOOD 0 THEN ;
: SUPPLIES ( -- type always )
  1 3 RAND
  IN20 ODDS? IF DROP T_mattock 0 EXIT THEN
  IN10 ODDS? IF DROP T_gloves 0 EXIT THEN
  IN10 ODDS? IF DROP T_compass 0 EXIT THEN
  DUP 1 = IF DROP T_bombBag ELSE 2 = IF T_ropePile ELSE T_paraPickupLow THEN THEN 1 ;
: OFFER   ( -- type always )
  SHOPT C@ DUP 2 = IF DROP BOMBS EXIT THEN
  DUP 3 = IF DROP WEAPONS EXIT THEN
  DUP 4 = IF DROP RARITIES EXIT THEN
  5 = IF CLOTHES ELSE SUPPLIES THEN ;
: SHOP-ITEM ( -- type )
  14 TRIES C!
  BEGIN OFFER IF EXIT THEN DUP HAVE? WHILE DROP TRIES C@ 1 - TRIES C! REPEAT ;

\ --- the rare codes of a template ---
: BLOCK    ( look kind dx dy -- ) AT-CELL SOLID! ;
: RARE     ( code -- )
  COL C@ CC C!  ROW C@ CR C!
  DUP C_A = IF L_sAltarLeft K_altarLeft 0 0 BLOCK  L_sAltarRight K_altarRight 1 0 BLOCK THEN
  DUP C_x_ = IF
    L_sSacAltarLeft K_sacAltarLeft 0 0 BLOCK  L_sSacAltarRight K_sacAltarRight 1 0 BLOCK
    -1 -3 AT-CELL L_bgKaliBody 4 4 4 PICTURE
    1 -4 AT-CELL T_kaliHead 1 3 RAND THING! THEN
  DUP C_I = IF 1 0 AT-CELL T_goldIdol 0 THING!  COL C@ IDOLC C!  ROW C@ IDOLR C! THEN
  DUP C_B = IF
    1 0 AT-CELL T_giantTikiHead 0 THING!
    0 2 AT-CELL L_bgTiki 2 4 2 PICTURE
    2 2 AT-CELL L_bgTikiArms 0 2 RAND + 1 1 1 PICTURE
    -1 2 AT-CELL L_bgTikiArms 3 + 0 2 RAND + 1 1 1 PICTURE THEN
  DUP C_Q = IF SHOPT C@ 6 = IF L_bgDiceSign 3 2 3 PICTURE THEN THEN
  DUP C_W = IF HSTATE C@ 30 AND IF L_bgWanted HHERO C@ DUP + + 2 2 6 PICTURE THEN THEN
  DUP C_ice = IF L_sIceBlock K_shopSolid SOLID! THEN
  DUP C_k_ = IF SHOPT C@ SHOPLOOK K_sign SOLID! THEN
  DUP C_l_ = IF DAMSEL C@ IF T_lampRed ELSE T_lamp THEN 0 THING! THEN
  DUP C_K = IF T_shopkeeper SHOPT C@ THING! THEN
  DUP C_i_ = IF SHOP-ITEM 1 THING! THEN
  DUP C_q_ = IF 1 6 RAND DROP PRIZE? 2 THING! THEN
  DUP C_d_ = IF T_dice 1 6 RAND THING! THEN
  DUP C_D = IF T_damsel 1 THING! THEN
  DUP C_s_ = IF IN10 ODDS? IF T_snake 0 THING! ELSE IN2 ODDS? IF BRICKHERE THEN THEN THEN
  DUP C_S = IF T_snake 0 THING! THEN
  DUP C_T = IF T_rubyBigCenter 0 THING! THEN
  C_M = IF BRICKHERE T_mattockCenter 0 THING! THEN
  0 0 AT-CELL ;
: MAKE-ROOM
  CHOOSE UNPACK PATCH OPENROOM
  BEGIN FILL DUP FF = 0 = WHILE RARE REPEAT DROP ;
: ROOMS-ALL
  0 RMY C! BEGIN
    0 RMX C! BEGIN MAKE-ROOM  RMX C@ 1 + DUP RMX C! 4 = UNTIL
    RMY C@ 1 + DUP RMY C! 4 =
  UNTIL ;

\ --- scrInitLevel 194-226: dark, Udjat eye ---
CODE FATE
  ldy LEVEL
  dey
  beq light
  lda HSTATE
  and #6
  bne light
  ldy #DARKNESS
  jsr CHANCE
  bcs light
  inc DARK
  lda HSTATE
  ora #2
  sta HSTATE
light: lda HSTATE
  lsr a
  bcs made
  lda LEVEL
  cmp #2
  bcc made
  ldy #IN3
  cmp #3
  bcc roll
  bne yes
  ldy #IN2
roll: jsr CHANCE
  bcs made
yes: inc UDJAT
made: ldy #IN6
  jsr CHANCE
  bcs out
  inc GENSPIDER
out: rts
END-CODE

\ --- scrEntityGen 85-194: locked chest and key ---
CODE UDJATCHEST \ no alcove won it: beside the exit
  ldy HEND
  dey
  sty COL
  lda HEND+1
  sta ROW
  jsr AIM
  ldy #85
  lda (KB),y
  bmi right
  cmp #K_spikes
  beq right
  jsr FIRSTITEM
l: jsr NEXTITEM
  bcs put
  cmp #T_chest
  beq floor
  tay
  lda TREASURE,y
  cmp #1
  bne l
floor: ldy #1        \ a chest or treasure on this floor?
  lda (SRCP),y
  cmp COL
  bne l
  iny
  lda (SRCP),y
  cmp ROW
  bne l
right: inc COL
  inc COL
put: lda #T_lockedChest
  sta CHEST
  jmp PUT
END-CODE
CODE UDJATKEY \ T2 = 0: the first treasure in the open becomes the key, else each has 1 chance in 8
  jsr FIRSTITEM
l: jsr NEXTITEM
  bcs out
  tay
  lda TREASURE,y
  beq l
  sta TK
  lda T2
  beq sure
  ldy #IN8
  jsr CHANCE
  bcs l
sure: ldy #2
  lda (SRCP),y
  sta ROW
  dey
  lda (SRCP),y
  sta COL
  cmp #42            \ outside is open
  beq open
  jsr AIM
  ldy #85
  lda (KB),y
  bmi l
open: lda #$FF       \ END-LEVEL drops it
  ldy #1
  sta (SRCP),y
  sty KEY
  lda HSTATE
  ora #1
  sta HSTATE
  lda #T_key
  ldy TK
  dey
  beq put
  lda #T_keyCenter
put: jmp PUT
out: rts
END-CODE
CODE UDJAT-EYE
  lda UDJAT
  beq out
  lda CHEST
  bne key
  jsr UDJATCHEST
key: lda #7
  sta T2
l: jsr UDJATKEY
  lda KEY
  bne out
  dec T2
  bpl l
out: rts
END-CODE
CODE FLARES \ a dark level starts with a box of them
  lda DARK
  beq out
  lda HSTART
  sta COL
  lda HSTART+1
  sta ROW
  jsr AIM
  ldy #84
  lda (KB),y
  bpl left
  ldy #86
  lda (KB),y
  bmi put
  inc COL
  bne put
left: dec COL
put: lda #T_flareCrate
  jmp PUT
out: rts
END-CODE
CODE GUARD \ after a theft or murder
  lda HSTATE
  and #$30
  beq out
  lda HEND
  sta COL
  lda HEND+1
  sta ROW
  lda #8
  sta EXTRA
  lda #T_shopkeeper
  jmp PUT
out: rts
END-CODE
CODE FACTS
  .byte KEY CHEST SPIDER DAMSEL ALTAR IDOL PIT DARK
END-CODE
CODE REPORT
  stx SAVEX
  ldx #0
l: ldy FACTS,x
  lda $0000,y
  cmp #1
  rol HFLAGS
  inx
  cpx #8
  bcc l
  ldx SAVEX
  rts
END-CODE
\ Three phases in two banks: gen.sh builds this file twice, each time with only the words it needs.
\ The level head, the planes and the zero page carry the work from one to the next.
: PHASE1
  HLEVEL C@ 1 = IF HSTATE C@ FD AND HSTATE C! THEN  0 HSHOP C!
  BEGIN-LEVEL MAKE-PATH SNAKES MAKE-SHOP ;
: PHASE2  ROOMS-ALL ;
: PHASE3  FATE MARK INHABIT-ALL UDJAT-EYE TRAPS FLARES WALLS SPECKS GUARD END-LEVEL REPORT ;
DECIMAL
