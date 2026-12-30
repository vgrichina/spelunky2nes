\ gen-ice.fth: levels 9-12 with moai, alien ship and yeti lair. After gen-areas.fth, which has the map of the RAM,
\ and gen-shared.fth. The way is in gen-way.fth, the templates are in gen-plan.fth. Same order of rolls as reference/gen-ice.js; I1-I5 are the
\ quirks listed at its head. MKT = 1 means the yeti lair here: the second set of rooms.
\ Q_dark, Q_darkB (nothing breaks it), Q_darkS (of a shop), Q_ice: 80-83.
HEX
6FF2 CONSTANT YKING  \ the lair has its king
AD CONSTANT BARRED   \ the level has its barrier

\ --- bank 35: rooms, scrRoomGen3 and scrRoomGenYeti. The plan of each is made in bank 34, gen-plan.fth ---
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
jl: .byte <next <one <two <half <icy <fall <wall <floor <thin <moaiwall <spikes <third <push <door <top <deck <hull
jh: .byte >next >one >two >half >icy >fall >wall >floor >thin >moaiwall >spikes >third >push >door >top >deck >hull
two: ldy #O_two
  jsr CHANCE
  bcs next
one: ldy #SELF
  lda (KB),y
  bmi next
either: ldy #O_other \ in the ice one in ten is ice, in the lair one in six is not
  lda MKT
  beq a1
  ldy #O_yother
a1: jsr CHANCE
  lda #0
  rol a
  eor MKT
  beq icy
dark: lda #Q_dark
dark2: ldy #0
  jsr WALLPUT
  jmp next
half: ldy #O_half
  jsr CHANCE
  bcs next
icy: lda #Q_ice
  ldx #L_sIce
  jsr SOLIDX
  ldy #O_frozen
  jsr CHANCE
  bcs a2
  lda LISTP
  pha
  lda #T_frozenCaveman
  jsr PUT
  pla
  cmp LISTP
  beq a2              \ leave plain ice if the thing list is full
  lda #L_sFrozenIce
  ldy #SELF
  sta (LB),y
a2: jmp next
fall: lda #Q_darkFall
  ldx #L_sDarkFall
solid: jsr SOLIDX
  jmp next
wall: ldy #SELF
  lda (KB),y
  bmi a2
  lda #Q_darkS
  bne dark2
floor: lda #Q_shopSmooth
  ldx #L_sDarkSmooth
  bne solid
thin: ldy #SELF
  lda (KB),y
  bmi a2
  lda #Q_thinIce
  ldx #L_sThinIce1
  bne solid
moaiwall: ldy #SELF
  lda (KB),y
  bmi a2
  lda #Q_darkB
  bne dark2
third: ldy #O_Y317
  jsr CHANCE
  bcs a2
spikes: lda #Q_spikes
  ldx #L_sSpikes
soft: jsr SOFTX
  jmp next
push: ldy #O_push
  jsr CHANCE
  bcs a2
  lda #Q_pushBlock
  ldx #L_sPushBlock
  bne solid
hull: ldy #O_G421
  jsr CHANCE
  bcc either
deck: ldx #L_sAlienFloor
ship: lda #Q_ship
  bne solid
top: ldx #L_sAlienTop
  bne ship
door: jsr DOWN       \ first the block below; nothing breaks the one below the exit
  lda #Q_dark
  ldx DOORK
  cpx #Q_entrance
  beq b
  lda #Q_darkB
b: ldy #0
  jsr WALLPUT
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
CODE DARK!
  stx SAVEX
  lda #Q_dark
  ldy #0
  jsr WALLPUT
  ldx SAVEX
  rts
END-CODE
CODE YETI
  ldy #SELF
  lda #T_yeti
  jmp BEAST
END-CODE
CODE EMITTER \ with it the level's only barrier, three cells down
  stx SAVEX
  lda #Q_barrierEmitter
  ldx #L_sBarrierEmitter
  jsr SOFTX
  lda BARRED
  bne out
  inc BARRED
  jsr DOWN
  lda #Q_barrier
  ldx #L_sBarrier_0_0
  jsr SOFTX
  jsr DOWN
  lda #Q_barrier
  ldx #L_sBarrier_0_1
  jsr SOFTX
  jsr DOWN
  lda #Q_barrier
  ldx #L_sBarrier_0_2
  jsr SOFTX
out: ldx SAVEX
  rts
END-CODE
CODE MOAI \ 3x4 cells. Only its upper three can have something on them: the others are not in the list
  ldy #SELF
  lda (KB),y
  bpl go
  rts
go: stx SAVEX
  ldx #L_moaiLeft
  jsr edge
  inc COL
  jsr AIM
  lda #Q_moai
  ldx #L_sMoai2
  jsr SOLIDX
  inc COL
  jsr AIM
  ldx #L_moaiRight
  jsr edge
  dec COL
  dec COL
  jsr AIM
  ldx #0
