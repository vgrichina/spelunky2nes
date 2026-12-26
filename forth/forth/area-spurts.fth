\ Based on Spelunky, copyright (c) 2008, 2009 Derek Yu and Mossmouth, LLC.
\ Unofficial mod, not for sale. Terms: COPYING.txt.
\ area-spurts.fth: bank 52, behind area-magma.fth. The cells of lava that throw up magma. setUp, spurts in reference/area-temple.js.
\ Their list is in PRG-RAM bank 3, $1000-$117F, seen at $B000 while $5115 = 3: nothing at A000-BFFF is called meanwhile.
HEX
B000 CONSTANT LCOL     \ 64 cells; levels 13-15 have at most 16, level 16 at most 47
B040 CONSTANT LROW
B080 CONSTANT LTIME    \ steps from one to the next, less 100
B0C0 CONSTANT LLEFTL   \ steps still to go
B100 CONSTANT LLEFTH
B140 CONSTANT LCOUNT
B141 CONSTANT LNEWN    \ slots with magma of the last step's spurts: see AFRESH in area-magma.fth
B150 CONSTANT LNEW
36 CONSTANT LX         \ place of the cell: words
38 CONSTANT LY
2C CONSTANT LP         \ in the level's list
CODE ALAVA \ a new level: a list of the cells, one roll each, in the map's order. X stays
  txa
  pha
  jsr MCOMES
  lda #3
  sta $5115
  lda #0
  sta LCOUNT
  sta LNEWN
  sta LX
row: ldy LX
  clc
  lda MROWLO,y
  adc #43
  sta MP
  lda MROWHI,y
  adc #0
  sta MP+1
  ldy #0
cell: lda (MP),y
  cmp #K_LAVASPURT
  beq one
  cmp #K_SMASH
  beq trap
next: iny
  cpy #42
  bcc cell
  inc LX
  lda LX
  cmp ROWS
  bcc row
  lda #$81
  sta $5115
  jsr MGOES
  pla
  tax
  rts
trap: jsr behind
  bcc next
one: ldx LCOUNT
  cpx #64
  bcs next
  tya
  sta LCOL,x
  lda LX
  sta LROW,x
  lda #201
  jsr MROLLN
  sta LTIME,x
  clc
  adc #100
  sta LLEFTL,x
  lda #0
  adc #0
  sta LLEFTH,x
  inc LCOUNT
  bne next
behind: sty LY         \ carry set: behind the trap in the cell LX, Y lies lava that spurts
  lda #<THINGS
  sta LP
  lda #>THINGS
  sta LP+1
thing: ldy #0
  lda (LP),y
  beq none
  cmp #HIDDEN
  bne other
  iny
  lda (LP),y
  cmp LY
  bne other
  iny
  lda (LP),y
  cmp LX
  bne other
  iny
  lda (LP),y
  cmp #K_LAVASPURT
  beq found
other: clc
  lda LP
  adc #4
  sta LP
  bcc thing
  inc LP+1
  bne thing
none: clc
found: ldy LY          \ carry is set after cmp
  rts
END-CODE
CODE ASPURTS \ before the creatures' turn; in level 16 behind Olmec. X stays
  txa
  pha
  jsr MCOMES
  lda #3
  sta $5115
  ldy LNEWN            \ last step's
  beq all
old: ldx LNEW-1,y
  lda OTYPE,x
  cmp #AT_MAGMA
  bne o1
  lda APIC,x
  and #$7F
  sta APIC,x
o1: dey
  bne old
  sty LNEWN
all: ldx LCOUNT
  bne some
  jmp out
some: lda #$FF
  sta MD               \ no row yet
  ldx #0
cell: lda LROW,x
  cmp MD
  bne newrow
near: lda LCOL,x       \ of this row columns MC0 to MC1 - 1 are nearer than 240 to him
  cmp MC0
  bcc next
  cmp MC1
  bcs next
  lda LLEFTL,x
  bne less
  lda LLEFTH,x
  beq now
  dec LLEFTH,x
less: dec LLEFTL,x
next: inx
  cpx LCOUNT
  bcc cell
out: lda #$81
  sta $5115
  jsr MGOES
  pla
  tax
  rts
newrow: sta MD
  jsr where
  cpy #0
  beq below
  iny
  bne none             \ more than 256
  eor #$FF
  clc
  adc #1
  beq none             \ 256
below: cmp #240
  bcs none
  tay
  lda ALIMIT,y
  sta MT
  sec                  \ first column: (x - limit + 15) / 16
  lda H_X
  sbc MT
  tay
  lda H_X+1
  sbc #0
  bcs left
  lda #0
  tay
left: sta MT2
  tya
  clc
  adc #15
  bcc l1
  inc MT2
  clc
l1: ldy #4
l2: lsr MT2
  ror a
  dey
  bne l2
  sta MC0
  clc                  \ behind the last one: (x + limit) / 16 + 1
  lda H_X
  adc MT
  tay
  lda H_X+1
  adc #0
  sta MT2
  tya
  ldy #4
l3: lsr MT2
  ror a
  dey
  bne l3
  clc
  adc #1
  sta MC1
  jmp near
none: lda #0           \ no column
  sta MC1
  jmp near
where: ldy #0          \ A, Y = his y - 16 * A, LY = 16 * A. Carry clear
  sty LY+1
  asl a
  asl a
  asl a
  rol LY+1
  asl a
  rol LY+1
  sta LY
  sec
  lda H_Y
  sbc LY
  tay
  lda H_Y+1
  sbc LY+1
  sty MT
  tay
  lda MT
  clc
  rts
now: ldy LROW,x        \ is it still there? If not, it never comes back
  clc
  lda MROWLO,y
  adc LCOL,x
  sta MP
  lda MROWHI,y
  adc #0
  sta MP+1
  ldy #43
  lda (MP),y
  cmp #K_LAVASPURT
  beq there
  cmp #K_SMASH
  beq there
  jmp next
there: lda LTIME,x
  clc
  adc #100
  sta LLEFTL,x
  lda #0
  adc #0
  sta LLEFTH,x
  jsr MROLL
  cmp #$20             \ one of 8. The others are flames: a picture only
  bcc up
  jmp next
up: lda LCOL,x
  sta MXL
  lda LROW,x
  jsr where
  lda #$81
  sta $5115
  sec                  \ 12 higher than the cell
  lda LY
  sbc #12
  sta MYL
  lda LY+1
  sbc #0
  sta MYH
  txa
  pha
  lda #0
  sta MXH
  lda MXL
  asl a
  asl a
  asl a
  rol MXH
  asl a
  rol MXH
  sta MXL
  lda #200
  jsr AERUPTS
  php
  jsr MROLL
  lsr a
  lsr a
  lsr a
  lsr a
  lsr a
  lsr a
  eor #$FF             \ -1 - roll(4)
  plp
  bcc full
  sta OVYH,x
  lda #0
  sta OVYL,x
  jsr AMAGMA           \ its first step at once
  lda OTYPE,x
  cmp #AT_MAGMA
  bne full
  lda APIC,x           \ and not a second one behind it
  ora #$80
  sta APIC,x
  jsr APLACE
  jsr AINVIEW          \ seen in this step already
  lda #3
  sta $5115
  ldy LNEWN
  cpy #16
  bcs full
  txa
  sta LNEW,y
  inc LNEWN
full: lda #3
  sta $5115
  lda #$FF             \ MC0, MC1, MD are others' now
  sta MD
  pla
  tax
  jmp next
END-CODE
