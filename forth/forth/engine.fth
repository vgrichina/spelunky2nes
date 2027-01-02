\ A RAM-backed 16x16 cell renderer. One physical name table winds around the map.
\ The left 8 pixels are masked so scrolling never needs a 33rd column.
HEX
6000 CONSTANT KIND
6910 CONSTANT LOOK
7220 CONSTANT THINGS
74A0 CONSTANT OBJECTS
6906 CONSTANT OFFGRID_COUNT
6907 CONSTANT OFFGRID_BITS
638 CONSTANT SOLIDS_COUNT \ snapshot count set by BLOCKS-REBUILD
90 CONSTANT CAMX
92 CONSTANT CAMY
94 CONSTANT READY
95 CONSTANT PEND
96 CONSTANT FRAMES
97 CONSTANT LATE
98 CONSTANT CTILE
99 CONSTANT RTILE
9A CONSTANT R30
9B CONSTANT COLN
9C CONSTANT ROWN
9D CONSTANT SCRX
9E CONSTANT SCRY
9F CONSTANT DISPX
A1 CONSTANT DISPY
A3 CONSTANT COLS
A4 CONSTANT ROWS
7F27 CONSTANT MOTION_ROWS \ game collision height, including off-screen rows
A5 CONSTANT WCOL
A6 CONSTANT WROW
A7 CONSTANT PTR
A9 CONSTANT ILEFT
AA CONSTANT SLOT
AB CONSTANT TILE
AC CONSTANT EXBYTE
AD CONSTANT DEST
AF CONSTANT XS
B0 CONSTANT PAD
66B CONSTANT PADPRESS
66C CONSTANT PADRELEASE
66D CONSTANT PADREPEAT
66E CONSTANT PADPRESSED
66F CONSTANT PADRELEASED
670 CONSTANT PADREPEATED
671 CONSTANT PADFIRST
672 CONSTANT PADATTEMPT
673 CONSTANT PADSAMPLE
674 CONSTANT PADBIT
675 CONSTANT PADOLD
676 CONSTANT PADINITIAL
677 CONSTANT PADINTERVAL
678 CONSTANT PADTIMERS
B1 CONSTANT TARGETX
B3 CONSTANT TARGETY
B5 CONSTANT IRQPHASE
B6 CONSTANT VHI
B7 CONSTANT VLO
B8 CONSTANT VY
B9 CONSTANT NX
BB CONSTANT NY
BD CONSTANT LOGICX
BF CONSTANT LOGICY
C1 CONSTANT MAXX
C3 CONSTANT MAXY
C5 CONSTANT MAXLX
C7 CONSTANT MAXLY
C9 CONSTANT QHEAD
CA CONSTANT QTAIL
CB CONSTANT QCOUNT
CC CONSTANT QREADY
CD CONSTANT ROWADDR
CF CONSTANT IRQHI
D0 CONSTANT IRQLO
D1 CONSTANT IRQY
D2 CONSTANT IRQX
D3 CONSTANT HOLD
D4 CONSTANT TEMP
D5 CONSTANT COLLEFT
D6 CONSTANT ROWLEFT
D7 CONSTANT CELLX
D8 CONSTANT CELLY
D9 CONSTANT NEWLOOK
DA CONSTANT NEWKIND
DB CONSTANT QN
DC CONSTANT QINDEX
DD CONSTANT QEND
DE CONSTANT QTMP
DF CONSTANT QY
E0 CONSTANT QX
E1 CONSTANT QLOOK
E2 CONSTANT QADDR
E4 CONSTANT QEX
E5 CONSTANT QTILE
643 CONSTANT OAMREADY
200 CONSTANT OAM
1E BUFFER COLNT
1E BUFFER COLEX
20 BUFFER ROWNT
20 BUFFER ROWEX
7E84 CONSTANT QUEUE \ 64 bytes, 32 dirty cells: col (bit 7 KIND changed), row
40 BUFFER DIRTY     \ four cells, each up to four (address, tile, ExRAM) records
VARIABLE PADMODE
VARIABLE STARTED
VARIABLE ATOMIC
VARIABLE CAMSTEP
VARIABLE STAGE_DIRTY
VARIABLE COLN2
VARIABLE ROWN2
1E BUFFER COLNT2
1E BUFFER COLEX2
20 BUFFER ROWNT2
20 BUFFER ROWEX2
VARIABLE DATA_BANK
VARIABLE NMIHOOK
VARIABLE LOADING
VARIABLE LOADMASK
VARIABLE TICKS
VARIABLE SPRITE_WINDOW  \ low: HUD bank (0 legacy, 3/255 windows); high: selected region
VARIABLE WINDOW_DEFERRED \ generic drawer's first rejected slot + 1, zero if none
64A CONSTANT GRID_EPOCH \ word, cache generation for direct terrain edits
6CE CONSTANT MAPPER_BANK  \ shared with the sound bank shadow
6FF CONSTANT LAVA_RESTORE \ base CHR region while the alternate Temple crest is live
7E70 CONSTANT SPRITE_CHR_NEXT \ eight absolute 1 KB bank bytes, staged with OAM
7E78 CONSTANT CHR_REGION       \ region and first HUD bank low byte
7E7A CONSTANT SPRITE_BASE      \ sprite base; high byte is loan marker
7E7C CONSTANT SPRITE_FIXED     \ canonical slot 5, slot 6 follows
7E7D CONSTANT AREA_NUMBER      \ active area (byte)
7E7E CONSTANT AREA_CANDIDATE   \ loader scratch
7E7F CONSTANT REGION      \ reset: 0 NTSC, $80 PAL, 2 Dendy
7F23 CONSTANT SHAKE_COUNT \ steps remaining; four spare bytes in the overlay reservation
7F24 CONSTANT SHAKE_RANDOM
7F25 CONSTANT SHAKE_DELTA \ signed display scroll offset, camera itself is untouched
7F26 CONSTANT SHAKE_PHASE

CODE MOD30 \ A -> A modulo 30
loop: cmp #30
  bcc done
  sbc #30
  bcs loop
done: rts
END-CODE
CODE BACKDROP_TILE \ marker FF -> A tile, EXBYTE palette/bank; X and the paired LOOK in Y stay
  lda $DD80
  cmp #$E4
  bne normal
  jmp $DDA0          \ bank-local per-quadrant tiles
