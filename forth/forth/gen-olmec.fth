\ gen-olmec.fth: level 16, Olmec's room, 42x55 cells. Same rolls and bytes as reference/gen-olmec.js; O1-O4 are its quirks.
\ The work planes of gen-areas.fth have no room for 55 rows, so this level has its own way, in bank 38 behind the ice.
\ It keeps no list of what was made: the room file, the border and the rooms can be gone through again in the same order.
\ The cells have their numbers of kinds.js from the start. No two things share a cell, compiler/gen-olmec-tables.js asserts it.
\ RAM, all free again afterwards: zero page 90-CC, 6000-73FF two planes 44 wide with one row above, 7400-77BB, the stub
\ and the 14 bytes at 7EE0 as in gen-areas.fth. RAM bank 1 is not used. From gen-areas.fth: CHANCE SEEDED PUT PUTAT.
HEX
\ --- where the finished level goes: the only place that knows it, see PLACED ---
6000 CONSTANT TOKIND
6910 CONSTANT TOLOOK
7220 CONSTANT TOTHINGS

602C CONSTANT KCELLS   \ LOOK is A00 further
7400 CONSTANT BUF
7450 CONSTANT LIST
AE CONSTANT CITY
A5 CONSTANT CELLNR
A6 CONSTANT RUNLEFT
A7 CONSTANT STEPC
A8 CONSTANT STEPR
AF CONSTANT ROOMNR
C4 CONSTANT FILLING    \ 1: the rooms' templates are being laid out
\ from KB or LB, which point 45 bytes before the cell
2D CONSTANT SELF
2C CONSTANT LEFT
2E CONSTANT RIGHT
1 CONSTANT ABV
59 CONSTANT BLW

CODE ROWLO
  .rep 55
  .byte <KCELLS-45+I*44
  .end
END-CODE
CODE ROWHI
  .rep 55
  .byte >KCELLS-45+I*44
  .end
END-CODE
CODE AIM \ point at COL, ROW. X stays
  ldy ROW
  clc
  lda ROWLO,y
  adc COL
  sta KB
  sta LB
  lda ROWHI,y
  adc #0
  sta KB+1
  adc #10            \ carry is clear
  sta LB+1
  rts
END-CODE
CODE SET \ A = kind, X = look
  ldy #SELF
  sta (KB),y
  txa
  sta (LB),y
  rts
END-CODE
CODE STONE? \ A = kind: carry clear if oTemple
  cmp #K_brick
  beq yes
  cmp #K_border
  beq yes
  sec
  rts
yes: clc
  rts
END-CODE

\ --- what goes through the cells: VEC gets each of them, with COL, ROW, KB, LB set. It may use X ---
CODE VISIT
  jmp (VEC)
END-CODE
CODE EACHRUN \ A, Y = address of runs, in the order of the room file
  sta SRCP
  sty SRCP+1
r: ldy #4
  lda (SRCP),y
  beq out
  sta RUNLEFT
  dey
  lda (SRCP),y
  sta STEPR
  dey
  lda (SRCP),y
  sta STEPC
  dey
  lda (SRCP),y
  sta ROW
  dey
  lda (SRCP),y
  sta COL
c: jsr AIM
  jsr VISIT
  clc
  lda COL
  adc STEPC
  sta COL
  clc
  lda ROW
  adc STEPR
  sta ROW
  dec RUNLEFT
  bne c
  clc
  lda SRCP
  adc #5
  sta SRCP
  bcc r
  inc SRCP+1
  bne r
out: rts
END-CODE
CODE EACHBORDER \ column by column; the 43rd has one block. No floor
  lda #0
  sta COL
c: lda #0
  sta ROW
r: jsr AIM
  jsr VISIT
  lda COL
  beq more
  cmp #41
  bne next
more: inc ROW
  lda ROW
  cmp #55
  bcc r
next: inc COL
  lda COL
  cmp #43
  bcc c
  rts
