\ gen-jungle.fth: levels 5-8 with lake, graveyard and black market. After gen-areas.fth, which has the map
\ of the RAM. Same order of rolls as reference/gen-jungle.js; J1-J7 are the quirks listed at its head.
\ Q_lush, Q_lushB (nothing breaks it), Q_lushS (of a shop), Q_temple, Q_templeB, Q_tree: 80-85.
HEX
\ --- bank 32: border and way ---
CODE BORDER \ in the order of the original, column by column; the 43rd has two blocks
  stx SAVEX
  lda #0
  sta COL
c: lda #0
  sta ROW
r: jsr AIM
  lda #0
  jsr ENTRY
  ldy #SELF
  lda #Q_lushB
  sta (KB),y
  lda #L_sLush
  sta (LB),y
  jsr ROLL           \ gold in it? The look stays all the same
  lda COL
  beq all
  cmp #41
  beq all
  lda ROW
  bne next
  lda BOTTOM
  bne to
all: lda ROW
  cmp BOTTOM
  beq next
  adc #1             \ carry is clear
to: sta ROW
  bne r
next: inc COL
  lda COL
  cmp #43
  bne c
  ldx SAVEX
  rts
END-CODE
CODE SIZED \ a lake? The first roll of a level. Then its height
  ldy #34
  lda HSTATE2
  and #2
  bne dry
  ldy #LAKES
  jsr CHANCE
  ldy #34
  bcs dry
  inc LAKE
  lda #1
  sta HFLAGS2
  ldy #42
dry: sty HROWS
  dey
  sty BOTTOM
  rts
END-CODE
CODE MARKET? ( -- f )
  dex
  dex
  sec
  lda HSTATE
  and #8
  bne no
  lda HSTATE2
  and #2
  beq no
  clc
no: jmp FLAG
END-CODE
CODE MARKET-WAY
  ldy #15
l: lda MARKETWAY,y
  sta PATH,y
  dey
  bpl l
  lda #0
  sta STARTX
  lda #3
  sta ENDX
  inc MKT
  lda HSTATE
  ora #8
  sta HSTATE
  lda HFLAGS2
  ora #4
  sta HFLAGS2
  rts
END-CODE
CODE SHORES \ under the last row of rooms: the lake's upper and lower half
  ldy #3
l: lda #8
  sta PATH+12,y
  lda #7
  sta PATH5,y
  dey
  bpl l
  rts
END-CODE
: LAKE-ROOMS
  SHORES
  0 3 RAND BEGIN DUP ENDX C@ = WHILE DROP 0 3 RAND REPEAT  9 SWAP PATH5 + C! ;
CODE GRAVEYARD?
  ldy #CEMETERIES
  jsr CHANCE
  bcs no
  inc CEM
  lda HFLAGS2
  ora #2
  sta HFLAGS2
no: rts
END-CODE
: PHASE-WAY
  HLEVEL C@ 5 = IF HSTATE C@ FD AND HSTATE C! THEN
  SEEDED SIZED PLANES BORDER
  MARKET? IF 0 3 RAND DROP 0 3 RAND DROP MARKET-WAY
  ELSE MAKE-PATH  LAKE C@ IF LAKE-ROOMS THEN  MAKE-SHOP THEN
  GRAVEYARD?  0 RMX C! 0 RMY C! ;

\ --- banks 34 and 33: rooms, scrRoomGen2 and scrRoomGenMarket ---
CODE LEAVES \ here. Held from the left if a tree or other leaves are there
  ldy #LEFT
  lda (KB),y
  cmp #Q_tree
  beq held
  cmp #Q_leaves
  beq held
  cmp #Q_leavesRight
  beq held
  lda (MB),y
  and #2
  beq free
  dec COL            \ behind something else?
  lda #Q_leaves
  ldy #0
  jsr SEEK
  bcs a1
  lda #Q_leavesRight
  ldy #0
  jsr SEEK
a1: inc COL
  bcs held
free: ldx #L_sLeaves
  lda CEM
  beq a2
  ldx #L_sLeavesDead
a2: lda #Q_leaves
  jmp SOFTPUT
held: ldx #L_sLeavesRight
  lda CEM
  beq a3
  ldx #L_sLeavesDeadR
a3: lda #Q_leavesRight
  jmp SOFTPUT
END-CODE
CODE TREE
  lda COL
  sta CC
  lda ROW
  sta CR
  lda #0
  sta TRIES          \ how many trunks more
  sta TK
  sta PX             \ a branch right, left of the last one?
  sta PY
  lda #Q_tree
  ldx #L_sTreeTrunk
  jsr SOLIDPUT
l: lda TRIES
  cmp #5
  bcs end
  adc #1
  jsr ROLLN
  cmp #TRUNK
  bcs end
  ldy #ABV2
  lda (KB),y
  dey
  ora (KB),y
  ldy #ABV2+1
  ora (KB),y
  bmi end
  jsr UP
  lda #Q_tree
  ldx #L_sTreeTrunk
  jsr SOLIDPUT
  lda TRIES
  cmp #4
  bcs next
  ldy #O_right
  jsr CHANCE
  bcs a1
  lda PX
  bne a1
  inc COL
  jsr branch
  dec COL
  jsr AIM
  lda #1
  bne a2