normal: cmp #$E3
  bne raw
  sty QTMP
  lda WCOL
  and #7
  sta TILE
  lda WROW
  and #7
  asl a
  asl a
  asl a
  ora TILE
  tay
  lda $DD40,y
  sta EXBYTE
  lda $DD00,y
  ldy QTMP
  rts
raw: lda $C400,y
  sta EXBYTE
  lda #$FF
  rts
END-CODE
CODE FETCH_TILE \ WCOL,WROW in 8px tiles -> TILE,EXBYTE
  lda WCOL
  lsr a
  cmp COLS
  bcs blank
  sta PTR
  lda WROW
  lsr a
  cmp ROWS
  bcs blank
  sta $5205
  lda COLS
  sta $5206
  lda $5205
  clc
  adc PTR
  sta PTR
  lda $5206
  adc #$69
  sta PTR+1
  lda PTR
  clc
  adc #$10
  sta PTR
  bcc read
  inc PTR+1
read: ldy #0
  lda (PTR),y
  tay
  lda $C400,y
  sta EXBYTE
  lda WROW
  and #1
  bne bottom
  lda WCOL
  and #1
  beq tl
  lda $C100,y
  jmp tile
tl: lda $C000,y
  jmp tile
bottom: lda WCOL
  and #1
  beq bl
  lda $C300,y
  jmp tile
bl: lda $C200,y
tile: cmp #$FF
  bne ready
  jsr BACKDROP_TILE
ready: sta TILE
  rts
blank: lda #0
  sta TILE
  sta EXBYTE
  rts
END-CODE

\ Strip readers walk cell pairs. They multiply once per strip and reuse the
\ LOOK/attribute byte for the two 8px tiles of each cell.
E2 CONSTANT TABLEA
E4 CONSTANT TABLEB
DB CONSTANT LIMITTILE
CODE LOAD_COL \ A = world tile column
  sta WCOL
  and #31
  sta COLN
  lda #0
  sta TABLEA
  sta TABLEB
  lda WCOL
  and #1
  ora #$C0
  sta TABLEA+1
  ora #2
  sta TABLEB+1
  lda RTILE
  sta WROW
  lsr a
  sta $5205
  lda COLS
  sta $5206
  lda WCOL
  lsr a
  cmp COLS
  bcs allblank
  clc
  adc $5205
  sta PTR
  lda $5206
  adc #$69
  sta PTR+1
  lda PTR
  clc
  adc #$10
  sta PTR
  bcc bound
  inc PTR+1
bound: lda ROWS
  asl a
  sta LIMITTILE
  ldx R30
  lda #30
  sta ILEFT
loop: lda WROW
  cmp LIMITTILE
  bcs blank
  ldy #0
  lda (PTR),y
  tay
  lda WROW
  and #1
  bne bottom
  lda (TABLEA),y
  cmp #$FF
  beq behinda
  sta COLNT,x
  lda $C400,y
attra: sta COLEX,x
  inx                 \ top and bottom share LOOK, and R30 has the same parity as RTILE
  inc WROW
  dec ILEFT
  beq done
bottom: lda (TABLEB),y
  cmp #$FF
  beq behindb
  sta COLNT,x
  lda $C400,y
attrb: sta COLEX,x
  inx
  cpx #30
  bcc botnext
  ldx #0
botnext: inc WROW
  lda PTR
  clc
  adc COLS
  sta PTR
  bcc advance
  inc PTR+1
advance: dec ILEFT
  bne loop
  beq done
allblank: lda #30
  sta ILEFT
  ldx R30
blank: lda #0
  sta COLNT,x
  sta COLEX,x
  inx
  cpx #30
  bcc blanknext
  ldx #0
blanknext: dec ILEFT
  bne blank
done: lda PEND
  ora #2
  sta PEND
  rts
behinda: jsr BACKDROP_TILE
  sta COLNT,x
  lda EXBYTE
  jmp attra
behindb: jsr BACKDROP_TILE
  sta COLNT,x
  lda EXBYTE
  jmp attrb
END-CODE
CODE LOAD_ROW \ A = world tile row
  sta WROW
  jsr MOD30
  sta ROWN
  lda CTILE
  clc
  adc #1
  sta WCOL
  and #31
  tax
  lda #32
  sta ILEFT
  lda #0
  sta TABLEA
  sta TABLEB
  lda WROW
  and #1
  asl a
  ora #$C0
  sta TABLEA+1
  ora #1
  sta TABLEB+1
  lda WROW
  lsr a
  cmp ROWS
  bcs blank
  sta $5205
  lda COLS
  sta $5206
  lda WCOL
  lsr a
  clc
  adc $5205
  sta PTR
  lda $5206
  adc #$69
  sta PTR+1
  lda PTR
  clc
  adc #$10
  sta PTR
  bcc bound
  inc PTR+1
bound: lda COLS
  asl a
  sta LIMITTILE
loop: lda WCOL
  cmp LIMITTILE
  bcs blank
  ldy #0
  lda (PTR),y
  tay
  lda WCOL
  and #1
  bne right
  lda (TABLEA),y
  cmp #$FF
  beq behinda
  sta ROWNT,x
  lda $C400,y
attra: sta ROWEX,x
  inx                 \ left and right share LOOK, and X is WCOL modulo 32
  inc WCOL
  dec ILEFT
  beq done
right: lda (TABLEB),y
  cmp #$FF
  beq behindb
  sta ROWNT,x
  lda $C400,y
attrb: sta ROWEX,x
  inx
  cpx #32
  bcc rightnext
  ldx #0
rightnext: inc WCOL
  inc PTR
  bne advance
  inc PTR+1
advance: dec ILEFT
  bne loop
  beq done
blank: lda #0
  sta ROWNT,x
  sta ROWEX,x
  inx
  cpx #32
  bcc blanknext
  ldx #0
blanknext: dec ILEFT
  bne blank
done: lda PEND
  ora #4
  sta PEND
  rts
behinda: jsr BACKDROP_TILE
  sta ROWNT,x
  lda EXBYTE
  jmp attra
behindb: jsr BACKDROP_TILE
  sta ROWNT,x
  lda EXBYTE
  jmp attrb
