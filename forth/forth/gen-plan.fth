\ gen-plan.fth: what is in a room of levels 5-15: which template (scrRoomGen2, Market, 3, Yeti, 4) and the patches in
\ it. In bank 34, with the templates of all areas; the bank of the area makes the room out of BUF and comes back here
\ for the next one. A rule (AREA plan of compiler/gen-areas-tables.js) is a set of templates, the lowest number and
\ how many there are; 0 is no roll.
HEX
CA CONSTANT YKING    \ the lair has its king: set in bank 35
A7 CONSTANT ASET     \ 0 jungle, 1 market, 2 ice, 3 yeti lair, 4 temple
BC CONSTANT SETNR
BD CONSTANT NR
CODE SPREAD \ TL cells from SRCP to BUF+X, in rows of T2; SRCP moves on. A byte: how many less 1, and a code
  lda T2
  sta PN
l: jsr byte
  tay
  lsr a
  lsr a
  lsr a
  lsr a
  lsr a
  sta T
  tya
  and #$1F
  cmp #$1F
  bne r
  jsr byte
r: sta BUF,x
  inx
  dec PN
  bne same
  pha                \ the next row
  lda T2
  sta PN
  eor #$FF
  sec
  adc #10
  stx TK
  clc
  adc TK
  tax
  pla
same: dec TL
  beq out
  dec T
  bpl r
  bmi l
out: rts
byte: ldy #0
  lda (SRCP),y
  inc SRCP
  bne a1
  inc SRCP+1
a1: rts
END-CODE
CODE WHOLE \ the 80 cells of a room
  lda #80
  sta TL
  lda #10
  sta T2
  ldx #0
  jmp SPREAD
END-CODE
CODE UNPACK \ template NR of SETNR. Carry set if it has two versions: the first is there now
  ldy SETNR
  clc
  lda SETBASE,y
  adc NR
  tay
  lda ROOMS,y
  sta SRCP
  lda ROOMS+ROOMSHIGH,y
  cmp #$C0
  php
  bcs one
  adc #$20
one: sta SRCP+1
  jsr WHOLE
  plp
  bcs single
  sec
  rts
single: clc
  rts
END-CODE
CODE PATCHES \ 5, 6, 8 and one more mark become smaller templates, maybe over cells yet to be looked at
  ldx #0
l: lda BUF,x
  cmp #MARKCODE
  bcc next
  stx CELLNR
  and #3
  sta TK
  lda ASET
  asl a
  asl a
  ora TK
  tay
  sty TK
  cmp #8
  bcs often
  and #3             \ 5 has rare ones in the jungle, they come after the others
  bne often
  ldy #O_rare5
  jsr CHANCE
  bcs often
  lda #RARE5N
  jsr ROLLN
  clc
  adc #MARK5N
  bne have
often: ldy TK
  lda PATCH_COUNT,y
  jsr ROLLN
have: ldy TK
  clc
  adc PATCH_FIRST,y
  tax
  lda ROOMS+PATCH_LOW,x
  sta SRCP
  lda ROOMS+PATCH_HIGH,x
  sta SRCP+1
  lda PATCH_WIDE,y
  sta T2
  lda PATCH_CELLS,y
  sta TL
  ldx CELLNR
  jsr SPREAD
  ldx CELLNR
next: inx
  cpx #80
  bcc l
  rts
END-CODE
CODE RULE \ A = rule: SETNR and NR, and NR in A
  sta T
  asl a
  adc T
  tay
  lda RULES,y
  sta SETNR
  lda RULES+1,y
  sta NR
  lda RULES+2,y
  beq out
  jsr ROLLN
  clc
  adc NR
  sta NR
out: lda NR
  rts
END-CODE
CODE TAKESHOP \ A = k: the first kind from k on that the market has not yet; the last one free is a general store, J4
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
out: rts
bits: .byte 0 1 2 4 8 16
END-CODE
CODE CHOOSE
  lda AREANR
  asl a
  ora MKT
  sta ASET
  lda #$FF
  sta ABOVE
  ldy RMY
  beq a1
  lda RMX            \ of the room above
  jsr four
  lda PATH-4,y
  sta ABOVE
a1: lda #Q_exit
  sta DOORK
  lda RMY
  bne noentry
  lda RMX
  cmp STARTX
  bne noentry
  lda #Q_entrance
  sta DOORK
  ldy PTYPE
  cpy #2
  beq a2
  clc
a2: lda ASET         \ two rules for each: 2 the way goes down from here, or not
  rol a
  eor #1
  adc #R_start
  jmp RULE
noentry: lda RMY
  cmp #3
  bne inner
  lda RMX
  cmp ENDX
  bne inner
  lda LAKE
  beq a3
  lda #R_lakeend
  jmp RULE
a3: ldy ABOVE        \ two for each: 2 the way comes from above, or not
  cpy #2
  beq a4
  clc
a4: lda ASET
  rol a
  eor #1
  adc #R_end
  jmp RULE