END-CODE
CODE LAYOUT \ the template of the room at COL, ROW into BUF
  lda #6
  jsr ROLLN
  ldy ROW
  cpy #AIRROWS
  bcs a0
  adc #T_air         \ carry is clear
  bcc a1
a0: clc
  adc #T_ground
a1: tay
  lda ROOMLOW,y
  sta SRCP
  lda ROOMHIGH,y
  sta SRCP+1
  ldy #79
l: lda (SRCP),y
  sta BUF,y
  dey
  bpl l
  lda #0
  sta CELLNR
p: ldx CELLNR
  lda BUF,x
  cmp #4
  bne next
  lda #8             \ O1: two of the eight are empty
  jsr ROLLN
  sta T
  asl a
  asl a
  asl a
  asl a
  sec
  sbc T
  tay
  lda #3
  sta TL
r: lda #5
  sta TK
c: lda PATCH,y
  sta BUF,x
  iny
  inx
  dec TK
  bne c
  txa
  clc
  adc #5
  tax
  dec TL
  bne r
next: inc CELLNR
  lda CELLNR
  cmp #80
  bcc p
  rts
END-CODE
CODE EACHROOM \ cell by cell, in the order of the marks in the room file
  lda #0
  sta ROOMNR
m: lda ROOMNR
  asl a
  tay
  lda ROOMS_AT,y
  sta COL
  lda ROOMS_AT+1,y
  sta ROW
  lda FILLING
  beq a1
  jsr LAYOUT
a1: lda #0
  sta CELLNR
r: jsr AIM
  lda #10
  sta RUNLEFT
c: jsr VISIT
  inc CELLNR
  inc COL
  inc KB
  inc LB
  bne a2
  inc KB+1
  inc LB+1
a2: dec RUNLEFT
  bne c
  sec
  lda COL
  sbc #10
  sta COL
  inc ROW
  lda CELLNR
  cmp #80
  bcc r
  inc ROOMNR
  lda ROOMNR
  cmp #ROOMCOUNT
  bcc m
  rts
END-CODE

\ --- create events ---
CODE MAKE_PRIZE_ROOM \ evict the latest buried thing and keep the remaining records in order
  lda #<LIST+MAXTHINGS*4-4
  sta MB
  lda #>LIST+MAXTHINGS*4-4
  sta MB+1
scan: ldy #3
  lda (MB),y
  bmi found
  lda MB+1
  cmp #>LIST
  bne older
  lda MB
  cmp #<LIST
  beq full
older: lda MB
  sec
  sbc #4
  sta MB
  bcs scan
  dec MB+1
  bcc scan
found: lda #<LIST+MAXTHINGS*4-4
  sta LISTP
  lda #>LIST+MAXTHINGS*4-4
  sta LISTP+1
shift: lda MB+1
  cmp LISTP+1
  bne copy
  lda MB
  cmp LISTP
  beq room
copy:
  .rep 4
  ldy #I+4
  lda (MB),y
  ldy #I
  sta (MB),y
  .end
  lda MB
  clc
  adc #4
  sta MB
  bcc shift
  inc MB+1
  bcs shift
room: sec
  rts
full: clc
  rts
END-CODE
CODE OLMEC_PUT
  ldy LISTP+1
  cpy #>LIST+MAXTHINGS*4
  bcc go
  ldy LISTP
  cpy #<LIST+MAXTHINGS*4
  bcc go
  ldy EXTRA
  bmi no
  pha
  jsr MAKE_PRIZE_ROOM
  pla
  bcc no
go: jmp PUT
no: lda #0
  sta EXTRA
  rts
END-CODE
CODE BURY_THING
  ldy #$80           \ scratch flag in the extra byte, removed by PLACED
  sty EXTRA
  jmp OLMEC_PUT