a1: lda #0
a2: sta PX
  ldy #O_left
  jsr CHANCE
  bcs a3
  lda PY
  bne a3
  dec COL
  jsr branch
  inc COL
  jsr AIM
  lda #1
  bne a4
a3: lda #0
a4: sta PY
next: inc TRIES
  bne l
end: dec COL
  jsr AIM
  jsr LEAVES
  inc COL
  inc COL
  jsr AIM
  jsr LEAVES
  lda CC
  sta COL
  lda CR
  sta ROW
  jmp AIM
branch: jsr AIM
  ldx #L_sTreeBranchRight
  lda CEM
  beq b1
  ldx #L_sTreeBranchDeadR
b1: lda #Q_treeBranch
  jmp SOFTPUT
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
  cmp #FAST
  bcs rare
  tay
  lda jl,y
  sta VEC
  lda jh,y
  sta VEC+1
  jmp (VEC)
jl: .byte <next <one <two <seven <water <pool <three <wall <behind <ladder <temple <either <vine <top <spikes <push <door <trap <tree
jh: .byte >next >one >two >seven >water >pool >three >wall >behind >ladder >temple >either >vine >top >spikes >push >door >trap >tree
two: ldy #O_two
  jsr CHANCE
  bcs next
one: ldy #SELF
  lda (KB),y
  bmi next
lush: lda #Q_lush
lush2: ldy #0
  jsr WALLPUT
  jmp next
seven: ldy #O_seven
  jsr CHANCE
  bcs next
spikes: lda #Q_spikes
  ldx #L_sSpikes
soft: jsr SOFTPUT
  jmp next
pool: jsr wet
  ldy #O_J388
  jsr CHANCE
  bcc lush
  bcs next
behind: jsr wet
  jmp lush
three: ldy #SELF
  lda (KB),y
  bmi next
  ldy #O_three
  jsr CHANCE
  bcs lush
water: jsr wet
  jmp next
wall: ldy #SELF
  lda (KB),y
  bmi next
  lda #Q_lushS
  bne lush2
vine: lda #Q_vine
  ldx #L_sVine
  bne soft
ladder: lda #Q_ladder
  ldx #L_sLadder
  bne soft
top: lda #Q_ladderTop
  ldx #L_sLadderTop
  bne soft
either: ldy #SELF
  lda (KB),y
  bmi next
  ldy #O_J341
  jsr CHANCE
  bcs lush
  bcc stone
temple: ldy #SELF
  lda (KB),y
  bmi next
stone: ldy WBLK       \ for EACHTEMPLE
  lda MASKS,y
  ora #2
  sta MASKS,y
  lda #Q_temple
  sta TEMPLES
  ldy #3
  jsr WALLPUT
  jmp next
push: lda #Q_pushBlock
  ldx #L_sPushBlock
  bne solid
trap: lda #Q_trapBlock
  ldx #L_sSkullBlock
solid: jsr SOLIDPUT
  jmp next
tree: jsr TREE
  jmp next
wet: lda #Q_water
  ldx #L_sWater
  jmp SOFTPUT
door: jsr DOWN       \ first the block below; nothing breaks the one below the exit
  lda #Q_lush
  ldx DOORK
  cpx #Q_entrance
  beq b
  lda #Q_lushB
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
CODE PATCH \ 5, 6, 8 and V become smaller templates, maybe over cells yet to be looked at
  stx SAVEX
  ldx #0
l: lda BUF,x
  cmp #C_5
  bcc next
  sbc #C_5
  tay
  lda PATCH_SIZE,y
  sta TL
  sty TK
  cpy #1
  beq six
  bcs others
  ldy #O_rare5
  jsr CHANCE
  bcs common
  lda #RARE5Z-RARE5A+1
  jsr ROLLN
  clc
  adc #MARK5Z
  bne put            \ behind the common ones
common: lda #MARK5Z
  bne roll
six: lda #MARK6Z
  bne roll
others: lda #MARK8Z
  cpy #2
  beq roll
  lda #MARKVZ
roll: jsr ROLLN
put: ldy TK
  jsr PATCHAT
next: inx
  cpx #80
  bcc l
  ldx SAVEX
  rts
END-CODE
CODE SOLID! ( look number -- )
  stx SAVEX
  lda 0,x
  pha
  lda 2,x
  tax
  pla
  jsr SOLIDPUT
  ldx SAVEX
  inx
  inx
  inx
  inx
  rts
END-CODE
CODE PICTURE ( picture -- )
  stx SAVEX
  ldy 0,x
  jsr PIC
  ldx SAVEX
  inx
  inx
  rts
END-CODE
CODE IDOLMARKS \ blocks near the idol here carry nothing
  stx SAVEX
  inc IDOLS
  lda COL
  sta PX
  sec
  lda ROW
  sta PY
  sbc #IDOL_UP
  sta ROW
  ldx #0