r: jsr DOWN
  ldy #SELF
c: lda MOAI_NUMBER,x
  sta (KB),y
  lda MOAI_LOOK,x
  sta (LB),y
  inx
  iny
  cpy #SELF+3
  bne c
  cpx #3
  beq r
  cpx #6
  beq r
  inc COL
  lda COL
  sta MOAIC
  lda ROW
  sta MOAIR
  lda #T_crown
  jsr PUT
  ldx SAVEX
  rts
edge: lda #Q_moai    \ 4 cells high, so near the exit behind it
  jsr SOLIDX
  ldy #SELF
  lda (MB),y
  ora #1
  sta (MB),y
  rts
END-CODE
: RARE \ what LETTER stands for
  FURNITURE
  C_l_ IS? IF DAMSEL C@ IF T_lampRed ELSE T_lamp THEN 0 THING! EXIT THEN
  C_u_ IS? IF T_dice 1 6 RAND THING! EXIT THEN
  C_I IS? IF 1 0 AT-CELL T_goldIdol 0 THING! 0 IDOLMARKS EXIT THEN
  C_x_ IS? IF SACRIFICE EXIT THEN
  C_front3 IS? IF L_sAlienFront3 Q_ship SOLID! EXIT THEN
  C_E IS? IF O_G453 ODDS? IF P_SHIPB ELSE P_SHIPA THEN PICTURE EXIT THEN
  C_G IS? IF P_SHIP2 PICTURE EXIT THEN
  C_C IS? IF L_sAlienFront Q_ship 0 0 BLOCK L_sAlienFront Q_ship 0 1 BLOCK L_sAlienFront2 Q_ship 0 2 BLOCK EXIT THEN
  C_t_ IS? IF EMITTER EXIT THEN
  C_X IS? IF T_alienBoss GIANT EXIT THEN
  C_T IS? IF DARK! T_shipJetpack 0 THING! EXIT THEN
  C_M IS? IF MOAI EXIT THEN
  C_Y IS? IF 1 YKING C! T_yetiKing GIANT EXIT THEN
  C_y_ IS? IF YETI THEN ;
: PHASE-FILL
  OPENROOM  BEGIN FILL DUP LETTER C!  FF = 0 = WHILE  CENTRE RARE  0 0 AT-CELL  REPEAT
  LASTROOM? 0 = IF ANOTHER THEN ;

\ --- bank 38: inhabitants, scrEntityGen 338-377 ---
CODE TREASURES \ scrTreasureGen for the solid here, with nothing solid above. No webs in the ice
  ldy #SELF
  lda (MB),y
  lsr a
  bcs out
  ldy #ABV
  lda (KB),y
  beq free
  cmp #Q_spikes+1
  bcc out            \ a door or spikes
free: ldy #IN100
  jsr CHANCE
  lda #T_rock
  bcc put
  ldy #IN40
  jsr CHANCE
  lda #T_jar
  bcc put
  ldy #ABVL
  lda (KB),y
  sta TW
  ldy #ABVR
  and (KB),y
  bmi both
  lda (KB),y
  ora TW
  bpl open
  jsr UP2
  bpl open
alcove: ldx #IN_ALCOVE
  jmp CHAIN
both: jsr UP2
  bmi alcove
  ldx #IN_TUNNEL
  jmp CHAIN
open: ldx #IN_OPEN
  jmp CHAIN
put: jmp PUTABOVE
out: rts
END-CODE
CODE FARFROM \ X, Y = a door: carry clear if within 64 pixels, the outermost ones counted
  stx TW
  sty T
  sec
  lda COL
  sbc TW
  jsr abs
  bcs far
  sta TW
  sec
  lda ROW
  sbc T
  jsr abs
  bcs far
  adc TW
  cmp #8             \ 4 and 4 is far enough
far: rts
abs: bpl a1
  eor #$FF
  clc
  adc #1
a1: cmp #5
  rts
END-CODE
CODE SPRING? \ carry clear if a spring trap can stand on the block here
  ldy #SELF
  lda (LB),y
  cmp #L_sDark       \ I3
  bne no
  jsr UP2
  bmi no
  jsr UP
  jsr UP
  ldy #ABV
  lda (KB),y
  ldy #ABV2
  ora (KB),y
  asl a
  php
  jsr DOWN
  jsr DOWN
  plp
  bcs no
  ldx HEND
  ldy HEND+1
  jsr FARFROM
  bcc no
  ldy MOAIR
  bmi yes
  ldx MOAIC
  jsr FARFROM
  bcc no
yes: clc
  rts
no: sec
  rts
END-CODE
CODE DENIZENS \ all that one solid can bring
  ldy #ABV
  lda (KB),y
  bpl go