END-CODE
CODE STONEPUT \ oTemple with gold or a gem in it. In the City of Gold there are none
  lda #K_brick
  ldx #L_sTemple
  ldy CITY
  beq a1
  ldx #L_sGTemple
a1: jsr SET
  jsr ROLL
  lda CITY
  bne out
  lda R+1
  ldy #GOLD
  jsr BELOW
  ldx #L_sTempleGold
  bcc look
  lda R+1
  ldy #GOLDBIG
  jsr BELOW
  ldx #L_sTempleGoldBig
  bcc look
  ldy #O_gem0
  ldx #0
l: jsr CHANCE
  bcc gem
  iny
  inx
  cpx #3
  bcc l
  jsr CHANCE
  bcs out
  lda #19
  jsr ROLLN
  tay
  lda BURIED,y
  jmp BURY_THING
gem: lda GEMS,x
  jmp BURY_THING
look: ldy #SELF
  txa
  sta (LB),y
out: rts
END-CODE
CODE LAVAPUT
  lda #K_lava
  ldx #L_sLava
  jsr SET
  jmp ROLL           \ when it first spurts
END-CODE
CODE DEEPPUT
  lda #K_solidLava
  ldx #L_sLava
  jmp SET
END-CODE
CODE BORDERPUT
  ldx #L_sTemple
  lda CITY
  beq a1
  ldx #L_sGTemple
a1: lda #K_border
  jsr SET
  jmp ROLL           \ gold in it? The look stays all the same
END-CODE
CODE FILLCELL \ scrRoomGen5: 1 a wall, 2 maybe one, T treasure. No cell has anything in it yet
  ldy CELLNR
  lda BUF,y
  beq out
  ldy #O_142
  cmp #2
  bcc half
  bne prize
  ldy #O_148
  jsr CHANCE
  bcs out
  ldy #O_150
half: jsr CHANCE
  bcs stone
  lda #K_block
  ldx #L_sBlock
  ldy CITY
  beq a1
  ldx #L_sGoldBlock
a1: jmp SET
stone: jmp STONEPUT
prize: ldy #O_179
  ldx #0
l: jsr CHANCE
  bcc got
  iny
  inx
  cpx #6
  bcc l
  bcs half           \ Y = the odds of 185
got: lda PRIZES_T,x
  jmp OLMEC_PUT
out: rts
END-CODE

\ --- scrSetupWalls ---
CODE COVERUP \ A = look of a plant, above: only where nothing is
  tax
  ldy #ABV
  lda (KB),y
  bne out
  txa
  sta (LB),y
out: rts
END-CODE
CODE TEMPLEWALL
  ldy #SELF
  lda (KB),y
  jsr STONE?
  bcs out
  lda #0
  sta T2
  lda ROW
  cmp #54
  bcs a2
  ldy #BLW
  lda (KB),y
  jsr STONE?
  bcc a2
  inc T2             \ 1: none below
a2: lda ROW
  beq above
  ldy #ABV
  lda (KB),y
  jsr STONE?
  bcc above
  ldy #O_W250
  jsr CHANCE
  ldx #0
  bcc plant
  ldy #O_W251
  jsr CHANCE
  bcs noplant
  inx
plant: lda COVER,x
  jsr COVERUP
noplant: ldy #RIGHT
  lda (KB),y
  jsr STONE?
  bcc a3
  lda #2
  ora T2
  sta T2
a3: ldy #LEFT
  lda (KB),y
  jsr STONE?
  bcc a4
  lda #4
  ora T2
  sta T2
a4: lda CITY
  asl a
  asl a
  asl a
  ora T2
  tay
  lda TEMPLE_UP,y
  bne set
above: lda T2
  beq out
  ldy CITY
  lda TEMPLE_DOWN,y
set: ldy #SELF
  sta (LB),y
out: rts
END-CODE
CODE LAVALOOK \ T7: lava below a surface has a surface too
  ldy #ABV
  lda (KB),y
  cmp #K_lava
  beq out
  ldy #O_W413
  jsr CHANCE
  lda #K_lavaTop
  bcs a1
  lda #K_lavaSpurt