END-CODE

CODE LOAD_COL2 \ A = world tile column
  sta WCOL
  and #31
  sta COLN2
  lda #0
  sta TABLEA
  sta TABLEB
  lda WCOL
  and #1
  ora #$C0
  sta TABLEA+1
  ora #2
  sta TABLEB+1
  lda RTILE
  sta WROW
  lsr a
  sta $5205
  lda COLS
  sta $5206
  lda WCOL
  lsr a
  cmp COLS
  bcs allblank
  clc
  adc $5205
  sta PTR
  lda $5206
  adc #$69
  sta PTR+1
  lda PTR
  clc
  adc #$10
  sta PTR
  bcc bound
  inc PTR+1
bound: lda ROWS
  asl a
  sta LIMITTILE
  ldx R30
  lda #30
  sta ILEFT
loop: lda WROW
  cmp LIMITTILE
  bcs blank
  ldy #0
  lda (PTR),y
  tay
  lda WROW
  and #1
  bne bottom
  lda (TABLEA),y
  cmp #$FF
  beq behinda
  sta COLNT2,x
  lda $C400,y
attra: sta COLEX2,x
  inx                 \ top and bottom share LOOK, and R30 has the same parity as RTILE
  inc WROW
  dec ILEFT
  beq done
bottom: lda (TABLEB),y
  cmp #$FF
  beq behindb
  sta COLNT2,x
  lda $C400,y
attrb: sta COLEX2,x
  inx
  cpx #30
  bcc botnext
  ldx #0
botnext: inc WROW
  lda PTR
  clc
  adc COLS
  sta PTR
  bcc advance
  inc PTR+1
advance: dec ILEFT
  bne loop
  beq done
allblank: lda #30
  sta ILEFT
  ldx R30
blank: lda #0
  sta COLNT2,x
  sta COLEX2,x
  inx
  cpx #30
  bcc blanknext
  ldx #0
blanknext: dec ILEFT
  bne blank
done: lda PEND
  ora #8
  sta PEND
  rts
behinda: jsr BACKDROP_TILE
  sta COLNT2,x
  lda EXBYTE
  jmp attra
behindb: jsr BACKDROP_TILE
  sta COLNT2,x
  lda EXBYTE
  jmp attrb
END-CODE
CODE LOAD_ROW2 \ A = world tile row
  sta WROW
  jsr MOD30
  sta ROWN2
  lda CTILE
  clc
  adc #1
  sta WCOL
  and #31
  tax
  lda #32
  sta ILEFT
  lda #0
  sta TABLEA
  sta TABLEB
  lda WROW
  and #1
  asl a
  ora #$C0
  sta TABLEA+1
  ora #1
  sta TABLEB+1
  lda WROW
  lsr a
  cmp ROWS
  bcs blank
  sta $5205
  lda COLS
  sta $5206
  lda WCOL
  lsr a
  clc
  adc $5205
  sta PTR
  lda $5206
  adc #$69
  sta PTR+1
  lda PTR
  clc
  adc #$10
  sta PTR
  bcc bound
  inc PTR+1
bound: lda COLS
  asl a
  sta LIMITTILE
loop: lda WCOL
  cmp LIMITTILE
  bcs blank
  ldy #0
  lda (PTR),y
  tay
  lda WCOL
  and #1
  bne right
  lda (TABLEA),y
  cmp #$FF
  beq behinda
  sta ROWNT2,x
  lda $C400,y
attra: sta ROWEX2,x
  inx                 \ left and right share LOOK, and X is WCOL modulo 32
  inc WCOL
  dec ILEFT
  beq done
right: lda (TABLEB),y
  cmp #$FF
  beq behindb
  sta ROWNT2,x
  lda $C400,y
attrb: sta ROWEX2,x
  inx
  cpx #32
  bcc rightnext
  ldx #0
rightnext: inc WCOL
  inc PTR
  bne advance
  inc PTR+1
advance: dec ILEFT
  bne loop
  beq done
blank: lda #0
  sta ROWNT2,x
  sta ROWEX2,x
  inx
  cpx #32
  bcc blanknext
  ldx #0
blanknext: dec ILEFT
  bne blank
done: lda PEND
  ora #16
  sta PEND
  rts
behinda: jsr BACKDROP_TILE
  sta ROWNT2,x
  lda EXBYTE
  jmp attra
behindb: jsr BACKDROP_TILE
  sta ROWNT2,x
  lda EXBYTE
  jmp attrb
END-CODE

CODE PUT_COL_NT
  lda STARTED
  ora #4
  sta $2000
  lda #$20
  sta $2006
  lda COLN
  sta $2006
  .rep 30
  lda COLNT+I
  sta $2007
  .end
  lda STARTED
  sta $2000
  rts
END-CODE
CODE PUT_COL_EX
  ldx COLN
  .rep 30
  lda COLEX+I
  sta $5C00+I*32,x
  .end
  rts
END-CODE
CODE PUT_COL2_NT
  lda STARTED
  ora #4
  sta $2000
  lda #$20
  sta $2006
  lda COLN2
  sta $2006
  .rep 30
  lda COLNT2+I
  sta $2007
  .end
  lda STARTED
  sta $2000
  rts
END-CODE
CODE PUT_COL2_EX
  ldx COLN2
  .rep 30
  lda COLEX2+I
  sta $5C00+I*32,x
  .end
  rts
END-CODE
CODE PUT_COL
  jsr PUT_COL_NT
  jmp PUT_COL_EX
END-CODE
CODE PUT_ROW
  lda ROWN
  lsr a
  lsr a
  lsr a
  pha
  ora #$20
  sta $2006
  pla
  ora #$5C
  sta ROWADDR+1
  lda ROWN
  asl a
  asl a
  asl a
  asl a
  asl a
  sta $2006
  sta ROWADDR
  .rep 32
  lda ROWNT+I
  sta $2007
  .end
  ldy #31
loop:
  .rep 4
  lda ROWEX,y
  sta (ROWADDR),y
  dey
  .end
  bpl loop
  rts
