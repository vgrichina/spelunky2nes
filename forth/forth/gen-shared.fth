\ gen-shared.fth: words that the generators of two or more areas use, after gen-areas.fth and what comes from gen.fth.
\ Which of them a bank holds, tools/cross.js finds out.
HEX
\ --- rooms ---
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
CODE IDOLMARKS ( n -- ) \ blocks near the idol here carry nothing. n = 0, or IDOL_MIDDLE if it stands in the middle of the cell
  lda 0,x
  inx
  inx
  stx SAVEX
  pha
  inc IDOLS
  lda COL
  sta PX
  sec
  lda ROW
  sta PY
  sbc #IDOL_UP
  sta ROW
  lda #IDOL_ROWS
  sta TL
  pla
  tax
l: sec
  lda PX
  sbc IDOLS_LEFT,x
  sta COL
  lda IDOLS_WIDE,x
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
  dec TL
  bne l
  lda PX
  sta COL
  lda PY
  sta ROW
  jsr AIM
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
: BLOCK    ( look number dx dy -- ) AT-CELL SOLID! ;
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
more: sec
  jmp FLAG
last: clc
  jmp FLAG
END-CODE
: SACRIFICE  ( -- ) \ the altar of Kali
  L_sSacAltarLeft Q_sacAltarLeft 0 0 BLOCK  L_sSacAltarRight Q_sacAltarRight 1 0 BLOCK
  -1 -3 AT-CELL COL C@ KALIC C! ROW C@ KALIR C! P_KALI PICTURE
  1 -4 AT-CELL T_kaliHead 1 3 RAND THING! ;
: FURNITURE ( code -- code ) \ what the shops of all areas have
  DUP C_K = IF SHOPT C@ KEEPER THEN
  DUP C_k_ = IF SHOPT C@ SHOPLOOK Q_sign SOLID! THEN
  DUP C_i_ = IF SHOP-ITEM 1 THING! THEN
  DUP C_W = IF HSTATE C@ 30 AND IF HHERO C@ DUP 0 = IF P_WANTED0 ELSE DUP 1 = IF P_WANTED1 ELSE P_WANTED2 THEN THEN PICTURE DROP THEN THEN
  DUP C_Q = IF SHOPT C@ 6 = IF P_DICE PICTURE THEN THEN
  DUP C_q_ = IF PRIZEA PRIZEZ RAND DROP PRIZE? 2 THING! THEN
  DUP C_ice = IF L_sIceBlock Q_shopSolid SOLID! THEN
  DUP C_D = IF T_damsel 1 THING! THEN ;
CODE ANOTHER \ the two phases once more
  dec PHASEN
  dec PHASEN
  rts
END-CODE

\ --- trees and branches, of jungle and temple ---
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
CODE GIANT ( type -- ) \ a creature of 2x2 cells
  ldy #RIGHT
  jsr one
  ldy #BLW+1
  jsr one
  dey
  jsr one
  lda 0,x
  inx
  inx
  ldy #SELF
  jmp BEAST
one: lda (MB),y
  ora #8
  sta (MB),y
  rts
END-CODE

\ --- inhabitants ---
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

\ --- treasure and walls of jungle and temple ---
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
free: ldy #SELF
  lda (MB),y         \ gold bars lie there already
  and #$20
  bne open
  ldy #IN100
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
CODE LUSH? \ A = number: carry clear if oLush
  sec
  sbc #Q_lush
  cmp #LUSHES
  rts
END-CODE
CODE LUSHWALL \ and the tops of trees
  ldy #SELF
  lda (KB),y
  jsr LUSH?
  bcs notlush
  lda #0
  sta T2             \ is one above?
  lda ROW
  beq above
  ldy #ABV
  lda (KB),y
  jsr LUSH?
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
  jsr LUSH?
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
notlush: ldy #SELF
  lda (KB),y
  cmp #Q_tree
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
CODE STONE? \ A = number: carry clear if oTemple
  sec
  sbc #Q_temple
  cmp #STONES
  rts
END-CODE
CODE FAKE? \ A = number: carry clear if a stone door hangs there behind a false wall, oTempleFake
  cmp #Q_stoneDoor
  beq yes
  cmp #Q_stoneDoorLow
  beq yes
  sec
  rts
yes: clc
  rts
END-CODE
CODE EITHER? \ A = number: carry clear if either
  pha
  jsr FAKE?
  pla
  bcc yes
  jmp STONE?
yes: rts
END-CODE
CODE STONELOOK \ PN = 1 for a false wall
  lda #0
  sta T2
  lda ROW
  cmp BOTTOM
  bcs a2
  ldy #BLW
  lda (KB),y
  jsr EITHER?
  bcc a2
  inc T2             \ 1: none below
a2: ldy ROW
  beq above
  ldy #ABV
  lda (KB),y
  ldy PN
  bne fake
  jsr STONE?
  bcc above
  ldy #BLW           \ J5
  lda (KB),y
  jsr FAKE?
  bcc above
  bcs bare
fake: jsr EITHER?
  bcc above
  lda HFLAGS3        \ on false walls plants grow in the City of Gold only
  and #2
  beq noplant
bare: ldy #O_W250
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
  jsr EITHER?
  bcc a3
  lda #2
  ora T2
  sta T2
a3: ldy #LEFT
  lda (KB),y
  jsr EITHER?
  bcc a4
  lda #4
  ora T2
  sta T2
a4: lda HFLAGS3
  and #2
  asl a
  asl a
  ora T2
  tay
  lda TEMPLE_UP,y
  bne set
above: lda T2
  beq out
  lda HFLAGS3
  and #2
  lsr a
  tay
  lda TEMPLE_DOWN,y
set: ldy #SELF
  sta (LB),y
out: rts
END-CODE
CODE TEMPLEWALL
  ldy #SELF
  lda (KB),y
  jsr STONE?
  bcs out
  lda #0
  sta PN
  jmp STONELOOK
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
CODE TWIGS \ bits of the branches fly off: 4 rolls each. X is lost
  lda BROKEN
  asl a
  asl a
  beq out
  tax
l: jsr ROLL
  dex
  bne l
out: rts
END-CODE

\ --- the end ---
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
DECIMAL