a1: ldx #L_sLavaTop
  jmp SET
out: rts
END-CODE
CODE PUSHES \ blocks on temple walls can be pushed. O3: the block that was there falls to rubble
  ldy #SELF
  lda (KB),y
  cmp #K_block
  bne out
  ldy #BLW
  lda (KB),y
  jsr STONE?
  bcs out
  ldy #O_W466
  jsr CHANCE
  bcs out
  ldy #SELF
  lda #K_pushBlock
  sta (KB),y
  ldx #12
l: jsr ROLL
  dex
  bne l
out: rts
END-CODE
CODE LAVATOPS \ scrCheckWaterTop: the surface runs on to both sides
  lda #LAVAROW
  sta ROW
  lda #0
  sta COL
r: jsr AIM
  ldy #SELF+1
a0: jsr one
  iny
  cpy #SELF+41
  bne a0
  ldy #SELF+40
b: jsr two
  dey
  cpy #SELF
  bne b
  inc ROW
  lda ROW
  cmp #LAVAEND
  bcc r
  rts
one: lda (KB),y
  cmp #K_lava
  bne out
  dey
  lda (KB),y
  iny
  bne test
two: lda (KB),y
  cmp #K_lava
  bne out
  iny
  lda (KB),y
  dey
test: cmp #K_lavaTop
  beq top
  cmp #K_lavaSpurt
  bne out
top: lda #K_lavaTop
  sta (KB),y
  lda #L_sLavaTop
  sta (LB),y
out: rts
END-CODE
CODE SPECKS \ scrInitLevel 250-303: 20 pictures of 2x2 cells, behind all else
  lda #20
  sta CELLNR
l: lda #2
  jsr ROLLN
  asl a
  asl a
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
  ldx VEC
  ldy #SELF
  jsr two
  ldy #SELF+44
  jsr two
  dec CELLNR
  bne l
  rts
two: jsr one
  iny
one: lda (KB),y
  bne skip
  lda (LB),y
  cmp COVER
  beq skip
  cmp COVER+1
  beq skip
  lda SPECK,x
  sta (LB),y
skip: inx
  rts
END-CODE

\ --- from beginning to end ---
CODE OPENING \ empty cells before the wall; then what stands in the room file, O4, and the border
  stx SAVEX
  lda HSTATE2
  and #8
  beq a0
  inc CITY
a0: lda #55
  sta HROWS
  ldy #0
  tya
z:
  .rep 10
  sta $6000+I*256,y
  .end
  iny
  bne z
  sty COL
  sty ROW
w: jsr AIM
  lda ROW
  and #1
  asl a
  tax
  ldy #SELF
w1: lda CAVE,x
  sta (LB),y
  iny
  lda CAVE+1,x
  sta (LB),y
  iny
  cpy #SELF+42
  bcc w1
  inc ROW
  lda ROW
  cmp #55
  bcc w
  lda #0
  sta VEC
d0: ldy VEC
  lda DOORS,y
  sta COL
  lda DOORS+1,y
  sta ROW
  lda DOORS+3,y
  tax
  lda DOORS+2,y
  pha
  jsr AIM
  pla
  jsr SET
  lda VEC
  clc
  adc #4
  sta VEC
  cmp #8
  bcc d0
  ldy #ACTORBYTES-1