END-CODE
CODE PUT_ROW2
  lda ROWN2
  lsr a
  lsr a
  lsr a
  pha
  ora #$20
  sta $2006
  pla
  ora #$5C
  sta ROWADDR+1
  lda ROWN2
  asl a
  asl a
  asl a
  asl a
  asl a
  sta $2006
  sta ROWADDR
  .rep 32
  lda ROWNT2+I
  sta $2007
  .end
  ldy #31
loop:
  .rep 4
  lda ROWEX2,y
  sta (ROWADDR),y
  dey
  .end
  bpl loop
  rts
END-CODE
CODE SCROLL_REGS
  lda CAMX
  sta SCRX
  lda CAMY
  and #7
  sta VY
  lda R30
  asl a
  asl a
  asl a
  ora VY
  clc
  adc SHAKE_DELTA
  cmp #240
  bcc wrapped
  sbc #240
wrapped:
  sta SCRY
  \ PPU v = fine Y : nametable : coarse Y : coarse X
  and #7
  sta VY
  asl a
  asl a
  asl a
  asl a
  sta VHI
  lda SCRY
  .rep 3
  lsr a
  .end
  lsr a
  lsr a
  lsr a
  ora VHI
  sta VHI
  lda SCRY
  asl a
  asl a
  and #$E0
  sta VLO
  lda CTILE
  and #31
  ora VLO
  sta VLO
  rts
END-CODE

CODE STREAM \ at most one tile in each direction per frame
  stx XS
  lda CTILE
  pha
  lda RTILE
  pha
  lda CAMX+1
  sta TEMP
  lda CAMX
  lsr TEMP
  ror a
  lsr TEMP
  ror a
  lsr TEMP
  ror a
  sta CTILE
  lda CAMY+1
  sta TEMP
  lda CAMY
  lsr TEMP
  ror a
  lsr TEMP
  ror a
  lsr TEMP
  ror a
  sta RTILE
  jsr MOD30
  sta R30
  pla
  cmp RTILE
  beq norow
  bcc down
  sec
  sbc RTILE
  cmp #2
  bne top
  lda RTILE
  clc
  adc #1
  jsr LOAD_ROW2
top: lda RTILE
  jsr LOAD_ROW
  jmp norow
down: sta ROWLEFT
  lda RTILE
  sec
  sbc ROWLEFT
  cmp #2
  bne bottomrow
  lda RTILE
  clc
  adc #25
  ldy ATOMIC
  bne stagefirst
  adc #3
stagefirst: jsr LOAD_ROW2
bottomrow: lda RTILE
  clc
  adc #26
  ldy ATOMIC
  bne stagelast
  adc #3
stagelast: jsr LOAD_ROW
norow: pla
  cmp CTILE
  beq nocol
  bcc right
  sec
  sbc CTILE
  cmp #2
  bne left
  lda CTILE
  clc
  adc #2
  jsr LOAD_COL2
left: lda CTILE
  clc
  adc #1
  jsr LOAD_COL
  jmp nocol
right: sta COLLEFT
  lda CTILE
  sec
  sbc COLLEFT
  cmp #2
  bne rightmost
  lda CTILE
  clc
  adc #31
  jsr LOAD_COL2
rightmost: lda CTILE
  clc
  adc #32
  jsr LOAD_COL
nocol: jsr SCROLL_REGS
  ldx XS
  rts
END-CODE


CODE CELL_PTR \ A = column, Y = row. Carry set, PTR to KIND on success.
  cmp COLS
  bcs bad
  cpy ROWS
  bcs bad
  sta PTR
  sty $5205
  lda COLS
  sta $5206
  lda $5205           \ carry is clear: the row is less than ROWS
  adc PTR
  sta PTR
  lda $5206
  adc #>KIND
  sta PTR+1
  sec
  rts
bad: clc
  rts
END-CODE
CODE LOOK_PTR \ advance a KIND-plane address to its corresponding LOOK byte. In level 16 those from 7000 on (rows 42-48) lie at 737C
  lda PTR
  clc
  adc #$10
  sta PTR
  lda PTR+1
  adc #9
  cmp #$70
  bcs tall
plain: sta PTR+1
  rts
tall: cmp #$80         \ tall-map.fth's addresses at A000: planes one behind the other
  bcs plain
  adc #3
  sta PTR+1
  lda PTR
  adc #$7C
  sta PTR
  bcc done
  inc PTR+1
done: rts
END-CODE
CODE QUEUE_RECORD \ A column with optional KIND flag, CELLY
  ldy QTAIL
  sta QUEUE,y
  iny
  lda CELLY
  sta QUEUE,y
  iny
  tya
  and #63
  sta QTAIL
  inc QCOUNT
  rts
END-CODE
CODE QUEUE_CELL \ LOOK-only overlay edit
  lda CELLX
  jmp QUEUE_RECORD
END-CODE

CODE GRID_DIRTY \ Call after a direct KIND edit or replacement.
  inc GRID_EPOCH
  bne done
  inc GRID_EPOCH+1
done: rts
END-CODE
: GRID-DIRTY GRID_DIRTY ;
CODE CHANGE-CELL ( kind look col row -- ok )
  lda 1,x
  ora 3,x
  ora 5,x
  ora 7,x
  bne full
  lda QCOUNT
  cmp #32
  bcs full
  lda 2,x
  sta CELLX
  ldy 0,x
  sty CELLY
  jsr CELL_PTR
  bcc full
  ldy #0
  lda 6,x
  cmp (PTR),y
  beq same_kind
  sta (PTR),y
  inc GRID_EPOCH
  bne changed
  inc GRID_EPOCH+1
changed: jsr LOOK_PTR
  lda 4,x
  sta (PTR),y
  lda CELLX
  ora #$80
  jsr QUEUE_RECORD
accepted: ldy #$FF
result: txa
  clc
  adc #6
  tax
  sty 0,x
  sty 1,x
  rts
full: ldy #0
  beq result
same_kind: jsr LOOK_PTR
  lda 4,x
  sta (PTR),y
  lda CELLX
  jsr QUEUE_RECORD
  jmp accepted