l: sec
  lda PX
  sbc IDOL_LEFT,x
  sta COL
  lda IDOL_WIDE,x
  sta TK
  lda ROW
  bmi c1
  cmp HROWS
  bcs next
c1: lda COL
  bmi c2
  cmp #43
  bcs c2
  jsr AIM
  ldy #SELF
  lda (MB),y
  ora #1
  sta (MB),y
c2: inc COL
  dec TK
  bne c1
next: inc ROW
  inx
  cpx #IDOL_ROWS
  bcc l
  lda PX
  sta COL
  lda PY
  sta ROW
  jsr AIM
  ldx SAVEX
  rts
END-CODE
CODE JAWS
  stx SAVEX
  lda #Q_water
  ldx #L_sWater
  jsr SOFTPUT
  ldy #BLW           \ 26 pixels high
  lda (MB),y
  ora #8
  sta (MB),y
  ldy #SELF
  lda #T_jaws
  jsr BEAST
  ldx SAVEX
  rts
END-CODE
CODE KEEPER ( extra -- )
  lda 0,x
  sta EXTRA
  inx
  inx
  ldy #SELF
  lda #T_shopkeeper
  jmp BEAST
END-CODE
CODE TAKESHOP ( k -- ) \ the first kind from k on that the market has not yet; the last one free is a general store, J4
  lda 0,x
  inx
  inx
  stx SAVEX
  tax
  stx T
l: ldy #0
  lda SHOPSET
  and bits,x
  bne taken
  lda SHOPSET
  ora bits,x
  sta SHOPSET
  stx SHOPT
  iny
taken: inx
  cpx #6
  bcc a1
  ldx #1
a1: cpx T
  beq last
  dey
  bne l
  beq out
last: lda #1
  sta SHOPT
out: ldx SAVEX
  rts
bits: .byte 0 1 2 4 8 16
END-CODE
: BLOCK    ( look number dx dy -- ) AT-CELL SOLID! ;
: RARE     ( code -- )
  COL C@ CC C!  ROW C@ CR C!
  DUP C_b_ = IF L_sLushSmooth Q_shopSmooth SOLID! THEN
  DUP C_K = IF SHOPT C@ KEEPER THEN
  DUP C_k_ = IF SHOPT C@ SHOPLOOK Q_sign SOLID! THEN
  DUP C_i_ = IF SHOP-ITEM 1 THING! THEN
  DUP C_l_ = IF DAMSEL C@ IF MKT C@ IF T_lamp ELSE T_lampRed THEN ELSE T_lamp THEN 0 THING! THEN
  DUP C_W = IF HSTATE C@ 30 AND IF HHERO C@ DUP 0 = IF P_WANTED0 ELSE DUP 1 = IF P_WANTED1 ELSE P_WANTED2 THEN THEN PICTURE DROP THEN THEN
  DUP C_Q = IF SHOPT C@ 6 = IF P_DICE PICTURE THEN THEN
  DUP C_q_ = IF J417A J417Z RAND DROP PRIZE? 2 THING! THEN
  DUP C_ice = IF L_sIceBlock Q_shopSolid SOLID! THEN
  DUP C_u_ = OVER C_z_ = + IF T_dice 1 6 RAND THING! THEN
  DUP C_D = IF T_damsel 1 THING! THEN
  DUP C_A = IF T_ankh 1 THING! THEN
  DUP C_J = IF JAWS THEN
  DUP C_p_ = IF J492A J492Z RAND DROP T_fakeBones 0 THING! THEN
  DUP C_I = IF 1 0 AT-CELL T_goldIdol 0 THING! IDOLMARKS THEN
  DUP C_C = IF 1 0 AT-CELL T_crystalSkull 0 THING! IDOLMARKS THEN
  C_x_ = IF
    L_sSacAltarLeft Q_sacAltarLeft 0 0 BLOCK  L_sSacAltarRight Q_sacAltarRight 1 0 BLOCK
    -1 -3 AT-CELL COL C@ KALIC C! ROW C@ KALIR C! P_KALI PICTURE
    1 -4 AT-CELL T_kaliHead 1 3 RAND THING! THEN
  0 0 AT-CELL ;
: JUNGLE-ROOM ( -- set n )
  PTYPE C@ 0 = IF O_J79 ODDS? IF
    S_side
    ALTAR C@ 0 = IF O_J81 ODDS? IF 1 ALTAR C! A EXIT THEN THEN
    IDOL C@ IF J88A J88Z RAND EXIT THEN
    J92A J92Z RAND DUP 9 = IF 1 IDOL C! THEN EXIT
  THEN THEN
  PTYPE C@ 2 U< IF S_main J121A J121Z RAND EXIT THEN
  PTYPE C@ 3 = IF S_landing J145A J145Z RAND EXIT THEN
  PTYPE C@ 4 = IF S_shopL J164A J164Z RAND EXIT THEN
  PTYPE C@ 5 = IF S_shopR J179A J179Z RAND EXIT THEN
  PTYPE C@ 7 = IF S_lakeBottom J192A J192Z RAND EXIT THEN
  PTYPE C@ 8 = IF S_lakeTop ABOVE C@ 2 = IF J207A J207Z ELSE J209A J209Z THEN RAND EXIT THEN
  PTYPE C@ 9 = IF S_mouth J224A J224Z RAND EXIT THEN
  S_drop ABOVE C@ 2 = IF J232A J232Z ELSE J231A J231Z THEN RAND ;