inner: ldx PTYPE
  ldy ASET
  beq jungle
  dey
  beq market
  dey
  beq ice
  dey
  bne temple
  jmp yeti
temple: cpx #4
  beq tl
  cpx #5
  beq tr
  cpx #2
  bcs plain
  txa
  bne tmain
  ldy #O_NOSIDE
  jsr CHANCE
  bcc tmain
  lda HFLAGS3        \ in the City of Gold neither altar nor idol
  and #2
  bne city
  lda ALTAR
  bne t1
  ldy #O_T75
  jsr CHANCE
  bcs t1
  inc ALTAR
  lda #R_taltar
  bne r2
t1: lda #R_tsideless
  ldy IDOL
  bne r2
  lda #R_tside
  jsr RULE
  cmp #12
  bne t2
  inc IDOL
t2: rts
city: lda #R_tcityside
  jsr RULE
  cmp #12
  bne t2
  lda #15
  sta NR
  rts
tmain: lda HFLAGS3
  and #2
  beq t3
  lda #R_tcitymain
  bne r2
t3: lda #R_tmain
  bne r2
tl: lda #R_tshopL    \ two rules: no damsel for sale if the level has one
  bne t4
tr: lda #R_tshopR
t4: ldy DAMSEL
  bne r2
  clc
  adc #1
r2: jmp RULE
jungle: txa
  bne plain
  ldy #O_J79
  jsr CHANCE
  bcs plain
  lda ALTAR
  bne a5
  ldy #O_J81
  jsr CHANCE
  bcs a5
  inc ALTAR
  lda #R_jaltar
  jmp RULE
a5: lda #R_jsideless
  ldy IDOL
  bne r
  lda #R_jside
a6: jsr RULE
  cmp #9
  bne out
  inc IDOL
out: rts
r: jmp RULE
market: cpx #4
  bne m5
  ldx RMX
  cpx #3
  beq ankh
  lda #R_mshop
  jsr RULE
  jsr TAKESHOP
  lda #0
  sta NR
  rts
ankh: lda #9
  sta SHOPT
  lda #R_mankh
  jmp RULE
m5: cpx #5
  bne plain
  inx
  stx SHOPT
  bne plain
ice: txa
  bne a8
  ldy #O_G68
  jsr CHANCE
  bcs a8
  lda ALTAR
  bne a7
  ldy #O_G70
  jsr CHANCE
  bcs a7
  inc ALTAR
  lda #R_ialtar
  jmp RULE
a7: lda #R_isideless
  ldy IDOL
  bne r
  lda #R_iside
  bne a6
a8: ldx PTYPE
  cpx #3
  bcs plain
  ldy #O_G104
  jsr CHANCE
  bcs plain
  lda #R_imain
  jmp RULE
plain: lda ASET      \ by the sort of room: 80 one more if the way does not come from above
  asl a
  asl a
  adc ASET
  asl a
  adc PTYPE
  tay
  lda TYPERULES,y
  bpl r
  and #$7F
  ldy ABOVE
  cpy #2
  beq a9
  clc
  adc #1
a9: jmp RULE
yeti: txa
  bne y1
  ldy #O_Y80
  jsr CHANCE
  bcs y1
  lda #R_yside
  ldy RMY
  cpy #3
  beq y0
  ldy IDOL
  beq a9
y0: lda #R_ysideless
  bne a9
y1: ldx PTYPE
  cpx #2
  bcs plain
  lda #R_ycalm
  ldy YKING
  bne a9
  lda #R_ymain
  jsr RULE
  lda RMY            \ I5
  beq y9
  cmp #3
  beq king
  cmp #1
  beq y2
  ldy #O_Y107
  jsr CHANCE
  bcc king
y2: ldy #O_Y108
  jsr CHANCE
  bcs y9
king: lda #10
  sta NR
y9: rts
four: sta T
  tya
  asl a
  asl a
  adc T
  tay
  rts
END-CODE
CODE PHASE-PLAN
  stx SAVEX
  jsr OPENROOM
  jsr CHOOSE
  lda ASET
  cmp #1
  beq noshop
  \ the numbers 1-5 share the plain shop, 6 and 7 have rooms of their own
  lda PTYPE
  and #$FE
  cmp #4
  bne noshop
  lda NR
  sta SHOPT
  sta HSHOP
  cmp #7
  bne a1
  sta DAMSEL
a1: sec
  sbc #5
  bcs a3
  lda #0
a3: sta NR
noshop: jsr UNPACK
  bcc one
  lda ASET           \ two versions: in the jungle the sides of a graveyard have the first
  bne roll
  lda PTYPE
  bne roll
  lda SETNR
  cmp #S_side
  bne roll
  lda CEM
  bne one
  beq second
roll: ldy #O_version
  jsr CHANCE
  bcc one
second: jsr WHOLE
one: jsr PATCHES
  ldx SAVEX
  rts
END-CODE
DECIMAL