END-CODE
HEX
05E9 CONSTANT REST_RASTER
68C0 CONSTANT REST_TILE_COL
68C1 CONSTANT REST_TILE_ROW
68C2 CONSTANT REST_TILE_IDS
68C6 CONSTANT REST_TILE_ATTR
68C7 CONSTANT REST_TILE_READY
68C8 CONSTANT REST_TILE_SLOT
68C9 CONSTANT REST_TILE_CANDIDATE
68CA CONSTANT REST_LIST_INDEX
68CB CONSTANT REST_CACHE_WARM
68CC CONSTANT REST_LOOK_PTR
68CE CONSTANT REST_TILE_TYPE
68D0 CONSTANT REST_UNDER
68E8 CONSTANT KING_ITEMS
68F0 CONSTANT KING_GROUPS
68F8 CONSTANT KING_GROUPS_USED
68F9 CONSTANT KING_WAIST
68FA CONSTANT KING_MASK
68FB CONSTANT KING_TEMP
CODE PREPARE_DIRTY
  stx XS
  lda #0
  sta QREADY
  lda QCOUNT
  beq done
  lda #4
  sta ROWLEFT
  lda STAGE_DIRTY
  bne twocells
  lda PEND
  and #$0A
  beq cell
twocells: lda #2
  sta ROWLEFT
cell: ldy QHEAD
  lda QUEUE,y
  asl a
  sta QX
  iny
  lda QUEUE,y
  asl a
  sta QY
  iny
  tya
  and #63
  sta QHEAD
  dec QCOUNT
  lda #0
  sta QINDEX
loop: lda QINDEX
  and #1
  clc
  adc QX
  sta WCOL
  sec
  sbc CTILE
  beq skip
  cmp #33
  bcs skip
  lda QINDEX
  lsr a
  clc
  adc QY
  sta WROW
  sec
  sbc RTILE
  cmp #30
  bcs skip
  jsr FETCH_TILE
  ldx QREADY
  lda WROW
  jsr MOD30
  pha
  lsr a
  lsr a
  lsr a
  sta DIRTY,x
  pla
  asl a
  asl a
  asl a
  asl a
  asl a
  sta TEMP
  lda WCOL
  and #31
  ora TEMP
  sta DIRTY+1,x
  lda TILE
  sta DIRTY+2,x
  lda EXBYTE
  sta DIRTY+3,x
  inx
  inx
  inx
  inx
  stx QREADY
skip: inc QINDEX
  lda QINDEX
  cmp #4
  bne loop
  dec ROWLEFT
  beq done
  lda QCOUNT
  bne cell
done: ldx XS
  rts
END-CODE

CODE PREPARE_STAGE_DIRTY
  lda QCOUNT
  bne changes
  lda #0
  sta QREADY
  rts
changes: lda #1
  sta STAGE_DIRTY
  jsr PREPARE_DIRTY
  lda #0
  sta STAGE_DIRTY
  rts
END-CODE
CODE PUT_DIRTY
  ldx #0
loop: cpx QREADY
  beq done
  lda DIRTY,x
  ora #$20
  sta $2006
  ora #$5C
  and #$5F
  sta ROWADDR+1
  lda DIRTY+1,x
  sta $2006
  sta ROWADDR
  lda DIRTY+2,x
  sta $2007
  lda DIRTY+3,x
  ldy #0
  sta (ROWADDR),y
  inx
  inx
  inx
  inx
  bne loop
done: rts
END-CODE

CODE SELECT_DATA \ preserve the bank shadow before the actual mapper write
  lda DATA_BANK
  bne chosen
  lda #$82
  sta DATA_BANK
chosen: sta MAPPER_BANK
  sta $5116
  rts
END-CODE
CODE LEVEL-BANK ( bank -- )
  lda 0,x
  ora #$80
  sta DATA_BANK
  jsr SELECT_DATA
  inx
  inx
  rts
END-CODE
CODE RAM_ALIAS
  sta MAPPER_BANK
  sta $5116
  rts
END-CODE

\ Read one area-descriptor byte through C000, returning to the caller's
\ bank before returning to code there. A=selector, Y=descriptor offset.
\ This fixed helper is linked only when a regional loader needs it.
CODE AREA_BYTE
  sta PTR
  lda MAPPER_BANK
  pha
  lda PTR
  jsr RAM_ALIAS
  lda $C52A,y
  sta PTR
  pla
  jsr RAM_ALIAS
  lda PTR
  rts
END-CODE

\ Access another RAM bank through C000, leaving the normal 6000 bank
\ (including the interrupt-visible OAM staging and application state) alone.
\ The bank shadow is changed before the mapper, just as for ROM data.
CODE RAM_ADDRESS \ stack: address, bank. A=bank, PTR=C000+offset, C valid.
  lda 1,x
  bne invalid
  lda 0,x
  cmp #4
  bcs invalid
  lda 3,x
  and #$E0
  beq range
  cmp #$60
  bne invalid
range: lda 2,x
  sta PTR
  lda 3,x
  and #$1F
  ora #$C0
  sta PTR+1
  lda 0,x
  sec
  rts
invalid: clc
  rts
END-CODE
CODE PRG-RAM-C@ ( addr bank -- byte )
  jsr RAM_ADDRESS
  bcc invalid
  tay
  lda MAPPER_BANK
  pha
  tya
  jsr RAM_ALIAS
  ldy #0
  lda (PTR),y
  sta 2,x
  pla
  jsr RAM_ALIAS
  lda #0
  beq high
invalid: lda #0
  sta 2,x
high: sta 3,x
  inx
  inx
  rts
END-CODE
CODE PRG-RAM-C! ( byte addr bank -- )
  jsr RAM_ADDRESS
  bcc done
  tay
  lda MAPPER_BANK
  pha
  tya
  jsr RAM_ALIAS
  ldy #0
  lda 4,x
  sta (PTR),y
  pla
  jsr RAM_ALIAS
done: inx
  inx
  inx
  inx
  inx
  inx
  rts
END-CODE
CODE RAM_CELL_ADDRESS \ same as RAM_ADDRESS, but reject a cell crossing 1FFF
  jsr RAM_ADDRESS
  bcc done
  tay
  lda PTR+1
  cmp #$DF
  bne valid
  lda PTR
  cmp #$FF
  beq invalid
valid: tya
  sec
done: rts
invalid: clc
  rts