: MARKET-ROOM ( -- set n )
  PTYPE C@ 1 = IF S_market_main M79A M79Z RAND EXIT THEN
  PTYPE C@ 3 = IF S_market_landing M97A M97Z RAND EXIT THEN
  PTYPE C@ 4 = IF RMX C@ 3 = IF S_market_ankh 0 9 SHOPT C! EXIT THEN
    M123A M123Z RAND TAKESHOP S_market_shopL 0 EXIT THEN
  PTYPE C@ 5 = IF S_market_shopR 0 6 SHOPT C! EXIT THEN
  S_market_drop ABOVE C@ 2 = IF M150A M150Z ELSE M149A M149Z THEN RAND ;
: CHOOSE   ( -- set n )
  OPENROOM  FF ABOVE C!  RMY C@ IF RMY C@ 1 - DUP + DUP + RMX C@ + PATH + C@ ABOVE C! THEN
  Q_exit DOORK C!
  RMY C@ 0 = IF RMX C@ STARTX C@ = IF
    Q_entrance DOORK C!
    MKT C@ IF S_market_start ELSE S_start THEN PTYPE C@ 2 = IF J54A J54Z ELSE J55A J55Z THEN RAND EXIT THEN THEN
  RMY C@ 3 = IF RMX C@ ENDX C@ = IF
    MKT C@ IF S_market_end ABOVE C@ 2 = IF M67A M67Z ELSE M68A M68Z THEN RAND EXIT THEN
    S_end LAKE C@ IF J67A J67Z ELSE ABOVE C@ 2 = IF J68A J68Z ELSE J69A J69Z THEN THEN RAND EXIT THEN THEN
  MKT C@ IF MARKET-ROOM ELSE JUNGLE-ROOM THEN ;
