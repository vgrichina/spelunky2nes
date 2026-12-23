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

\ --- inhabitants ---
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