END-CODE
CODE PRG-RAM@ ( addr bank -- cell )
  jsr RAM_CELL_ADDRESS
  bcc invalid
  tay
  lda MAPPER_BANK
  pha
  tya
  jsr RAM_ALIAS
  ldy #0
  lda (PTR),y
  sta 2,x
  iny
  lda (PTR),y
  sta 3,x
  pla
  jsr RAM_ALIAS
  jmp done
invalid: lda #0
  sta 2,x
  sta 3,x
done: inx
  inx
  rts
END-CODE
CODE PRG-RAM! ( cell addr bank -- )
  jsr RAM_CELL_ADDRESS
  bcc done
  tay
  lda MAPPER_BANK
  pha
  tya
  jsr RAM_ALIAS
  ldy #0
  lda 4,x
  sta (PTR),y
  iny
  lda 5,x
  sta (PTR),y
  pla
  jsr RAM_ALIAS
done: inx
  inx
  inx
  inx
  inx
  inx
  rts
END-CODE

CODE NMI-HOOK! ( xt -- ) \ CODE xt, or zero to disable. Install atomically.
  lda #0
  sta NMIHOOK+1
  lda 0,x
  ora 1,x
  beq done
  lda 0,x
  clc
  adc #2
  sta NMIHOOK
  lda 1,x
  adc #0
  sta NMIHOOK+1
done: inx
  inx
  rts
END-CODE
CODE NMI_CALL
  jmp (NMIHOOK)
END-CODE
CODE NMI-ON
  lda #$A0
  sta STARTED
  sta $2000
  rts
END-CODE
CODE WAIT-TICK
  lda TICKS
loop: cmp TICKS
  beq loop
  rts
END-CODE
7CBF CONSTANT XOC_INK \ bit 0 queued, bit 7 blue is in the PPU
CODE SPRITE_CHR_SEND \ NMI only; caller has tested SPRITE_WINDOW and OAMREADY
  .rep 8
  lda SPRITE_CHR_NEXT+I
  sta $5120+I
  .end
  rts
END-CODE
CODE SPRITE-WINDOW-ON \ legacy default windows; rendering off after SETUP
  lda #3
  sta $5101
  sta SPRITE_WINDOW
  lda #0
  sta WINDOW_DEFERRED
  sta SPRITE_BASE+1
  sta CHR_REGION
  sta CHR_REGION+1
  ldy #$20
  .rep 5
  sty SPRITE_CHR_NEXT+I
  sty $5120+I
  iny
  .end
  sty SPRITE_FIXED
  sty SPRITE_CHR_NEXT+5
  sty $5125
  iny
  sty SPRITE_CHR_NEXT+6
  sty $5126
  iny
  sty SPRITE_CHR_NEXT+7
  sty $5127
  ldy #0
  .rep 3
  sty $5128+I
  iny
  .end
  sty $512B
  rts
END-CODE
CODE SPRITE-WINDOW-OFF \ rendering off, caller selects its still-picture banks
  lda #0
  sta SPRITE_WINDOW
  sta SPRITE_WINDOW+1
  sta $512B
  lda #1
  sta $5101
  rts
END-CODE

CODE NMI
  pha
  txa
  pha
  tya
  pha
  lda LAVA_RESTORE
  beq normal_chr
  sta $5130        \ before either normal or loading sprite/HUD writes
  lsr LAVA_RESTORE  \ the saved Temple region is 1
normal_chr: lda LOADING
  bne loading
  bit $2002
  lda #0
  sta $5204
  sta $5105
  lda #2
  sta $5104
  lda READY
  beq late
  asl a                \ C = bit 7, N = bit 6
  bmi stage
  lda ATOMIC
  beq commit
  bcc late
commit: lda OAMREADY
  beq nodma
  lda SPRITE_WINDOW
  beq legacy_dma
  jsr SPRITE_CHR_SEND
legacy_dma:
  lda #0
  sta $2003
  lda #2
  sta $4014
  lda #0
  sta OAMREADY
nodma: lda READY
  and #2
  beq nocol
  lda ATOMIC
  beq regularcol
  jsr PUT_COL_NT
  jmp nocol
regularcol: jsr PUT_COL
nocol: lda ATOMIC
  beq regularrow
  lda READY
  and #8
  beq norow
  jsr PUT_COL2_NT
  jmp norow
regularrow: lda READY
  and #4
  beq norow
  jsr PUT_ROW
norow: jsr PUT_DIRTY
  lda CAMX
  sta DISPX
  lda CAMX+1
  sta DISPX+1
  lda CAMY
  sta DISPY
  lda CAMY+1
  sta DISPY+1
  lda VHI
  sta IRQHI
  lda VLO
  sta IRQLO
  lda SCRY
  sta IRQY
  lda SCRX
  sta IRQX
  lda #0
  sta READY
  beq hud
stage: jsr PUT_DIRTY
  lda READY
  and #4
  beq staged2
  jsr PUT_ROW
staged2: lda READY
  and #16
  beq staged
  jsr PUT_ROW2
staged: lda #0
  sta READY
  beq hud
late: inc LATE
hud: lda #0
  sta $5104
  sta $2006
  sta $2006
  sta $2005
  sta $2005
  sta IRQPHASE
  lda #$55
  sta $5105
  lda SPRITE_WINDOW
  sta $512B
  lda #$A0
  sta $2000
  lda #$08       \ HUD uses background only, including the very first visible line
  sta $2001
  lda #23
  sta $5203
  lda #$80
  sta $5204
  inc FRAMES
  lda AREA_NUMBER
  cmp #3
  bne tick
  lda FRAMES
  and #4
  beq tick
  lsr a
  lsr a
  sta LAVA_RESTORE \ remember region 1 until the next vblank
  ora #2           \ region 3 for extended-attribute tiles only
  sta $5130
  jmp tick
loading: lda #0
  sta $5204
  lda LOADMASK
  sta $2001
tick: inc TICKS
  bne callhook
  inc TICKS+1
callhook: lda NMIHOOK+1
  beq out
  jsr NMI_CALL
out: pla
  tay
  pla
  tax
  pla
  rti
END-CODE
CODE IRQ
  pha
  txa
  pha
  lda $5204
  lda IRQPHASE
  bne bottom
  lda #$18       \ enable sprite output on line 23, before the timed scroll writes
  sta $2001
  lda IRQHI
  and #$0F
  sta $2006
  lda IRQY
  sta $2005
  ldx #3
  bit REGION
  bmi pal_top
  nop             \ the NTSC/Dendy wait remains 24 cycles