: SHOPROOM? ( set -- f ) DUP S_shopL = SWAP S_shopR = + ;
: SHOPKIND ( n -- n' ) \ the numbers 1-5 share the plain shop, 6 and 7 have rooms of their own
  DUP SHOPT C! DUP HSHOP C!  DUP 7 = IF 1 DAMSEL C! THEN  DUP 6 U< IF DROP 0 ELSE 5 - THEN ;
: PHASE-PLAN \ which template, and its cells in BUF. PHASE-FILL makes it, and comes back here for the next room
  CHOOSE  OVER SHOPROOM? IF SHOPKIND THEN
  OVER >R UNPACK R> S_side = \ of two versions the graveyard has the first
  SWAP IF IF CEM C@ 0 = ELSE O_J130 ODDS? 0 = THEN IF SECOND THEN ELSE DROP THEN
  PATCH ;
CODE PRUNE \ a branch right below leaves falls off before one sees it: scrSetupWalls, but nothing asks for branches till then
  ldy #ABV
  lda (KB),y
  cmp #Q_leaves
  beq off
  cmp #Q_leavesRight
  beq off
  lda (MB),y
  and #2
  beq out
  dec ROW
  lda #Q_leaves
  ldy #0
  jsr SEEK
  bcs a1
  lda #Q_leavesRight
  ldy #0
  jsr SEEK
a1: inc ROW
  bcs off
out: rts
off: lda CEM
  bne a2
  inc BROKEN
a2: ldy #SELF
  lda (KB),y
  cmp #Q_treeBranch
  bne end
  lda (MB),y
  bmi water
  lda #0
  sta (KB),y
  lda ROW
  and #3
  asl a
  asl a
  sta T
  lda COL
  and #3
  ora T
  tay
  lda CAVE,y
  ldy #SELF
  sta (LB),y
end: jmp GONE
water: lda #Q_water
  sta (KB),y
  bne end
END-CODE
CODE PRUNE-ALL
  stx SAVEX
  lda #<PRUNE
  sta VEC
  lda #>PRUNE
  sta VEC+1
  lda #Q_treeBranch
  jsr EACH
  ldx SAVEX
  rts
END-CODE
CODE LASTROOM? ( -- f ) \ on to the next room: then the two phases once more
  dex
  dex
  inc RMX
  lda RMX
  cmp #4
  bcc more
  lda #0
  sta RMX
  inc RMY
  clc
  lda #4
  adc LAKE
  cmp RMY
  beq last
more: dec PHASEN
  dec PHASEN
  sec
  jmp FLAG
last: clc
  jmp FLAG
END-CODE
: PHASE-FILL
  OPENROOM BEGIN FILL DUP FF = 0 = WHILE RARE REPEAT DROP
  LASTROOM? IF PRUNE-ALL THEN ;

\ --- bank 37: inhabitants, scrInitLevel 186-226 and scrEntityGen 173-337 ---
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
  lda MKT
  bne light
  inc DARK
light: lda #MARKETCHANCE
  sta MCH
  lda HSTATE2
  lsr a
  bcs made
  ldy #O_I189
  lda LEVEL
  cmp #6
  bcc roll
  ldy #O_I190
  cmp #7
  bcc roll
  bne made
  beq yes
roll: jsr CHANCE
  bcs made
yes: inc GENM
made: sec            \ which odds of bones
  lda LEVEL
  sbc #5
  ldy CEM
  beq a1
  ora #4
a1: sta BOFF
  rts
END-CODE
CODE NEARDOOR \ 5x5 blocks around COL, ROW carry nothing. COL and ROW stay
  lda ROW
  pha
  sec
  sbc #2
  sta ROW
  jsr AIM
  lda #5
  sta TK
r: ldy #SELF-2
c: lda (MB),y
  ora #1
  sta (MB),y
  iny
  cpy #SELF+3
  bne c
  jsr DOWN
  dec TK
  bne r
  pla
  sta ROW
  jmp AIM
END-CODE
CODE SQUARES
  .byte 0 1 4 9 16
END-CODE
CODE AWAY \ carry set if more than 64 pixels from the entrance
  sec
  lda COL
  sbc HSTART
  jsr abs
  bcs far
  lda SQUARES,y
  sta T
  sec
  lda ROW
  sbc HSTART+1
  jsr abs
  bcs far
  lda SQUARES,y
  adc T              \ carry is clear
  cmp #17
far: rts
abs: bpl a1
  eor #$FF
  clc
  adc #1
a1: tay
  cpy #5
  rts
END-CODE
CODE DOORMARKS
  ldy #0
  jsr one
  ldy #4
one: lda HSTART,y
  sta COL
  lda HSTART+1,y
  sta ROW
  jmp NEARDOOR
END-CODE
CODE SEAM? \ carry set in the columns where two rooms meet
  lda COL
  cmp #10
  beq yes
  cmp #11
  beq yes
  cmp #20
  beq yes
  cmp #21
  beq yes
  cmp #30
  beq yes
  cmp #31
  beq yes
  clc
yes: rts
END-CODE
CODE GRAVE
  ldy #SELF
  lda (KB),y
  cmp #Q_temple
  bcs out
  ldy #ABV
  lda (KB),y
  bmi out
  beq a1
  cmp #Q_exit+1
  bcc out
a1: ldy #O_E184
  jsr CHANCE
  bcs out
  jsr SEAM?
  bcs out
  ldy #SELF
  lda (MB),y
  and #4
  sta SK             \ a gem in the block below?
  jsr UP
  lda #5
  jsr ROLLN
  tax
  lda GRAVE_LOOK,x
  tax
  lda #Q_grave
  jsr SOLIDPUT
  ldy #O_E188
  jsr CHANCE
  bcs poor
  ldy #SELF
  lda #L_sGraveAsh
  sta (LB),y
  lda #T_shotgunCenter
  bne put            \ J1
poor: lda SK
  bne out
  ldy #O_E198
  jsr CHANCE
  lda #T_goldNugget
  bcc put
  ldy #O_E199
  jsr CHANCE
  lda #T_sapphireBigCenter
  bcc put
  ldy #O_E200
  jsr CHANCE
  lda #T_emeraldBigCenter
  bcc put
  ldy #O_E201
  jsr CHANCE
  lda #T_rubyBigCenter
  bcs out
put: inc ROW
  jmp PUT
out: rts
END-CODE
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
  adc BOFF
  tay
fixed: jsr CHANCE
  bcs next
  lda CHAIN_THING,x
  cmp #T_bones
  beq bones
  cmp #T_damsel
  bne put
  ldy #ABV           \ she is not left in water
  lda (MB),y
  bmi next
  lda #T_damsel
  sta DAMSEL
put: jmp PUTABOVE
bones: jmp BONES
next: inx
  bne l
out: rts
END-CODE
CODE UP2 \ A = number two cells up; above the sky is nothing
  lda ROW
  bmi sky
  ldy #ABV2
  lda (KB),y
  rts
sky: lda #0
  rts
END-CODE
CODE TREASURES \ scrTreasureGen for the solid here
  ldy #SELF
  lda (MB),y
  lsr a
  bcs out
  ldy #ABV
  lda (KB),y
  bmi out
  beq free
  cmp #Q_spikes
  beq out
  cmp #Q_exit+1
  bcc out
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
  sta T2
  ldy #ABVR
  and (KB),y
  bmi both
  lda (KB),y
  ora T2
  bpl open
  jsr UP2
  bpl open
alcove: ldy #IN5
  jsr CHANCE
  bcc web
  ldx #IN_ALCOVE
  jmp CHAIN
both: jsr UP2
  bmi alcove
  ldy #IN10
  jsr CHANCE
  bcc web
  ldx #IN_TUNNEL
  jmp CHAIN
open: ldx #IN_OPEN
  jmp CHAIN
web: jmp WEBUP
put: jmp PUTABOVE
out: rts
END-CODE
CODE SPEARS \ the block becomes a spear trap, two cells high
  lda #0
  jsr ENTRY
  ldy #SELF
  lda #Q_spearBottom
  sta (KB),y
  lda #L_sSpearTrap2
  sta (LB),y
  jsr UP
  ldy #SELF
  lda (KB),y
  pha
  ldx #L_sSpearTrap1
  lda DARK
  beq a1
  ldx #L_sSpearTrapLit
a1: lda #Q_spearTop
  jsr SOLIDPUT
  jsr GONE           \ the block
  pla
  cmp #Q_spikes
  bne a2
  ldy #1             \ J7: spikes on it go
  jsr SEEK
a2: lda SK
  cmp #Q_grave
  bne a3
  ldy #12            \ a grave falls to rubble
l: tya
  pha
  jsr ROLL
  pla
  tay
  dey
  bne l
a3: jmp DOWN
END-CODE
CODE DENIZENS \ all that one solid can bring
  ldy #O_E210
  jsr CHANCE
  bcs a1
  lda ROW            \ all of it would be above the map
  bmi a1
  ldy #ABV
  lda (KB),y
  bmi a1
  dec ROW
  jsr UP
  ldy #P_TREES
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
  sta ABOVE
  bpl nogate         \ the way into the market: y > 32, something above, not made yet
  lda ROW
  bmi nogate
  cmp #3
  bcc nogate
  lda GENM
  beq nogate
  lda HSTATE2
  lsr a
  bcs nogate
  lda ABOVE
  cmp #Q_tree
  beq less
  cmp #Q_lushB
  beq less
  cmp #Q_templeB
  beq less
  lda SK
  cmp #Q_sacAltarLeft
  beq less
  cmp #Q_sacAltarRight
  beq less
  lda GENM           \ 1 the chance is MCH, 2 it is below zero: that always wins
  lsr a
  bcc below
  lda MCH
  jsr ROLLN
  cmp #0
  beq gate
less: lda MCH        \ J3
  beq zero
  dec MCH
  jmp treasure
zero: lda #2
  sta GENM
  jmp treasure
below: jsr ROLL
gate: lda HSTATE2
  ora #1
  sta HSTATE2
  lda HFLAGS2
  ora #8
  sta HFLAGS2
  ldy SK             \ nothing breaks the block below it
  cpy #Q_tree
  bcs a3
  lda #Q_lushB
  cpy #Q_temple
  bcc a4
  lda #Q_templeB
a4: ldy #SELF
  sta (KB),y
  sta SK
  lda (MB),y
  bpl a3
  ora #2             \ a border has no wet kind: its water goes to the list
  sta (MB),y
a3: dec ROW
  lda COL
  sta DOORC
  lda ROW
  sta DOORR
  lda #T_xMarket
  jsr PUT
  jsr NEARDOOR
  inc ROW
  jsr AIM
  jmp treasure
nogate: lda SK       \ a spear trap or a torch?
  cmp #Q_tree
  beq treasure
  cmp #Q_sacAltarLeft
  beq beasts
  cmp #Q_sacAltarRight
  beq beasts
  lda ROW
  beq treasure
  lda ABOVE
  bmi treasure
  jsr UP2
  bmi treasure
  ldy #ABV
  lda (MB),y
  and #8
  bne treasure
  ldy #LEFT
  lda (KB),y
  ldy #RIGHT
  and (KB),y
  bmi treasure
  ldy #BLW
  lda (KB),y
  bpl treasure
  lda COL
  cmp DOORC
  bne a5
  lda ROW
  cmp DOORR
  beq treasure
a5: jsr AWAY
  bcc treasure
  lda DARK
  beq a6
  lda ROW
  bmi a7
  ldy #ABV2
  lda (MB),y
  bmi a6
a7: ldy #O_E235
  jsr CHANCE
  bcs a6
  ldy ROW
  dey
  dey
  lda #T_tikiTorch
  jsr PUTAT
  jmp treasure
a6: ldy #O_E239
  jsr CHANCE
  bcs treasure
  jsr SEAM?
  bcs treasure
  jsr SPEARS
treasure: lda SK
  cmp #Q_sacAltarLeft
  beq beasts
  cmp #Q_sacAltarRight
  beq beasts
  jsr TREASURES
beasts: ldy COL       \ none in the first room, nor on the floor below it
  lda ROOMCOL,y
  cmp STARTX
  bne a8
  ldy ROW
  iny
  iny
  cpy #12
  bcc out
a8: lda ROW          \ y < H - 64
  bmi a9
  clc
  adc #4
  cmp HROWS
  bcs up
a9: ldy #BLW
  lda (KB),y
  bmi up
  ldy #BLW2
  lda (KB),y
  bmi up
  lda (MB),y
  ldy #BLW
  ora (MB),y
  bmi up
  lda DARK
  beq bat
  ldy #O_E271
  jsr CHANCE
  bcs bat
  lda #21
  jsr ROLLN
  clc
  adc #10
  sta EXTRA
  lda #T_scarab
  bne under
bat: ldy #O_E272
  lda CEM
  beq a10
  ldy #O_E272C
a10: jsr CHANCE
  bcs up
  lda #T_bat
under: ldy #BLW
  jsr BEAST
up: lda ROW
  bmi out
  cmp #2
  bcc out
  ldy #ABV
  lda (KB),y
  bpl a11
out: rts
a11: lda CEM
  bne dead
  lda (MB),y
  bmi wet
  ldy #O_E289
  jsr CHANCE
  bcs a12
  lda MKT            \ none beside the shopkeepers
  beq a13
  lda ROW
  and #7
  beq a12
a13: lda #T_manTrap
  bne above
a12: ldy #O_E290
  jsr CHANCE
  lda #T_caveman
  bcc above
  ldy #O_E291
  jsr CHANCE
  lda #T_fireFrog
  bcc faced
  ldy #O_E292
  jsr CHANCE
  bcs out
  lda #T_frog
faced: jsr FACING
above: ldy #ABV
  jmp BEAST
wet: ldy #O_E294
  jsr CHANCE
  lda #T_fireFrog
  bcc faced
  ldy #O_E295
  jsr CHANCE
  bcs out
  lda #T_frog
  bne faced
dead: ldy #O_E282
  jsr CHANCE
  lda #T_zombie
  bcc faced
  ldy #O_E283
  jsr CHANCE
  bcs out
  lda #T_vampire
  bne above
END-CODE
CODE MONKEY
  ldy #O_E323
  jsr CHANCE
  bcs out
  lda #T_monkey
  jsr FACING
  jmp PUT
out: rts
END-CODE
CODE FISH
  ldy #SELF
  lda (KB),y
  bmi out
  ldy #O_E330
  jsr CHANCE
  bcs out
  lda #T_deadFish
  ldy CEM
  bne put
  ldy #O_piranha
  jsr CHANCE
  bcs a1
  inc EXTRA
a1: lda #T_piranha
put: jmp PUT
out: rts
END-CODE
CODE INHABIT
  stx SAVEX
  jsr DOORMARKS
  lda CEM
  beq a1
  lda #<GRAVE
  sta VEC
  lda #>GRAVE
  sta VEC+1
  lda #0
  jsr EACH
a1: lda #<DENIZENS
  sta VEC
  lda #>DENIZENS
  sta VEC+1
  lda #0
  jsr EACH
  lda #<MONKEY
  sta VEC
  lda #>MONKEY
  sta VEC+1
  lda #Q_vine
  jsr EACH
  lda WATERS
  beq a2
  lda #<FISH
  sta VEC
  lda #>FISH
  sta VEC+1
  lda #Q_water
  jsr EACH
a2: ldx SAVEX
  rts
END-CODE
: PHASE-LIFE FATE INHABIT ;

\ --- bank 39: scrSetupWalls and the end ---
CODE LUSHWALL \ and the tops of trees
  ldy #SELF
  lda (KB),y
  cmp #Q_temple
  bcs notlush
  lda #0
  sta T2             \ is one above?
  lda ROW
  beq above
  ldy #ABV
  lda (KB),y
  bpl bare
  cmp #Q_temple
  bcc above
bare: inc T2
  lda #L_sLushUp
  ldy #SELF
  sta (LB),y
  ldy #O_W87
  jsr CHANCE
  ldx #2
  bcc a1
  ldy #O_W88
  jsr CHANCE
  ldx #0
  bcc a1
  inx
a1: lda COVER_LUSH,x
  ldy #ABV
  jsr COVERUP
above: lda ROW
  cmp BOTTOM
  bcs out
  ldy #BLW
  lda (KB),y
  bpl open
  cmp #Q_temple
  bcc out
open: ldx #L_sLushDown
  lda T2
  beq a2
  ldx #L_sLushUp2
a2: txa
  ldy #SELF
  sta (LB),y
  ldy #BLW
  lda (KB),y
  bmi out
  ldy #O_W100
  jsr CHANCE
  ldx #3
  bcc a3
  ldy #O_W101
  jsr CHANCE
  bcs out
  inx
a3: lda COVER_LUSH,x
  ldy #BLW
  jmp COVERUP
notlush: cmp #Q_tree
  bne out
  ldy #ABV
  lda (KB),y
  cmp #Q_tree
  beq out
  lda #L_sTreeTop
  ldy CEM
  beq a4
  lda #L_sTreeTopDead
a4: ldy #SELF
  sta (LB),y
out: rts
END-CODE
CODE STONE? \ A = number: carry set if oTemple
  cmp #Q_temple
  beq yes
  cmp #Q_templeB
  beq yes
  clc
yes: rts
END-CODE
CODE TEMPLEWALL
  ldy #SELF
  lda (KB),y
  jsr STONE?
  bcc out
  lda #0
  sta T2
  lda ROW
  cmp BOTTOM
  bcs a2
  ldy #BLW
  lda (KB),y
  jsr STONE?
  bcs a2
  inc T2             \ 1: none below
a2: ldy ROW
  beq above
  ldy #ABV
  lda (KB),y
  jsr STONE?
  bcs above
  ldy #O_W250
  jsr CHANCE
  ldx #0
  bcc plant
  ldy #O_W251
  jsr CHANCE
  bcs noplant
  inx
plant: lda COVER_TEMPLE,x
  ldy #ABV
  jsr COVERUP
noplant: ldy #RIGHT
  lda (KB),y
  jsr STONE?
  bcs a3
  lda #2
  ora T2
  sta T2
a3: ldy #LEFT
  lda (KB),y
  jsr STONE?
  bcs a4
  lda #4
  ora T2
  sta T2
a4: ldy T2
  lda TEMPLE_UP,y
  bne set
above: lda T2
  beq out
  lda #L_sTempleDown
set: ldy #SELF
  sta (LB),y
out: rts
END-CODE
CODE SHADE \ A = which look of water, at offset Y
  asl a
  asl a
  asl a
  asl a
  sta T
  lda (MB),y
  and #$8F
  ora T
  sta (MB),y
  rts
END-CODE
CODE WATERLOOK
  ldy #BLW
  lda (KB),y
  bpl a1
  lda (MB),y
  eor #$80
a1: and #$80
  sta T2             \ 80: rock below, and dry
  ldy #ABV
  lda (MB),y
  bmi wet
  lda (KB),y
  bmi roof
  lda ROW
  cmp TOPS
  bcs a2
  sta TOPS
a2: cmp TOPEND
  bcc a3
  sta TOPEND
a3: lda #1             \ the surface
  ldy #SELF
  jmp SHADE
wet: lda T2
  bpl out
  ldy #ABV2
  lda (MB),y
  bpl roof
  ldy #O_W378
  jsr CHANCE
  bcs roof
  lda #7
  ldy #SELF
  jsr SHADE
  lda #6
  ldy #ABV
  jmp SHADE
roof: lda T2
  bpl out
  lda #4
  jsr ROLLN
  clc
  adc #2
  ldy #SELF
  jmp SHADE
out: rts
END-CODE
CODE LADDER? \ is a vine or ladder at offset Y, ROW + A? carry set
  sta T2
  lda (KB),y
  cmp #Q_vine
  beq yes
  cmp #Q_ladder
  beq yes
  lda (MB),y
  and #2
  beq no
  clc
  lda ROW
  pha
  adc T2
  sta ROW
  lda #Q_vine
  ldy #0
  jsr SEEK
  bcs a1
  lda #Q_ladder
  ldy #0
  jsr SEEK
a1: pla
  sta ROW
  rts
no: clc
yes: rts
END-CODE
CODE VINELOOK
  ldy #SELF
  lda (KB),y
  cmp #Q_vine
  bne out
  ldy #ABV
  lda #$FF
  jsr LADDER?
  lda #L_sVineSource
  bcc set
  ldy #BLW
  lda #1
  jsr LADDER?
  lda #L_sVineBottom
  bcs out
set: ldy #SELF
  sta (LB),y
out: rts
END-CODE
CODE BRANCHLOOK
  ldy #SELF
  lda (KB),y
  cmp #Q_treeBranch
  bne out
  ldy #RIGHT
  lda (KB),y
  cmp #Q_tree
  bne out
  lda #L_sTreeBranchLeft
  ldy CEM
  beq a1
  lda #L_sTreeBranchDeadL
a1: ldy #SELF
  sta (LB),y
out: rts
END-CODE
CODE WALLS
  stx SAVEX
  lda #<LUSHWALL
  sta VEC
  lda #>LUSHWALL
  sta VEC+1
  lda #0
  jsr EACH
  lda TEMPLES
  beq a1
  lda #<TEMPLEWALL
  sta VEC
  lda #>TEMPLEWALL
  sta VEC+1
  jsr EACHTEMPLE
a1: lda WATERS
  beq a2
  lda #<WATERLOOK
  sta VEC
  lda #>WATERLOOK
  sta VEC+1
  lda #Q_water
  jsr EACH
a2: lda #<VINELOOK
  sta VEC
  lda #>VINELOOK
  sta VEC+1
  lda #Q_vine
  jsr EACH
  lda #<BRANCHLOOK
  sta VEC
  lda #>BRANCHLOOK
  sta VEC+1
  lda #Q_treeBranch
  jsr EACH
  lda BROKEN         \ bits of the branches fly off: 4 rolls each
  asl a
  asl a
  beq a3
  tax
l: jsr ROLL
  dex
  bne l
a3: jsr TOPROWS
  ldx SAVEX
  rts
END-CODE
CODE REPORT
  lda #0
  ldy DARK
  beq a1
  ora #1
a1: ldy IDOLS
  beq a2
  ora #4
a2: ldy ALTAR
  beq a3
  ora #8
a3: ldy DAMSEL
  beq a4
  ora #$10
a4: sta HFLAGS
  rts
END-CODE
: PHASE-END FLARES WALLS SPECKS GUARD SIFT KINDS SHARED REPORT PLACED ;
DECIMAL