a1: lda ACTORS,y
  sta LIST,y
  dey
  bpl a1
  lda #<LIST+ACTORBYTES
  sta LISTP
  lda #>LIST+ACTORBYTES
  sta LISTP+1
  lda #<DEEPPUT
  sta VEC
  lda #>DEEPPUT
  sta VEC+1
  lda #<DEEP_AT
  ldy #>DEEP_AT
  jsr EACHRUN
  lda #<STONEPUT
  sta VEC
  lda #>STONEPUT
  sta VEC+1
  lda #<STONES_AT
  ldy #>STONES_AT
  jsr EACHRUN
  lda #2
  jsr ROLLN
  sta LIST+OLMECEXTRA
  lda #<LAVAPUT
  sta VEC
  lda #>LAVAPUT
  sta VEC+1
  lda #<LAVAS_AT
  ldy #>LAVAS_AT
  jsr EACHRUN
  lda #<BORDERPUT
  sta VEC
  lda #>BORDERPUT
  sta VEC+1
  jsr EACHBORDER
  ldx SAVEX
  rts
END-CODE
CODE ALLROOMS \ and the walls after them
  stx SAVEX
  lda #1
  sta FILLING
  lda #<FILLCELL
  sta VEC
  lda #>FILLCELL
  sta VEC+1
  jsr EACHROOM
  dec FILLING
  lda #<TEMPLEWALL
  sta VEC
  lda #>TEMPLEWALL
  sta VEC+1
  lda #<STONES_AT
  ldy #>STONES_AT
  jsr EACHRUN
  jsr EACHBORDER
  jsr EACHROOM
  lda #<LAVALOOK
  sta VEC
  lda #>LAVALOOK
  sta VEC+1
  lda #<LAVAS_AT
  ldy #>LAVAS_AT
  jsr EACHRUN
  lda #<PUSHES
  sta VEC
  lda #>PUSHES
  sta VEC+1
  jsr EACHROOM
  jsr SPECKS
  jsr LAVATOPS
  ldx SAVEX
  rts
END-CODE
CODE NARROW \ a plane from SRCP to VEC, from 44 to 42 columns. It goes down
  ldx #55
r: ldy #0
c: lda (SRCP),y
  sta (VEC),y
  iny
  cpy #42
  bne c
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
  bne r
  rts
END-CODE
CODE PLACED \ head and level to where the contract wants them. KIND first, then LOOK, then the things: each is over the next
  stx SAVEX
  ldy #3
h: lda DOORS,y       \ column and row
  sta HSTART,y
  lda DOORS+4,y
  sta HEND,y
  lda #0
  sta (LISTP),y
  dey
  bpl h
  lda STARTX
  sta HSTART+2
  lda ENDX
  sta HEND+2
  lda #0
  sta HSTART+3
  lda #3
  sta HEND+3
  lda #<KCELLS
  sta SRCP
  lda #>KCELLS
  sta SRCP+1
  lda #<TOKIND
  sta VEC
  lda #>TOKIND
  sta VEC+1
  jsr NARROW
  lda #<KCELLS+$A00
  sta SRCP
  lda #>KCELLS+$A00
  sta SRCP+1
  lda #<TOLOOK
  sta VEC
  lda #>TOLOOK
  sta VEC+1
  jsr NARROW
  lda #<LIST
  sta SRCP
  lda #>LIST
  sta SRCP+1
  lda #<TOTHINGS
  sta VEC
  lda #>TOTHINGS
  sta VEC+1
  ldy #0
t: lda (SRCP),y
  beq endlist
  .rep 3
  sta (VEC),y
  iny
  lda (SRCP),y
  .end
  and #$7F
  sta (VEC),y
  iny
  bne t
  inc SRCP+1
  inc VEC+1
  bne t
endlist:
  .rep 4
  sta (VEC),y
  iny
  .end
  ldx SAVEX
  rts
END-CODE
: OLMEC \ the first time up to the border, the second time from the rooms on. Between them bank 32 finds the way
  PHASEN C@ 1 = IF SEEDED OPENING EXIT THEN
  0 BANKNOW C! \ a cell between rooms and lava, where never anything is
  ALLROOMS PLACED ;
CODE GOICE
  jmp ICELIFE
END-CODE
: PHASE-38 HLEVEL C@ 10 = IF OLMEC ELSE GOICE THEN ;
DECIMAL
