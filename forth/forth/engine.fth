\ A RAM-backed 16x16 cell renderer. One physical name table winds around the map.
\ The left 8 pixels are masked so scrolling never needs a 33rd column.
HEX
6000 CONSTANT KIND
6910 CONSTANT LOOK
7220 CONSTANT THINGS
74A0 CONSTANT OBJECTS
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
40 BUFFER QUEUE     \ up to 32 dirty cells, x and y
14 BUFFER DIRTY     \ prepared PPU address, tile, ExRAM byte (up to 4 tiles)
VARIABLE PADMODE
VARIABLE STARTED

CODE MOD30 \ A -> A modulo 30
loop: cmp #30
  bcc done
  sbc #30
  bcs loop
done: rts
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
tile: sta TILE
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
  lda $C400,y
  sta EXBYTE
  lda WROW
  and #1
  bne bottom
  lda (TABLEA),y
  sta COLNT,x
  lda EXBYTE
  sta COLEX,x
  inx
  cpx #30
  bcc topnext
  ldx #0
topnext: inc WROW
  dec ILEFT
  beq done
bottom: lda (TABLEB),y
  sta COLNT,x
  lda EXBYTE
  sta COLEX,x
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
  lda $C400,y
  sta EXBYTE
  lda WCOL
  and #1
  bne right
  lda (TABLEA),y
  sta ROWNT,x
  lda EXBYTE
  sta ROWEX,x
  inx
  cpx #32
  bcc leftnext
  ldx #0
leftnext: inc WCOL
  dec ILEFT
  beq done
right: lda (TABLEB),y
  sta ROWNT,x
  lda EXBYTE
  sta ROWEX,x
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
END-CODE

CODE PUT_COL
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
  ldx COLN
  .rep 30
  lda COLEX+I
  sta $5C00+I*32,x
  .end
  lda STARTED
  sta $2000
  rts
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
loop: lda ROWEX,y
  sta (ROWADDR),y
  dey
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
  sta SCRY
  \ PPU v = fine Y : nametable : coarse Y : coarse X
  lda VY
  asl a
  asl a
  asl a
  asl a
  sta VHI
  lda R30
  lsr a
  lsr a
  lsr a
  ora VHI
  sta VHI
  lda R30
  asl a
  asl a
  asl a
  asl a
  asl a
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
  lda RTILE
  bcs top
  clc
  adc #29
top: jsr LOAD_ROW
norow: pla
  cmp CTILE
  beq nocol
  lda CTILE
  bcs left
  clc
  adc #31
left: clc
  adc #1
  jsr LOAD_COL
nocol: jsr SCROLL_REGS
  ldx XS
  rts
END-CODE

CODE CHANGE-CELL ( kind look col row -- ok )
  lda 1,x
  ora 3,x
  ora 5,x
  ora 7,x
  bne full
  lda 0,x
  cmp ROWS
  bcs full
  lda 2,x
  cmp COLS
  bcs full
  lda QCOUNT
  cmp #32
  bcs full
  lda 0,x
  sta $5205
  lda COLS
  sta $5206
  lda $5205
  clc
  adc 2,x
  sta PTR
  lda $5206
  adc #$60
  sta PTR+1
  ldy #0
  lda 6,x
  sta (PTR),y
  lda PTR
  clc
  adc #$10
  sta PTR
  lda PTR+1
  adc #9
  sta PTR+1
  lda 4,x
  sta (PTR),y
  ldy QTAIL
  lda 2,x
  sta QUEUE,y
  iny
  lda 0,x
  sta QUEUE,y
  iny
  tya
  and #63
  sta QTAIL
  inc QCOUNT
  lda #$FF
  bne result
full: lda #0
result: inx
  inx
  inx
  inx
  inx
  inx
  sta 0,x
  sta 1,x
  rts
END-CODE
CODE PREPARE_DIRTY
  stx XS
  lda #0
  sta QREADY
  lda QCOUNT
  beq done
  ldy QHEAD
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
done: ldx XS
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
CODE NMI
  pha
  txa
  pha
  tya
  pha
  bit $2002
  lda #0
  sta $5204
  sta $5105
  lda #2
  sta $5104
  lda READY
  beq late
  lda OAMREADY
  beq nodma
  lda #0
  sta $2003
  lda #2
  sta $4014
  lda #0
  sta OAMREADY
nodma: lda READY
  and #2
  beq nocol
  jsr PUT_COL
nocol: lda READY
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
  jmp hud
late: inc LATE
hud: lda #0
  sta $5104
  lda #$55
  sta $5105
  lda #0
  sta $512B
  sta $2006
  sta $2006
  sta $2005
  sta $2005
  lda #$A0
  sta $2000
  lda #$18
  sta $2001
  lda #23
  sta $5203
  lda #$80
  sta $5204
  lda #0
  sta IRQPHASE
  inc FRAMES
  pla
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
  lda IRQHI
  and #$0F
  sta $2006
  lda IRQY
  sta $2005
  ldx #6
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
bottom: ldx #13
waitb: dex
  bne waitb
  lda #$14
  sta $2001
  lda #0
  sta $5204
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
CODE PADS
  lda #1
  sta $4016
  sta PAD
  lsr a
  sta $4016
loop: lda $4016
  lsr a
  rol PAD
  bcc loop
  rts
END-CODE
CODE SETUP
  sei
  lda #0
  sta $2000
  sta $2001
  sta $4010
  sta $5204
  sta $5105
  sta $5130
  sta $512B
  sta READY
  sta PEND
  sta FRAMES
  sta LATE
  sta QHEAD
  sta QTAIL
  sta QCOUNT
  sta QREADY
  sta OAMREADY
  sta STARTED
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
  lda #2
  sta $4014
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
  lda #$20
  sta $2006
  lda #$24
  sta $2006
  ldy #0
text: lda message,y
  beq end
  sta $2007
  iny
  bne text
end: lda #0
  sta $5105
  ldx #$80
  rts
message: .byte 'N' 'E' 'S' $20 'E' 'N' 'G' 'I' 'N' 'E' 0
END-CODE
CODE INIT_SCREEN
  stx XS
  lda #1
  sta COLLEFT
loop: lda COLLEFT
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
  cmp #9
  bcc add
far: lda #8
add: clc
  adc CAMX,x
  sta CAMX,x
  lda CAMX+1,x
  adc #0
  sta CAMX+1,x
  rts
back: cmp #$FF
  bne farback
  lda TEMP
  cmp #$F8
  bcs sub
farback: lda #$F8
sub: clc
  adc CAMX,x
  sta CAMX,x
  lda CAMX+1,x
  adc #$FF
  sta CAMX+1,x
  rts
END-CODE
CODE ADVANCE-CAMERA
  stx XS
  ldx #0
  jsr CAMERA_AXIS
  ldx #2
  jsr CAMERA_AXIS
  ldx XS
  rts
END-CODE
: PREPARE ADVANCE-CAMERA STREAM PREPARE_DIRTY ;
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