out: rts
go: jsr INSHOP
  bcs out
  lda ROW            \ 16 < y < 592
  cmp #2
  bcc treasure
  cmp #37
  bcs treasure
  ldy COL            \ no ship in the first room, nor on the floor below it
  lda ROOMCOL,y
  cmp STARTX
  bne a1
  ldy ROW
  cpy #10
  bcc quiet
a1: lda ROW          \ none on a block that hangs free, but in the last rows
  cmp #34
  bcs a2
  ldy #BLW
  lda (KB),y
  bmi a2
  ldy #BLW2
  lda (KB),y
  bpl quiet
a2: ldy #O_E358
  lda MKT
  beq a3
  ldy #O_E358Y
a3: jsr CHANCE
  bcs quiet
  lda #T_ufo
  jsr FACING
  ldy #ABV
  jsr BEAST
  jmp treasure
quiet: ldy #ABV
  lda (MB),y
  and #8
  bne treasure
  lda (KB),y
  cmp #Q_spikes
  beq treasure
  jsr AWAY
  bcc treasure
  ldy #O_E369
  jsr CHANCE
  bcs yeti
  jsr SPRING?
  bcs yeti
  jsr UP
  lda #Q_springTrap
  ldx #L_sSpringTrap
  jsr SOFTX
  jsr DOWN
  jmp treasure
yeti: ldy #O_E370
  jsr CHANCE
  bcs treasure
  lda #T_yeti
  ldy #ABV
  jsr BEAST
treasure: ldy #SELF
  lda (KB),y
  cmp #Q_sacAltarLeft
  beq a4
  cmp #Q_sacAltarRight
  beq a4
  jmp TREASURES
a4: rts
END-CODE
CODE INHABIT
  stx SAVEX
  sec                \ which odds of bones
  lda LEVEL
  sbc #9
  sta BOFF
  jsr DOORMARKS
  lda MOAIR
  bmi a1
  sta ROW
  lda MOAIC
  sta COL
  jsr NEARDOOR
a1: lda #<DENIZENS
  sta VEC
  lda #>DENIZENS
  sta VEC+1
  lda #0
  jsr EACH
  ldx SAVEX
  rts
END-CODE

\ --- the same bank: scrSetupWalls 108-188 and the end ---
CODE DARKWALL
  ldy #SELF
  lda (KB),y
  cmp #Q_ice
  bcs out
  lda #0
  sta TW             \ is one above?
  lda ROW
  beq above
  ldy #ABV
  lda (KB),y
  bpl bare
  cmp #Q_ice
  bcc above
bare: inc TW
  lda #L_sDarkUp
  ldy #SELF
  sta (LB),y
  ldy #O_W125
  jsr CHANCE
  lda COVER_DARK
  bcc a1
  lda COVER_DARK+1
a1: ldy #ABV
  jsr COVERUP
above: lda ROW
  cmp #33
  bcs out
  ldy #BLW
  lda (KB),y
  bpl open
  cmp #Q_ice
  bcc out
open: lda #L_sDarkDown
  ldy TW
  beq a2
  lda #L_sDarkUp2
a2: ldy #SELF
  sta (LB),y
out: rts
END-CODE
CODE ICEWALL
  ldy #SELF
  lda (KB),y
  cmp #Q_ice
  bne out
  lda #0
  ldy #ABV
  jsr none
  ldy #BLW
  jsr none
  ldy #LEFT
  jsr none
  ldy #RIGHT
  jsr none
  lsr a
  lsr a
  lsr a
  lsr a
  tay
  lda ICE_LOOK,y
  sta PN
  ldy #BLW
  lda (KB),y
  cmp #Q_ice
  beq set
  ldy #O_W170
  jsr CHANCE
  bcs set
  ldy #BLW
  lda (KB),y
  bmi set
  jsr DOWN
  lda #Q_iceBottom
  ldx #L_sIceBottom2
  jsr SOFTX
  jsr RANDOM           \ when it will drip
  jsr UP
set: ldy #SELF
  lda (LB),y
  cmp #L_sFrozenIce
  beq out
  lda PN
  sta (LB),y
out: rts
none: sta TW         \ A = A / 2, and bit 7 if there is no ice
  lda (KB),y
  eor #Q_ice
  cmp #1
  lda TW
  ror a
  rts
END-CODE
CODE WALLS
  stx SAVEX
  lda #<DARKWALL
  sta VEC
  lda #>DARKWALL
  sta VEC+1
  lda #0
  jsr EACH
  lda #<ICEWALL
  sta VEC
  lda #>ICEWALL
  sta VEC+1
  lda #0
  jsr EACH
  ldx SAVEX
  rts
END-CODE
: PHASE-LIFE INHABIT WALLS SPECKS GUARD SIFT KINDS SHARED REPORT PLACED ;
DECIMAL