wait: dex
  bne wait
  lda IRQX
  sta $2005
  lda IRQLO
  sta $2006
  lda #0
  sta $5105
  lda #1
  sta $5104
  sta IRQPHASE
  lda #230
  sta $5203
  jmp done
pal_top: ldx #1   \ PAL split is six CPU cycles earlier
  jmp wait
pal_bottom: ldx #8 \ PAL bottom mask is thirteen CPU cycles earlier
  jmp waitb
bottom: ldx #11
  bit REGION
  bmi pal_bottom
  nop
  nop             \ the NTSC/Dendy wait remains 66 cycles
waitb: dex
  bne waitb
  lda #$14
  sta $2001
  lda #0
  sta $5204
  lda ATOMIC
  beq done
  lda READY
  beq done
  bmi done
  and #$40
  bne done
  lda READY
  and #2
  beq bottom2
  jsr PUT_COL_EX
bottom2: lda READY
  and #8
  beq bottomdone
  jsr PUT_COL2_EX
bottomdone: lda READY
  ora #$80
  sta READY
done: pla
  tax
  pla
  rti
END-CODE
CODE SEND
  lda PEND
  ora #1
  sta READY
  lda #0
  sta PEND
  rts
END-CODE
CODE WAIT-NMI
  lda FRAMES
loop: cmp FRAMES
  beq loop
  rts
END-CODE

CODE READ_PAD \ strobe and eight fixed serial reads
  lda #1
  sta $4016
  lsr a
  sta $4016
  sta TEMP
  .rep 8
  lda $4016
  lsr a
  rol TEMP
  .end
  lda TEMP
  rts
END-CODE
CODE PADS_INIT
  lda #0
  sta PAD
  ldy #20
clear: sta PADPRESS,y
  dey
  bpl clear
  lda #15
  sta PADINITIAL
  lda #4
  sta PADINTERVAL
  rts
END-CODE
CODE PADS-CONSUME \ after game logic has used the accumulated edges
  .fast CONSUME-PADS engine-publish.fth rts
END-CODE
CODE PADS
  stx XS
  lda #0
  sta PADPRESS
  sta PADRELEASE
  sta PADREPEAT
  lda #4
  sta PADATTEMPT
  jsr READ_PAD
  sta PADFIRST
again: jsr READ_PAD
  cmp PADFIRST
  beq stable
  sta PADFIRST
  dec PADATTEMPT
  bne again
  \ No two consecutive samples agreed; retain previous state and timers.
  ldx XS
  rts
stable: lda PAD
  sta PADOLD
  eor PADFIRST
  and PADFIRST
  sta PADPRESS
  sta PADREPEAT
  lda PADOLD
  eor PADFIRST
  and PADOLD
  sta PADRELEASE
  lda PADFIRST
  sta PAD
  ora PADRELEASE
  sta HOLD
  ldx #7
button: lsr HOLD
  bcc next
  lda PADPRESS
  and masks,x
  bne new
  lda PADRELEASE
  and masks,x
  bne released
  dec PADTIMERS,x
  bne next
  lda PADREPEAT
  ora masks,x
  sta PADREPEAT
  lda PADINTERVAL
  bne timer
new: lda PADINITIAL
  bne timer
released: lda #0
timer: sta PADTIMERS,x
next: dex
  bpl button
  lda PADPRESS
  ora PADPRESSED
  sta PADPRESSED
  lda PADRELEASE
  ora PADRELEASED
  sta PADRELEASED
  lda PADREPEAT
  ora PADREPEATED
  sta PADREPEATED
  ldx XS
  rts
masks: .byte $80 $40 $20 $10 8 4 2 1
END-CODE

CODE SETUP_MACHINE \ hardware and RAM reset before selecting the area data bank
  jsr GRID_DIRTY
  lda LOADING
  bne preserve
  lda #0
  sta STARTED
preserve: lda SPRITE_WINDOW+1
  sta $5130
  lda STARTED
  sta $2000
  lda #0
  sta LAVA_RESTORE
  sta LOADMASK
  sta $2001
  sta $4010
  sta $5204
  sta $5105
  sta $512B
  sta SPRITE_WINDOW
  sta WINDOW_DEFERRED
  sta $2003
  bit STARTED
  bmi latched       \ loading NMI keeps running; all PPU address writes are paired
  bit $2002         \ reset the write latch only while NMI is disabled
latched: sta READY
  sta PEND
  sta FRAMES
  sta LATE
  sta QHEAD
  sta QTAIL
  sta QCOUNT
  sta QREADY
  sta OAMREADY
  sta ATOMIC
  sta STAGE_DIRTY
  sta SHAKE_COUNT
  sta SHAKE_DELTA
  sta SHAKE_PHASE
  sta CAMX
  sta CAMX+1
  sta CAMY
  sta CAMY+1
  sta LOGICX
  sta LOGICX+1
  sta LOGICY
  sta LOGICY+1
  sta CTILE
  sta RTILE
  sta R30
  lda #$A7
  sta SHAKE_RANDOM
  lda #8
  sta CAMSTEP
  lda #3
  sta $5123
  sta $5127
  lda #$40
  sta $4017
  lda #1
  sta $5101
  lda #2
  sta $5104
  lda #$F8
  ldy #0
hide: sta OAM,y
  iny
  bne hide
  bit REGION
  bmi pal_blank   \ PAL OAM refresh forbids DMA during the long forced blank
  lda #2
  sta $4014
pal_blank: rts
END-CODE
AF20 CONSTANT LEVEL_PALETTE \ PRG-RAM bank 3, after the ghost gem index
CODE SETUP
  sei
  stx XS
  jsr SETUP_MACHINE
  jsr SELECT_DATA
  lda #$3F
  sta $2006
  lda #0
  sta $2006
  ldy #0
pal: lda $C500,y
  sta $2007
  iny
  cpy #32
  bne pal
  lda #$55
  sta $5105
  lda #$20
  sta $2006
  lda #0
  sta $2006
  ldy #4
clear: ldx #0
clearpage: sta $2007
  inx
  bne clearpage
  dey
  bne clear
  lda #0
  sta $5105
  jsr PADS_INIT
  ldx XS
  rts
END-CODE
CODE INIT_SCREEN
  stx XS
  jsr SELECT_DATA
  lda #0
  sta $5105
  lda #2
  sta $5104
  bit STARTED
  bmi latched       \ a status read at the vblank edge can suppress a sound tick
  bit $2002
latched: lda CAMX+1
  sta TEMP
  lda CAMX
  .rep 3
  lsr TEMP
  ror a
  .end
  sta CTILE
  lda CAMY+1
  sta TEMP
  lda CAMY
  .rep 3
  lsr TEMP
  ror a
  .end
  sta RTILE
  jsr MOD30
  sta R30
  lda #1
  sta COLLEFT
loop: lda COLLEFT
  clc
  adc CTILE
  jsr LOAD_COL
  jsr PUT_COL
  inc COLLEFT
  lda COLLEFT
  cmp #33
  bne loop
  lda #0
  sta PEND
  jsr SCROLL_REGS
  lda #1
  sta READY
  sta OAMREADY  \ refresh OAM in the first vblank after the long forced blank
  bit STARTED
  bmi enabled
  bit $2002    \ wait for a fresh vblank, never start the first DMA late in this one
enabled:
  lda #$A0
  sta STARTED
  sta $2000
  cli
  ldx XS
  rts
END-CODE
\ Each axis advances at most 8 pixels per frame, independent of logic.
CODE CAMERA_AXIS \ X=0 or 2; clamp target and advance by at most 8.
  lda TARGETX+1,x
  bpl positive
  lda #0
  sta TARGETX,x
  sta TARGETX+1,x
positive: lda MAXX,x
  cmp TARGETX,x
  lda MAXX+1,x
  sbc TARGETX+1,x
  bcs within
  lda MAXX,x
  sta TARGETX,x
  lda MAXX+1,x
  sta TARGETX+1,x
within: lda TARGETX,x
  sec
  sbc CAMX,x
  sta TEMP
  lda TARGETX+1,x
  sbc CAMX+1,x
  bmi back
  bne far
  lda TEMP
  cmp CAMSTEP
  bcc add
  beq add
far: lda CAMSTEP
add: clc
  adc CAMX,x
  sta CAMX,x
  lda CAMX+1,x
  adc #0
  sta CAMX+1,x
  rts
back: tay
  lda CAMSTEP
  eor #$FF
  clc
  adc #1
  cpy #$FF
  bne sub
  cmp TEMP
  bcs sub              \ the nearer of the target and one step
  lda TEMP
sub: clc
  adc CAMX,x
  sta CAMX,x
  lda CAMX+1,x
  adc #$FF
  sta CAMX+1,x
  rts
END-CODE
\ Independent cosmetic shake. Extend duration in steps (0..255).
CODE SHAKE ( n -- )
  lda 0,x
  cmp SHAKE_COUNT
  bcc done
  beq done
  sta SHAKE_COUNT
done: inx
  inx
  rts
END-CODE
\ Direct duration assignment, including shortening or cancellation.
CODE SHAKE! ( n -- )
  lda 0,x
  sta SHAKE_COUNT
  inx
  inx
  rts
END-CODE
\ The ring begins at floor(CAMY/8). A regular stream maintains 30 rows;
\ the atomic stream maintains 27. The visible field is 207 pixels.
\ Therefore upward room is fine Y, downward room in atomic mode is
\ 9-fine Y. Also stop at the actual bottom of the map.
CODE SHAKE_TICK
  lda SHAKE_COUNT
  beq store
  dec SHAKE_COUNT
  .fast SHAKE-ADVANCE engine-shake.fth bne down
  .fast SHAKE-UP engine-shake.fth rts
down: lda ATOMIC
  beq room
  lda CAMY
  and #7
  eor #7
  clc
  adc #2
  cmp SHAKE_DELTA
  bcs room
  sta SHAKE_DELTA
room: lda MAXY
  sec
  sbc CAMY
  tay
  lda MAXY+1
  sbc CAMY+1
  bne done
  tya
  cmp SHAKE_DELTA
  bcc store
done: rts
store: sta SHAKE_DELTA
  rts
END-CODE
\ A=low, Y=high of the display origin for sprite projection only.
CODE SHAKE_Y
  lda SHAKE_DELTA
  beq steady
  bmi negative
  ldy #0
  beq add
negative: ldy #$FF
add: clc
  adc CAMY
  pha
  tya
  adc CAMY+1
  tay
  pla
  rts
steady: lda CAMY
  ldy CAMY+1
  rts
END-CODE
CODE ADVANCE-CAMERA
  stx XS
  ldx #0
  jsr CAMERA_AXIS
  ldx #2
  jsr CAMERA_AXIS
  jsr SHAKE_TICK
  ldx XS
  rts
END-CODE
: PREPARE ADVANCE-CAMERA STREAM PREPARE_DIRTY ;
: PREPARE-STEP ADVANCE-CAMERA STREAM ;
CODE SEND_STAGE
  .fast STAGE-FRAME engine-publish.fth rts
END-CODE
CODE SEND_COMMIT
  .fast COMMIT-FRAME engine-publish.fth rts
END-CODE
\ Configurable dead zone for a 320x240 simulation window. Camera follows an origin.
: DEADZONE ( point old low high -- new )
  >R >R 2DUP - R@ < IF DROP R> - R> DROP EXIT THEN
  R> DROP 2DUP - R@ > IF DROP R> - EXIT THEN
  R> DROP NIP ;
: FOLLOW ( x y -- )
  LOGICY @ 60 90 DEADZONE 0 MAX MAXLY @ MIN LOGICY !
  LOGICX @ 80 C0 DEADZONE 0 MAX MAXLX @ MIN LOGICX !
  LOGICX @ 0= IF 0 ELSE LOGICX @ MAXLX @ = IF MAXX @ ELSE LOGICX @ 20 + THEN THEN TARGETX !
  LOGICY @ 0= IF 0 ELSE LOGICY @ MAXLY @ = IF MAXY @ ELSE LOGICY @ 18 + THEN THEN TARGETY ! ;
DECIMAL
